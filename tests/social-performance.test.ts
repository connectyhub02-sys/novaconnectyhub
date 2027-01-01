import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import {pgliteClient} from './helpers/pglite-client';
import * as policy from '@/lib/social/policy';
import * as sync from '@/lib/social/sync-model';
import * as model from '@/lib/social/performance-model';
import {performanceChart,performanceSummary,performanceTotal,type NetworkPerformance} from '@/lib/social/performance-model';

const org='11111111-1111-4111-8111-111111111111',conn='22222222-2222-4222-8222-222222222222',meta='33333333-3333-4333-8333-333333333333',DAY=86_400_000;
let db:PGlite;
beforeAll(async()=>{
  // The API of the database gives dates as plain text.
  db=new PGlite({parsers:{1082:v=>v}});
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
   create table social_connections(id uuid primary key default gen_random_uuid(),organization_id uuid,provider text,status text,selected_account_id text);
   create table organization_integrations(id uuid primary key,organization_id uuid,provider_id text,status text,metadata jsonb);`);
  for(const f of ['0364_social_content_sync','0366_social_performance'])await db.exec(readFileSync(`supabase/migrations/${f}.sql`,'utf8'));
},60000);
afterAll(()=>db.close());
beforeEach(async()=>{await db.exec(`delete from organizations;delete from social_connections;delete from organization_integrations;insert into organizations values('${org}');`);});

const collectorModule=(fakes:{graph?:(path:string,params:never)=>unknown;json?:(url:string)=>unknown}={})=>serverModuleHarness<typeof import('@/lib/social/performance-collect')>('src/lib/social/performance-collect.ts',{
  '@/lib/meta/inbox-content':{loadInboxContext:async()=>({}),inboxAsset:()=>'1',inboxGraph:(_c:unknown,_n:string,path:string,params:unknown)=>fakes.graph!(path,params as never)},
  '@/lib/meta/ads-leads-context':{metaRecord:(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v:{}},
  './publishers':{socialToken:async()=>({token:'t',accountId:'acc',scopes:[]})},
  './extended-providers':{extendedJson:(url:string)=>fakes.json!(String(url)),linkedinHeaders:()=>({})},
  './youtube-analytics':{parseYoutubeReport:()=>({rows:[]})},
},[],{URLSearchParams});
const dates=collectorModule();
const connect=async(network:string)=>policy.isSocialProvider(network)
  ?db.query("insert into social_connections values($1,$2,$3,'connected','acc')",[conn,org,network])
  :db.query("insert into organization_integrations values($1,$2,'meta-ads','connected',$3)",[meta,org,JSON.stringify({facebook_page_id:'acc',instagram_business_id:'acc'})]);
const addPost=(network:string,id:string,ago:number,stats:unknown=null)=>db.query(`insert into social_remote_posts(organization_id,network,account_id,external_id,posted_at,title,caption,media,stats,stats_at,connection_id,integration_id) values($1,$2,'acc',$3,$4,$5,'c','[]',$6::jsonb,case when $6::jsonb is null then null else now() end,$7,$8)`,
  [org,network,id,new Date(Date.now()-ago*DAY).toISOString(),`t${id}`,stats&&JSON.stringify(stats),policy.isSocialProvider(network)?conn:null,policy.isSocialProvider(network)?null:meta]);
function setup(options:{oneByOne?:boolean;floorAgo?:number}={}){
  const today=dates.networkDay(Date.now()),fail={on:false};
  const days=vi.fn(async(from:string,to:string)=>{if(fail.on)throw Error('token secreto');const out=[];for(let d=from;d<=to;d=dates.shiftDay(d,1))out.push({day:d,metrics:{views:10,likes:1}});return out;});
  const insights=vi.fn(async(_c:unknown,_o:string,network:string,ids:string[])=>Object.fromEntries(ids.map(id=>[id,{accountId:'acc',network,values:{views:100,likes:5,comments:null}}])));
  const collector={account:'acc',oneByOne:Boolean(options.oneByOne),floor:dates.shiftDay(today,-(options.floorAgo??100)),days,followers:async()=>66,audience:async()=>({age:[{label:'25-34',value:60}]}),retention:async(ids:string[])=>[{label:'0',value:ids.length}]};
  const insightAuthorization=async(_c:unknown,_o:string,n:string)=>({account:'acc',connection:policy.isSocialProvider(n)?conn:null,integration:policy.isSocialProvider(n)?null:meta,version:'1'});
  const connectedNetworks=async()=>[...(await db.query<{provider:string}>('select provider from social_connections')).rows.map(r=>r.provider),...((await db.query('select 1 from organization_integrations')).rows.length?['instagram','facebook']:[])];
  const shared={'./insights-storage':{insightAuthorization},'./content-sync':{connectedNetworks},'./performance-model':model,'./performance-collect':{networkDay:dates.networkDay,shiftDay:dates.shiftDay,openCollector:async()=>collector}};
  const api=serverModuleHarness<typeof import('@/lib/social/performance-sync')>('src/lib/social/performance-sync.ts',{...shared,'node:crypto':{randomUUID},'./sync-model':sync,'./insights':{readSocialInsights:insights},'@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:async()=>undefined}});
  const read=serverModuleHarness<typeof import('@/lib/social/performance')>('src/lib/social/performance.ts',{...shared,'./whatsapp-posts':{whatsappPostPerformance:async()=>undefined},'./comment-performance':{commentPerformance:async()=>undefined},'./stories':{storyPerformance:async()=>({since:null,networks:[],parts:{instagram_story:[],facebook_story:[],whatsapp_status:[]},days:[],top:[]})}});
  return {api,read,days,insights,fail,today,client:pgliteClient(db) as never};
}
const state=async()=>(await db.query<Record<string,unknown>>('select * from social_stats_state')).rows[0];
const stored=async()=>(await db.query<{n:number}>("select count(*)::int n from social_account_days where metrics<>'{}'")).rows[0].n;

it('traz o passado em pedaços, sem perguntar antes da primeira publicação, e depois só os últimos dias',async()=>{
  await connect('instagram');await addPost('instagram','1',70);const f=setup({oneByOne:true,floorAgo:700});
  await f.api.requestStats(f.client,org,['instagram']);
  expect(await f.api.syncStats(f.client,org,'instagram')).toBe('reading');expect(await stored()).toBe(35);
  expect(await f.api.syncStats(f.client,org,'instagram')).toBe('reading');
  expect(await f.api.syncStats(f.client,org,'instagram')).toBe('done');
  expect(await stored()).toBe(71);
  expect(await state()).toMatchObject({history_done:true,followers:66,failures:0,audience:{age:[{label:'25-34',value:60}]}});
  f.days.mockClear();await db.exec("update social_stats_state set days_at=now()-interval '1 day'");
  await f.api.syncStats(f.client,org,'instagram');expect(f.days).toHaveBeenCalledTimes(1);
  expect(f.days.mock.calls[0][0]).toBe(dates.shiftDay(f.today,-5));
});
it('YouTube é relido inteiro e o que envelheceu sem nova leitura é apagado',async()=>{
  await connect('youtube');const f=setup();await f.api.requestStats(f.client,org);await f.api.syncStats(f.client,org,'youtube');expect(await stored()).toBe(100);
  await db.exec("update social_stats_state set days_at=now()-interval '1 day'");f.days.mockClear();await f.api.syncStats(f.client,org,'youtube');
  expect(f.days.mock.calls[0][0]).toBe(dates.shiftDay(f.today,-100));
  await db.exec("update social_account_days set collected_at=now()-interval '30 days'");await f.api.runDueStats(f.client);expect(await stored()).toBe(0);
});
it('no X não pergunta de posts antigos nem repete no mesmo dia, mesmo tocando em Sincronizar',async()=>{
  await connect('x');await addPost('x','1',3);await addPost('x','2',200);const f=setup();
  await f.api.requestStats(f.client,org);await f.api.syncStats(f.client,org,'x',true);
  expect(f.insights.mock.calls.map(c=>c[3])).toEqual([['1']]);
  await db.exec("update social_remote_posts set stats_at=now()-interval '2 hours'");await f.api.syncStats(f.client,org,'x',true);expect(f.insights).toHaveBeenCalledTimes(1);
});
it('falha não apaga nada, espera e não mostra o erro bruto',async()=>{
  await connect('threads');const f=setup();await f.api.requestStats(f.client,org);f.fail.on=true;
  expect(await f.api.syncStats(f.client,org,'threads')).toBe('failed');const s=await state();
  expect(s.error).not.toContain('secreto');expect(s.failures).toBe(1);expect(new Date(s.next_at as string).getTime()).toBeGreaterThan(Date.now()+10*60_000);
});
it('a rodada automática inclui as contas já sincronizadas e desconectar leva os números junto',async()=>{
  await connect('threads');await db.query("insert into social_sync_state(organization_id,network,account_id,connection_id) values($1,'threads','acc',$2)",[org,conn]);
  const f=setup();expect(await f.api.runDueStats(f.client)).toEqual({read:1,failed:0});expect(await stored()).toBe(100);
  await db.exec('delete from social_connections');expect(await stored()).toBe(0);expect(await state()).toBeUndefined();
});
it('o painel soma o período, compara com o anterior e conta TikTok no dia do post',async()=>{
  await connect('threads');await connect2('tiktok');const f=setup();
  await addPost('tiktok','a',3,{views:900,likes:90,comments:3,shares:1});await db.exec(`update social_remote_posts set connection_id='${other}'`);
  await addPost('tiktok','b',10,{views:300,likes:10,comments:0,shares:0});
  await f.api.requestStats(f.client,org,['threads']);await f.api.syncStats(f.client,org,'threads');
  const p=await f.read.socialPerformance(f.client,org,7,()=>true);
  const [threads,tiktok]=['threads','tiktok'].map(n=>p.networks.find(x=>x.network===n)!);
  expect(performanceTotal([threads],'views')).toMatchObject({value:70,change:0});expect(performanceTotal([threads],'reach')).toMatchObject({value:null,missing:['threads']});
  expect(performanceTotal([tiktok],'views')).toMatchObject({value:900,change:200});expect(tiktok.perPost).toContain('views');
  expect(performanceTotal(p.networks,'views').value).toBe(970);expect(performanceTotal(p.networks,'published').value).toBe(1);
  expect(tiktok.top).toMatchObject([{id:'a',views:900,engagement:94}]);expect(threads.followers).toBe(66);
  const text=performanceSummary(p,{tiktok:'TikTok',threads:'Threads'});expect(text.todasAsRedes).toMatchObject({'Visualizações':{total:970},Alcance:{total:null}});
});
it('todo o período começa na primeira publicação e não inventa comparação',async()=>{
  await connect('tiktok');const f=setup();await addPost('tiktok','a',3,{views:900});await addPost('tiktok','b',1200,{views:300});
  const p=await f.read.socialPerformance(f.client,org,0,()=>true);
  expect(p.all).toBe(true);expect(p.days).toBeGreaterThanOrEqual(1199);expect(performanceTotal(p.networks,'views')).toMatchObject({value:1200,change:null});
  const months=performanceChart(p.networks,'views',p.from,true);
  expect(months.length).toBeLessThan(45);expect(months.every(m=>m.before===null)).toBe(true);expect(months.slice(1).every(m=>m.date.endsWith('-01'))).toBe(true);
  expect(months.reduce((a,m)=>a+(m.now??0),0)).toBe(1200);
});
it('os totais das publicações antigas também são buscados, menos no X',async()=>{
  await connect('tiktok');await addPost('tiktok','velho',900);const f=setup();
  await f.api.requestStats(f.client,org);await f.api.syncStats(f.client,org,'tiktok');expect(f.insights.mock.calls.map(c=>c[3])).toEqual([['velho']]);
});
const other='44444444-4444-4444-8444-444444444444';
const connect2=(network:string)=>db.query("insert into social_connections values($1,$2,$3,'connected','acc')",[other,org,network]);

const net=(views:(number|null)[]):NetworkPerformance=>({network:'instagram',state:'ready',updatedAt:null,followers:null,followersChange:null,series:Object.fromEntries(model.performanceMetrics.map(m=>[m,m==='views'?views:views.map(()=>null)])) as NetworkPerformance['series'],perPost:[],top:[],slots:[],audience:{},retention:[],averageWatchSeconds:null});
it('dia ainda não informado não vira queda, e histórico curto não vira comparação',()=>{
  expect(performanceTotal([net([10,10,10,10,20,20,20,null])],'views')).toMatchObject({value:60,change:100});
  expect(performanceTotal([net([null,null,null,10,20,20,20,20])],'views')).toMatchObject({value:80,change:null});
  expect(performanceTotal([net([null,null,null,null,null,null,20,20])],'views')).toMatchObject({value:40,partial:['instagram']});
  expect(performanceChart([net([1,2,3,null])],'views','2026-12-01')).toEqual([{date:'2026-12-01',now:3,before:1},{date:'2026-12-02',now:null,before:2}]);
});
it('a variação geral vale quando quase todo o resultado pode ser comparado',()=>{
  const full=net([10,10,10,10,20,20,20,20]),late=(v:number)=>net([null,null,null,null,v,v,v,v]);
  expect(performanceTotal([full,late(1)],'views')).toMatchObject({value:84,change:100});expect(performanceTotal([full,late(20)],'views').change).toBeNull();
});
it('lê o dia certo da Meta no horário do Pacífico, inclusive na mudança de horário',async()=>{
  const graph=vi.fn(async(_path:string,params:Record<string,string>)=>params.metric.startsWith('page_')?{data:[{name:'page_media_view',values:[{value:4,end_time:'2026-12-02T08:00:00+0000'}]},{name:'page_follows',values:[{value:18,end_time:'2026-12-02T08:00:00+0000'}]}]}
    :{data:[{name:'views',total_value:{value:7}},{name:'reach',total_value:{value:3}}]});
  const api=collectorModule({graph}),fb=await api.openCollector(null as never,org,'facebook','2026-12-10'),ig=await api.openCollector(null as never,org,'instagram','2026-12-10');
  expect(await fb.days('2026-12-01','2026-12-01')).toEqual([{day:'2026-12-01',metrics:{views:4},followers:18}]);
  expect(await ig.days('2026-11-01','2026-11-01')).toEqual([{day:'2026-11-01',metrics:{views:7,reach:3}}]);
  const asked=graph.mock.calls.at(-1)![1];expect(Number(asked.until)-Number(asked.since)).toBe(25*3600-1);
  // Starting exactly at midnight, Meta adds the previous day and every number doubles.
  expect(Number(asked.since)*1000).toBe(dates.dayStart('2026-11-01')+1000);
});
it('YouTube: dia sem movimento é zero, dia ainda não fechado fica de fora',async()=>{
  const json=vi.fn(async()=>({columnHeaders:['day','views','estimatedMinutesWatched','likes','comments','shares','subscribersGained','subscribersLost'].map(name=>({name})),rows:[['2026-12-02',5,2,1,0,1,1,0]]}));
  const yt=await collectorModule({json}).openCollector(null as never,org,'youtube','2026-12-10'),rows=await yt.days('2026-12-01','2026-12-09');
  expect(rows.map(r=>[r.day,r.metrics.views])).toEqual([['2026-12-01',0],['2026-12-02',5],['2026-12-03',0],['2026-12-04',0],['2026-12-05',0],['2026-12-06',0]]);
  expect(rows[1].metrics).toMatchObject({watchSeconds:120,engagement:2,gained:1});
});
