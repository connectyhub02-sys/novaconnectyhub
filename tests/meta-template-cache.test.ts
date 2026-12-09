import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import * as crypto from "node:crypto";
import {beforeAll,afterAll,it,expect,vi} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
let db:PGlite;
const org="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002";
const connection={organization_id:org,waba_id:"12345",encrypted_token:"credential-one"};
const cache=serverModuleHarness<typeof import('../src/lib/meta/template-cache')>('src/lib/meta/template-cache.ts',{'node:crypto':crypto},[],{Error,setTimeout});
const client={rpc:async(name:string,args:Record<string,unknown>)=>{
 const values=Object.values(args),slots=values.map((_,i)=>`$${i+1}`).join(',');
 try{const result=await db.query<{value:unknown}>(`select public.${name}(${slots}) as value`,values.map(v=>Array.isArray(v)?JSON.stringify(v):v));return {data:result.rows[0].value,error:null};}
 catch(error){return {data:null,error};}
}};
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);insert into organizations values('${org}'),('${other}');create table meta_whatsapp_campaigns(id uuid primary key,organization_id uuid,status text,updated_at timestamptz default now());create table meta_whatsapp_campaign_recipients(id uuid primary key,campaign_id uuid,organization_id uuid,request_key uuid,status text,message_id uuid,detail text,updated_at timestamptz);create table meta_whatsapp_messages(id uuid primary key,organization_id uuid,request_key uuid,status text);create table maintenance_audit_logs(event_type text,target_table text,target_id uuid,metadata jsonb);`);
 await db.exec(readFileSync('supabase/migrations/0270_meta_template_cache_campaign_pause.sql','utf8'));
},20000);
afterAll(()=>db.close());
it('250 sequential recipients share one Meta lookup; credentials and organizations stay isolated',async()=>{
 const fetch=vi.fn(async()=>[{id:'approved',status:'APPROVED'}] as never);
 for(let i=0;i<250;i++)expect(await cache.cachedOfficialTemplates(client as never,connection,fetch)).toEqual([{id:'approved',status:'APPROVED'}]);
 expect(fetch).toHaveBeenCalledTimes(1);
 await cache.cachedOfficialTemplates(client as never,{...connection,organization_id:other},fetch);
 await cache.cachedOfficialTemplates(client as never,{...connection,encrypted_token:'rotated'},fetch);
 expect(fetch).toHaveBeenCalledTimes(3);
});
it('expired data is refreshed once across concurrent processes',async()=>{
 await db.exec('update meta_whatsapp_template_cache set expires_at=now()-interval \'1 second\'');
 const fetch=vi.fn(async()=>{await new Promise(r=>setTimeout(r,50));return [{id:'new'}] as never;});
 const values=await Promise.all(Array.from({length:4},()=>cache.cachedOfficialTemplates(client as never,connection,fetch)));
 expect(values.every(v=>v[0].id==='new')).toBe(true);expect(fetch).toHaveBeenCalledTimes(1);
});
it('80008 records shared cooldown and does not serve stale approvals or call Meta again',async()=>{
 await db.exec('update meta_whatsapp_template_cache set expires_at=null');
 const fetch=vi.fn(async()=>{throw Object.assign(new Error('rate limit'),{code:'80008',retryAfterSeconds:600});});
 await expect(cache.cachedOfficialTemplates(client as never,connection,fetch)).rejects.toMatchObject({code:'80008'});
 await expect(cache.cachedOfficialTemplates(client as never,connection,fetch)).rejects.toMatchObject({code:'80008'});
 expect(fetch).toHaveBeenCalledTimes(1);
 const {rows}=await db.query<{blocked:boolean}>(`select blocked_until>now()+interval '9 minutes' as blocked from meta_whatsapp_template_cache where organization_id='${org}' and credential_hash='${crypto.createHash('sha256').update(connection.encrypted_token).digest('hex')}'`);
 expect(rows[0].blocked).toBe(true);
});
it('invalidation during a refresh rejects its outdated result',async()=>{
 const args={p_org:org,p_waba:'98765',p_credential:'fingerprint'};
 const claim=await client.rpc('claim_meta_template_cache',args);const lease=(claim.data as {lease:string}).lease;
 await db.exec("update meta_whatsapp_template_cache set expires_at=null,lease_id=null,lease_until=null where waba_id='98765'");
 const saved=await client.rpc('finish_meta_template_cache',{...args,p_lease:lease,p_templates:[{id:'stale'}],p_cooldown:0});
 expect(saved.data).toBe(false);
 const next=await client.rpc('claim_meta_template_cache',args);expect(next.data).toMatchObject({state:'refresh'});
});
it('anonymous and authenticated roles cannot read cache or claim a lease',async()=>{
 for(const role of ['anon','authenticated']){
  await db.exec(`set role ${role}`);
  await expect(db.query('select * from meta_whatsapp_template_cache')).rejects.toThrow(/permission denied/);
  await expect(db.query(`select claim_meta_template_cache('${org}','12345','key')`)).rejects.toThrow(/permission denied/);
  await db.exec('reset role');
 }
});

it('recovery returns only proven unsent lookup failures to pending and is idempotent',async()=>{
 const campaign='00000000-0000-4000-8000-000000000010';
 await db.query("insert into meta_whatsapp_campaigns(id,organization_id,status) values($1,$2,'paused')",[campaign,org]);
 for(let i=1;i<=8;i++){
  const id=`00000000-0000-4000-8000-${String(100+i).padStart(12,'0')}`;
  await db.query("insert into meta_whatsapp_campaign_recipients(id,campaign_id,organization_id,request_key,status,detail) values($1,$2,$3,$1,$4,$5)",[id,campaign,org,i<=5?'skipped':i===6?'sent':i===7?'failed':'pending',i===5?'Contato pediu para não receber mensagens.':'Meta recusou a operação (80008). Confira a conexão.']);
  if(i>=2&&i<=4)await db.query('insert into meta_whatsapp_messages values($1,$2,$1,$3)',[id,org,['accepted','uncertain','failed'][i-2]]);
 }
 const call=()=>db.query<{n:number}>('select recover_meta_campaign_lookup_rejections($1,$2) as n',[org,campaign]);
 expect((await call()).rows[0].n).toBe(1);expect((await call()).rows[0].n).toBe(0);
 const {rows}=await db.query<{status:string;stable:boolean}>("select status,id=request_key as stable from meta_whatsapp_campaign_recipients order by id");
 expect(rows.map(r=>r.status)).toEqual(['pending','skipped','skipped','skipped','skipped','sent','failed','pending']);expect(rows.every(r=>r.stable)).toBe(true);
 expect((await db.query<{status:string}>('select status from meta_whatsapp_campaigns')).rows[0].status).toBe('paused');
 expect((await db.query('select * from maintenance_audit_logs')).rows).toHaveLength(1);
 await expect(db.query('select recover_meta_campaign_lookup_rejections($1,$2)',[other,campaign])).rejects.toThrow(/paused/);
 await db.query("update meta_whatsapp_campaigns set status='running'");await expect(call()).rejects.toThrow(/paused/);
});
