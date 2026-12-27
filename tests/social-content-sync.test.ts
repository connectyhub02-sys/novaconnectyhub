import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import {pgliteClient} from './helpers/pglite-client';
import * as policy from '@/lib/social/policy';
import * as model from '@/lib/social/insights-model';
import * as sync from '@/lib/social/sync-model';
import {syncAge} from '@/lib/social/sync-model';

const org='11111111-1111-4111-8111-111111111111',conn='22222222-2222-4222-8222-222222222222',meta='33333333-3333-4333-8333-333333333333';
let db:PGlite;
beforeAll(async()=>{
  db=new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
   create table social_connections(id uuid primary key default gen_random_uuid(),organization_id uuid,provider text,status text,selected_account_id text);
   create table organization_integrations(id uuid primary key,organization_id uuid,provider_id text,status text,metadata jsonb);`);
  for(const f of ['0364_social_content_sync','0368_social_removed_posts'])await db.exec(readFileSync(`supabase/migrations/${f}.sql`,'utf8'));
},60000);
afterAll(()=>db.close());
beforeEach(async()=>{await db.exec(`delete from organizations;delete from social_connections;delete from organization_integrations;insert into organizations values('${org}');`);});
const connect=(provider:string,id=conn,account='acc')=>db.query("insert into social_connections values($1,$2,$3,'connected',$4)",[id,org,provider,account]);
const post=(network:string,n:number)=>({network,accountId:'acc',id:network==='youtube'?`video${String(n).padStart(6,'0')}`:String(1000+n),title:`t${n}`,caption:`c${n}`,timestamp:new Date(Date.UTC(2026,0,1)+n*3_600_000).toISOString(),permalink:null,media:[],commentsCount:0});
/** A fake network: newest first, `size` per page. */
function setup(network:string,total:number,size=10){
  const remote={posts:Array.from({length:total},(_,i)=>post(network,total-i)),fail:0,allowed:true};
  const read=vi.fn(async(_c:unknown,_o:string,_n:string,after='',_large=false,since='')=>{
    if(remote.fail>0&&--remote.fail===0)throw Error('token secreto');
    const list=since?remote.posts.filter(p=>BigInt(p.id)>BigInt(since)):remote.posts,at=Number(after||0),next=at+size;
    return {posts:list.slice(at,next),after:next<list.length?String(next):null};
  });
  const client=pgliteClient(db);
  const api=serverModuleHarness<typeof import('@/lib/social/content-sync')>('src/lib/social/content-sync.ts',{
    'node:crypto':{randomUUID},'./provider-content':{readProviderContent:read},'./policy':policy,'./insights-model':model,'./sync-model':sync,
    './origin-group':{joinPendingOrigins:async()=>({joined:0,waiting:false}),recentlyRepublished:async()=>[]},
    './provider-availability':{socialProviderAvailability:()=>({enabled:true})},
    '@/lib/meta/inbox-content':{loadInboxContext:async()=>({}),inboxAsset:()=>'1',readInboxPosts:async(_c:unknown,_n:string,after:string)=>read(null,'','',after)},
    '@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:async()=>{if(!remote.allowed)throw Error('Plano suspenso');}},
    '@/lib/meta/ads-leads-context':{selectedMetaAsset:(m:Record<string,string>,k:string)=>m[k]??''},
    './insights-storage':{insightAuthorization:async(_c:unknown,_o:string,n:string)=>{
      const social=policy.isSocialProvider(n);
      const r=(await db.query<{id:string;selected_account_id:string}>(social?"select id,selected_account_id from social_connections where provider=$1 and status='connected'":"select id,metadata->>$1 selected_account_id from organization_integrations",[social?n:n==='facebook'?'facebook_page_id':'instagram_business_id'])).rows[0];
      if(!r?.selected_account_id)throw Error('Conecte');
      return {account:r.selected_account_id,connection:social?r.id:null,integration:social?null:r.id,version:'1'};}},
  });
  return {remote,read,client:client as never,api};
}
const count=async(where='true')=>(await db.query<{n:number}>(`select count(*)::int n from social_remote_posts where ${where}`)).rows[0].n;
const state=async()=>(await db.query<Record<string,unknown>>('select * from social_sync_state')).rows[0];
const due=()=>db.exec("update social_sync_state set next_at=now()-interval '1 minute'");

it('conta recém-conectada: a rodada traz o histórico inteiro, continuando de onde parou',async()=>{
  await connect('tiktok');const f=setup('tiktok',150);
  expect(await f.api.runDueSync(f.client)).toMatchObject({read:1,reading:1});
  expect(await count()).toBe(120);expect((await state()).completed_at).toBeNull();
  expect(await f.api.runDueSync(f.client)).toMatchObject({done:1});
  expect(await count()).toBe(150);expect(f.read).toHaveBeenCalledTimes(15);
  expect(await f.api.runDueSync(f.client)).toMatchObject({read:0});
});
it('no dia seguinte acha o que foi postado pelo celular lendo só o começo',async()=>{
  await connect('youtube');const f=setup('youtube',600,60);await f.api.runDueSync(f.client);f.read.mockClear();
  f.remote.posts.unshift(post('youtube',601));await due();
  expect(await f.api.runDueSync(f.client)).toMatchObject({done:1});
  expect(await count()).toBe(601);expect(f.read).toHaveBeenCalledTimes(2);
  await due();f.read.mockClear();await f.api.runDueSync(f.client);expect(f.read).toHaveBeenCalledTimes(1);
});
it('no X só pede o que é mais novo que o último guardado, inclusive depois de uma semana',async()=>{
  await connect('x');const f=setup('x',30);await f.api.runDueSync(f.client);f.read.mockClear();
  await db.exec("update social_remote_posts set first_seen_at=now()-interval '9 days';update social_sync_state set full_at=now()-interval '9 days'");await due();
  f.remote.posts.unshift(post('x',31));await f.api.runDueSync(f.client);
  expect(f.read.mock.calls[0][5]).toBe('1030');expect(await count()).toBe(31);expect(await count('removed_at is not null')).toBe(0);
  const answered=await f.read.mock.results[0].value;expect(answered.posts).toHaveLength(1);
});
it('só diz que saiu da rede depois de duas leituras completas, e volta atrás se reaparecer',async()=>{
  await connect('tiktok');const f=setup('tiktok',30);await f.api.runDueSync(f.client);
  const [gone]=f.remote.posts.splice(5,1);const week=()=>db.exec("update social_sync_state set full_at=now()-interval '8 days',next_at=now()-interval '1 minute'");
  await due();f.read.mockClear();await f.api.runDueSync(f.client);expect(await count('removed_at is not null')).toBe(1);expect(await count()).toBe(30);expect(f.read).toHaveBeenCalledTimes(6);
  const seen=await f.api.storedContent(f.client,org,()=>true);expect(seen.posts.filter(p=>'removed' in p).map(p=>p.id)).toEqual([gone.id]);
  f.remote.posts.splice(5,0,gone);await week();await f.api.runDueSync(f.client);expect(await count('removed_at is not null or missed>0')).toBe(0);
});
it('perfil grande: a falta de hoje espera outra leitura completa, e a publicação mais antiga também conta',async()=>{
  await connect('tiktok');const f=setup('tiktok',510,60);await f.api.runDueSync(f.client);f.remote.posts.pop();
  const week=()=>db.exec("update social_sync_state set full_at=now()-interval '8 days',next_at=now()-interval '1 minute'");
  await week();await f.api.runDueSync(f.client);expect(await count('removed_at is not null')).toBe(0);expect(await count('missed=1')).toBe(1);
  await due();await f.api.runDueSync(f.client);expect(await count('removed_at is not null')).toBe(1);expect(await count()).toBe(510);
});
it('uma resposta vazia da rede não marca nada como removido',async()=>{
  await connect('tiktok');const f=setup('tiktok',10);await f.api.runDueSync(f.client);f.remote.posts=[];
  for(let i=0;i<2;i++){await db.exec("update social_sync_state set full_at=now()-interval '8 days',next_at=now()-interval '1 minute'");await f.api.runDueSync(f.client);}
  expect(await count('missed>0')).toBe(0);expect(await count()).toBe(10);
});
it('queda no meio: guarda o que leu, espera e continua, sem expor o erro bruto',async()=>{
  await connect('tiktok');const f=setup('tiktok',50);f.remote.fail=3;
  expect(await f.api.runDueSync(f.client)).toMatchObject({failed:1});
  const s=await state();expect(s.cursor).toBe('20');expect(s.error).not.toContain('secreto');expect(await count()).toBe(20);
  expect(await f.api.runDueSync(f.client)).toMatchObject({read:0});
  await due();await f.api.runDueSync(f.client);expect(await count()).toBe(50);expect((await state()).error).toBeNull();
});
it('duas leituras ao mesmo tempo não se atropelam',async()=>{
  await connect('tiktok');const f=setup('tiktok',5);await f.api.requestSync(f.client,org);
  await db.exec("update social_sync_state set lease_until=now()+interval '1 minute'");
  expect(await f.api.syncAccount(f.client,org,'tiktok')).toBe('busy');expect(f.read).not.toHaveBeenCalled();
});
it('plano suspenso não lê a rede; desconectar apaga a cópia e reconectar traz tudo de volta',async()=>{
  await connect('tiktok');const f=setup('tiktok',5);f.remote.allowed=false;await f.api.runDueSync(f.client);expect(f.read).not.toHaveBeenCalled();
  f.remote.allowed=true;await due();await f.api.runDueSync(f.client);expect(await count()).toBe(5);
  await db.exec('delete from social_connections');expect(await count()).toBe(0);expect(await state()).toBeUndefined();
  await connect('tiktok','44444444-4444-4444-8444-444444444444');await f.api.runDueSync(f.client);expect(await count()).toBe(5);
});
it('Instagram e Facebook entram pela conexão Meta, e trocar de conta começa outra leitura',async()=>{
  await db.query("insert into organization_integrations values($1,$2,'meta-ads','connected',$3)",[meta,org,{facebook_page_id:'1',instagram_business_id:'1'}]);
  const f=setup('instagram',12);f.remote.posts.forEach(p=>{p.accountId='1';});
  expect(await f.api.runDueSync(f.client)).toMatchObject({done:2});expect(await count("network='instagram'")).toBe(12);
  expect((await f.api.storedContent(f.client,org,n=>n==='instagram')).networks).toMatchObject([{network:'instagram',state:'ready',posts:12}]);
});
it('as tabelas ficam fora do alcance do navegador',async()=>{
  const r=await db.query<{p:boolean}>("select has_table_privilege('authenticated','social_remote_posts','select') or has_table_privilege('anon','social_sync_state','select') or has_function_privilege('authenticated','claim_social_sync(uuid,text,text,uuid)','execute') p");
  expect(r.rows[0].p).toBe(false);
});
it('fala o tempo de um jeito simples',()=>{
  const now=Date.parse('2026-12-26T12:00:00Z');
  expect([null,'2026-12-26T11:59:50Z','2026-12-26T11:20:00Z','2026-12-26T02:00:00Z','2026-12-25T11:00:00Z'].map(v=>syncAge(v,now))).toEqual(['ainda não atualizado','agora mesmo','há 40 min','há 10 h','há 1 dia']);
});
