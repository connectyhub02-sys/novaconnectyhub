import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {PGlite} from '@electric-sql/pglite';
import {commercialDb} from './helpers/commercial-db';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>client}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({consultationCredentialStatus:async()=>[],loadConsultationCredentials:async()=>({})}));
import {processBatchRow} from '@/lib/intelligence/batch-jobs';
import {encryptCredentialValue} from '@/lib/security/credentials-crypto';
import {POST} from '@/app/api/v1/intelligence/execute/route';
import {GET as getResult} from '@/app/api/v1/intelligence/requests/[id]/route';
import {createIntelligenceAgentTools} from '@/lib/intelligence/agent-verifications';
import {resolveConsultationCatalog} from '@/lib/intelligence/availability';
let db:PGlite;let org:string;let foreign:string;const user=randomUUID(),other=randomUUID();
const token='chi_'+ 'a'.repeat(64),otherToken='chi_'+'b'.repeat(64),keyId=randomUUID();
const fetcher=vi.fn(async()=>new Response(JSON.stringify({cnpj:'00000000000191',razao_social:'EMPRESA DE TESTE'})));
const client={
 rpc:async(name:string,args:Record<string,unknown>)=>{try{const keys=Object.keys(args);const r=await db.query<{value:unknown}>(`select ${name}(${keys.map((k,i)=>k+'=> $'+(i+1)).join(',')}) value`,Object.values(args));return {data:r.rows[0]?.value,error:null};}catch(e){return {data:null,error:{message:(e as Error).message}};}},
 from:(table:string)=>new Query(table),
};
class Query{
 columns='*';filters:Array<[string,string,unknown]>=[];mode='select';values:Record<string,unknown>={};conflict='';singleRow=false;
 constructor(readonly table:string){}
 select(cols:string){this.columns=cols;return this;}eq(k:string,v:unknown){this.filters.push([k,'=',v]);return this;}
 gt(k:string,v:unknown){this.filters.push([k,'>',v]);return this;}gte(k:string,v:unknown){this.filters.push([k,'>=',v]);return this;}
 like(k:string,v:unknown){this.filters.push([k,'like',v]);return this;}in(k:string,v:unknown[]){this.filters.push([k,'in',v]);return this;}
 maybeSingle(){this.singleRow=true;return this;}single(){this.singleRow=true;return this;}
 update(v:Record<string,unknown>){this.mode='update';this.values=v;return this;}
 upsert(v:Record<string,unknown>,opts:{onConflict:string}){this.mode='upsert';this.values=v;this.conflict=opts.onConflict;return this;}
 then(resolve:(value:unknown)=>unknown){return this.run().then(resolve);}
 async run(){try{const args:unknown[]=[];const value=(v:unknown)=>{args.push(v);return '$'+args.length;};let sql='';
 if(this.mode==='upsert'){const keys=Object.keys(this.values);sql=`insert into ${this.table}(${keys.join(',')}) values(${keys.map(k=>value(this.values[k])).join(',')}) on conflict (${this.conflict}) do update set ${keys.map(k=>k+'=excluded.'+k).join(',')} returning *`;}
 else{sql=this.mode==='select'?`select ${this.columns} from ${this.table}`:`update ${this.table} set ${Object.entries(this.values).map(([k,v])=>k+'='+value(v)).join(',')}`;
 if(this.filters.length)sql+=' where '+this.filters.map(([k,op,v])=>op==='in'?`${k} in (${(v as unknown[]).map(value).join(',')})`:`${k} ${op} ${value(v)}`).join(' and ');
 if(this.mode==='update')sql+=' returning *';}
 const r=await db.query(sql,args);return {data:this.singleRow?r.rows[0]??null:r.rows,error:null};
 }catch(e){return {data:null,error:{message:(e as Error).message}};}}
}
async function execute(body:Record<string,unknown>,id=randomUUID(),bearer=token){return POST(new Request('https://app.test/api/v1/intelligence/execute',{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify(body)}));}
async function balance(){return Number((await db.query<{n:string}>('select balance_credits n from intelligence_wallets where organization_id=$1',[org])).rows[0].n);}
const company={serviceCode:'br.company.lookup',input:{cnpj:'00000000000191'},maxCredits:25};
beforeAll(async()=>{
 db=await commercialDb();await db.exec(`alter table profiles add column signup_completed_at timestamptz,add column cpf_hash text;alter table organizations add column slug text unique,add column metadata jsonb default '{}';alter table organization_members add column role text;alter table leads add column if not exists metadata jsonb default '{}';`);
 for(const n of ['0257_intelligence_product_and_wallet','0258_intelligence_execution','0259_intelligence_free_sources','0260_intelligence_commercial_readiness'])await db.exec(readFileSync('supabase/migrations/'+n+'.sql','utf8'));
 for(const id of [user,other]){await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);await db.query("insert into profiles(id,full_name,phone_verified_at,signup_completed_at,cpf_hash) values($1,'TEST ONLY',now(),now(),'synthetic')",[id]);}
 org=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[user])).rows[0].r.id;
 foreign=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[other])).rows[0].r.id;
 await db.exec("update billing_plans set status='active' where plan_code='intelligence_avulso'");
 const sub=(await db.query<{id:string}>("select create_intelligence_checkout($1,$2,'intelligence_avulso',2900,29,$3,'consultas-v1-2026-12-08') id",[user,org,randomUUID()])).rows[0].id;
 const pay=(await db.query<{id:string}>('select id from billing_payments where subscription_id=$1',[sub])).rows[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[pay]);
 for(let i=0;i<2;i++)await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_avulso',now(),now()+interval '1 month','{}')",[pay]);
 for(const [id,o,t] of [[keyId,org,token],[randomUUID(),foreign,otherToken]])await db.query("insert into intelligence_api_keys(id,organization_id,name,key_hash,key_prefix,scopes,max_daily_credits,expires_at) values($1,$2,'test',$3,'chi_test',array['consultations:read','consultations:execute'],1000,now()+interval '90 days')",[id,o,createHash('sha256').update(t).digest('hex')]);
},60000);
beforeEach(()=>{vi.stubEnv('CREDENTIAL_ENCRYPTION_KEY','launch-test-only');vi.stubEnv('INTELLIGENCE_FREE_PROVIDERS_ENABLED','true');vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','false');vi.stubGlobal('fetch',fetcher);fetcher.mockClear();});
afterAll(async()=>{await db?.close();vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('runs confirmed payment -> key-authenticated query -> ledger once, preserving the AI wallet',async()=>{
 expect(await balance()).toBe(2900);const id=randomUUID();const first=await execute(company,id);const result=await first.json();expect(first.status).toBe(200);expect(result.creditsCharged).toBe(25);expect(result.fromCache).toBe(false);expect(result.sourceCheckedAt).toBeTruthy();
 expect(await (await execute(company,id)).json()).toEqual(result);expect(fetcher).toHaveBeenCalledOnce();expect(await balance()).toBe(2875);
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
 const forbidden=await getResult(new Request('https://app.test/api/v1/intelligence/requests/'+result.requestId,{headers:{Authorization:'Bearer '+otherToken}}),{params:Promise.resolve({id:result.requestId})});expect(forbidden.status).toBe(404);
});
it('reuses private cached source data on a new request and charges the disclosed platform tariff',async()=>{
 const r=await execute(company);expect(r.status).toBe(200);expect(await r.json()).toMatchObject({fromCache:true,creditsCharged:25});expect(fetcher).not.toHaveBeenCalled();expect(await balance()).toBe(2850);
 expect((await db.query("select has_table_privilege('authenticated','intelligence_source_cache','select') allowed")).rows[0]).toEqual({allowed:false});
});
it('rejects insufficient budget and unavailable datasets without debiting',async()=>{
 const before=await balance();expect((await execute({...company,maxCredits:1})).status).toBe(409);expect((await execute({serviceCode:'br.person.lookup',input:{cpf:'52998224725'},sandbox:true})).status).toBe(503);expect(await balance()).toBe(before);expect(fetcher).not.toHaveBeenCalled();
});
it('does not charge when a free source returns a known failure',async()=>{
 fetcher.mockResolvedValueOnce(new Response('',{status:503}));const before=await balance();const r=await execute({serviceCode:'br.address.lookup',input:{cep:'01001000'},maxCredits:5});expect(r.status).toBe(503);expect(await balance()).toBe(before);expect((await db.query('select reserved_credits::float n from intelligence_wallets where organization_id=$1',[org])).rows[0]).toEqual({n:0});
});
it('uses the same wallet for agent qualification, repeats the lead check once, and honors disablement',async()=>{
 const agentId=randomUUID(),leadId=randomUUID();await db.query('insert into leads(id,organization_id) values($1,$2)',[leadId,org]);
 const rule={serviceCode:'local.cpf.validate',enabled:true,requiredFields:['cpf'],triggerMoment:'on_collect',purpose:'Validar cadastro solicitado',requireAuthorization:false,maxCreditsPerLead:10,maxCreditsPerDay:100,validityHours:24};
 await db.query('insert into intelligence_agent_configs(organization_id,agent_id,config) values($1,$2,$3)',[org,agentId,JSON.stringify({enabled:true,rules:[rule]})]);
 const tools=await createIntelligenceAgentTools({client:client as never,organizationId:org,agentId,leadId,assertCurrent:async()=>{}});expect(tools).not.toBeNull();const before=await balance();const first=await tools!.execute('consultar_lead_0',{cpf:'52998224725'});expect(first.executed).toBe(true);expect((await tools!.execute('consultar_lead_0',{cpf:'52998224725'})).executed).toBe(true);expect(await balance()).toBe(before-2);
 await db.query("update intelligence_agent_configs set config=jsonb_set(config,'{enabled}','false') where agent_id=$1",[agentId]);expect((await tools!.execute('consultar_lead_0',{cpf:'52998224725'})).executed).toBe(false);expect(await balance()).toBe(before-2);
});
it('rejects revoked and malformed API credentials',async()=>{
 expect((await execute(company,randomUUID(),'bad')) .status).toBe(401);await db.query('update intelligence_api_keys set revoked_at=now() where id=$1',[keyId]);expect((await execute(company)).status).toBe(401);
});
it('keeps uncontracted providers out of the offer and requires flags, credentials and policy together',()=>{
 const policy={provider_id:'serpapi',enabled:true,contract_approved:true,cost_per_request_brl:0};
 const catalog=resolveConsultationCatalog([policy],[],{free:true,paid:true});expect(catalog.some(s=>s.provider==='bigdatacorp')).toBe(false);expect(catalog.find(s=>s.code==='web.search')?.executable).toBe(false);
 expect(resolveConsultationCatalog([policy],['serpapi'],{free:true,paid:true}).find(s=>s.code==='web.search')?.executable).toBe(true);
});

it('processes billable list rows once and stops a cancelled batch',async()=>{
 const id=randomUUID();const cipher=encryptCredentialValue(JSON.stringify([{cpf:'52998224725'},{cpf:'11111111111'}]));
 await db.query("insert into intelligence_batches(id,organization_id,request_key,fingerprint,service_code,status,mapping,input_cipher,row_count,unit_credits,max_credits,sandbox,purpose,authorized) values($1,$2,$3,'list-fixture','local.cpf.validate','queued',$4,$5,2,2,4,false,'Validar cadastro',true)",[id,org,randomUUID(),JSON.stringify({cpf:'cpf'}),cipher]);
 const before=await balance();expect(await processBatchRow(id,0)).toEqual({stop:false});expect(await processBatchRow(id,0)).toEqual({stop:false});expect(await balance()).toBe(before-2);
 await db.query("update intelligence_batches set status='cancelled' where id=$1",[id]);expect(await processBatchRow(id,1)).toEqual({stop:true});expect(await balance()).toBe(before-2);
 expect((await db.query('select row_index from intelligence_batch_results where batch_id=$1',[id])).rows).toEqual([{row_index:0}]);
});
it('enforces a supplier quota without financial cost bypass',async()=>{
 await db.exec("update intelligence_supplier_policies set max_monthly_requests=1 where provider_id='brasilapi'");
 const id=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'quota','br.company.lookup','api') r",[org,randomUUID()])).rows[0].r.id;
 await expect(db.query("select reserve_intelligence_supplier($1,'brasilapi')",[id])).rejects.toThrow('INTELLIGENCE_SUPPLIER_QUOTA_EXHAUSTED');
});
