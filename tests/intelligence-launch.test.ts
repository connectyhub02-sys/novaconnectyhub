import * as companySearch from '@/lib/intelligence/company-phone-index';
import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {PGlite} from '@electric-sql/pglite';
import {commercialDb} from './helpers/commercial-db';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>client}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({consultationCredentialStatus:async()=>Object.values(APIBRASIL_REVIEWED).map(p=>({provider:p.provider,configured:true,readable:true})),loadConsultationCredentials:async()=>({APIBRASIL_BEARER_TOKEN:'synthetic-token'})}));
const supplierAccount=vi.hoisted(()=>vi.fn(async()=>({balance:100})));
vi.mock('@/lib/intelligence/providers/apibrasil-account',()=>({getApiBrasilAccount:supplierAccount}));
import {APIBRASIL_REVIEWED} from '@/lib/intelligence/apibrasil-portfolio';
import {executeIntelligenceQuery} from '@/lib/intelligence/gateway';
import {processBatchRow} from '@/lib/intelligence/batch-jobs';
import {encryptCredentialValue} from '@/lib/security/credentials-crypto';
import {POST} from '@/app/api/v1/intelligence/execute/route';
import {GET as listKeys, POST as manageKey} from '@/app/api/admin/desenvolvedores/consultas/route';
vi.mock('@/lib/development-access',()=>({developmentAccess:async()=>({client,org})}));
import {GET as getResult} from '@/app/api/v1/intelligence/requests/[id]/route';
import {createIntelligenceAgentTools} from '@/lib/intelligence/agent-verifications';
import {requestResult} from '@/lib/intelligence/panel';
import {executeInternalConsultation} from '@/lib/intelligence/internal-use';
import {getConsultationPlans} from '@/lib/intelligence/commercial';
import {getConsultationCatalog,resolveConsultationCatalog} from '@/lib/intelligence/availability';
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
 limit(_n:number){void _n;return this;} order(_column:string){void _column;return this;}
 insert(v:Record<string,unknown>){this.mode='insert';this.values=v;return this;}
 maybeSingle(){this.singleRow=true;return this;}single(){this.singleRow=true;return this;}
 update(v:Record<string,unknown>){this.mode='update';this.values=v;return this;}
 upsert(v:Record<string,unknown>,opts:{onConflict:string}){this.mode='upsert';this.values=v;this.conflict=opts.onConflict;return this;}
 then(resolve:(value:unknown)=>unknown){return this.run().then(resolve);}
 async run(){try{const args:unknown[]=[];const value=(v:unknown)=>{args.push(v);return '$'+args.length;};let sql='';
 if(this.mode==='insert'){const keys=Object.keys(this.values);sql=`insert into ${this.table}(${keys.join(',')}) values(${keys.map(k=>value(this.values[k])).join(',')}) returning *`;}
 else if(this.mode==='upsert'){const keys=Object.keys(this.values);sql=`insert into ${this.table}(${keys.join(',')}) values(${keys.map(k=>value(this.values[k])).join(',')}) on conflict (${this.conflict}) do update set ${keys.map(k=>k+'=excluded.'+k).join(',')} returning *`;}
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
 await db.exec(`alter table profiles add column is_platform_admin boolean default false;alter table billing_plans add column metadata jsonb default '{}',add column short_description text,add column updated_at timestamptz default now(),add column sort_order integer default 0;create table maintenance_audit_logs(actor_id uuid,event_type text,target_table text,target_id uuid,metadata jsonb);`);
 for(const n of ['0257_intelligence_product_and_wallet','0258_intelligence_execution','0259_intelligence_free_sources','0260_intelligence_commercial_readiness','0263_intelligence_commercial_configuration','0264_intelligence_plan_discount_guard','0265_intelligence_paid_catalog','0266_apibrasil_catalog_and_plans'])await db.exec(readFileSync('supabase/migrations/'+n+'.sql','utf8'));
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
 const before=await balance();expect((await execute({...company,maxCredits:1})).status).toBe(409);expect((await execute({serviceCode:'br.person.lookup',input:{cpf:'52998224725'},sandbox:true})).status).toBe(404);expect(await balance()).toBe(before);expect(fetcher).not.toHaveBeenCalled();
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
it('saves selected-service packages atomically and snapshots them into purchases',async()=>{
 const admin=randomUUID(),buyer=randomUUID();
 for(const id of [admin,buyer]){await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);await db.query("insert into profiles(id,is_platform_admin,full_name,phone_verified_at,signup_completed_at,cpf_hash) values($1,$2,'TEST ONLY',now(),now(),'synthetic')",[id,id===admin]);}
 const o=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[buyer])).rows[0].r.id;
 const value={code:'intelligence_custom',name:'Pacote CPF',status:'active',billingCycle:'one_time',priceBrl:12,credits:1000,discountPercent:0,serviceCodes:['local.cpf.validate']};
 await expect(db.query('select admin_save_intelligence_plan($1,$2)',[buyer,JSON.stringify(value)])).rejects.toThrow('INTELLIGENCE_ADMIN_REQUIRED');
 await expect(db.query('select admin_save_intelligence_plan($1,$2)',[admin,JSON.stringify({...value,discountPercent:5})])).rejects.toThrow('intelligence_recurring_discount_check');
 const saved=(await db.query<{r:{updatedAt:string}}>('select admin_save_intelligence_plan($1,$2) r',[admin,JSON.stringify(value)])).rows[0].r;
 await expect(db.query('select admin_save_intelligence_plan($1,$2)',[admin,JSON.stringify(value)])).rejects.toThrow('INTELLIGENCE_CONFIGURATION_CONFLICT');
 const sub=(await db.query<{id:string}>("select create_intelligence_checkout_v2($1,$2,'intelligence_custom',1000,12,$3,'consultas-v2-2026-12-08',$4) id",[buyer,o,randomUUID(),saved.updatedAt])).rows[0].id;
 const pay=(await db.query<{id:string}>('select id from billing_payments where subscription_id=$1',[sub])).rows[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[pay]);
 await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_custom',now(),now()+interval '1 month','{}')",[pay]);
 const allowed=async()=> (await db.query<{codes:string[]}>('select intelligence_allowed_services($1) codes',[o])).rows[0].codes;
 expect(await allowed()).toEqual(['local.cpf.validate']);
 const edited={...value,serviceCodes:['local.email.validate'],priceBrl:15};
 await db.query('select admin_save_intelligence_plan($1,$2,$3)',[admin,JSON.stringify(edited),saved.updatedAt]);
 expect(await allowed()).toEqual(['local.cpf.validate']);
 await expect(db.query("select create_intelligence_checkout_v2($1,$2,'intelligence_custom',1000,12,$3,'consultas-v2-2026-12-08',$4)",[buyer,o,randomUUID(),saved.updatedAt])).rejects.toThrow('INTELLIGENCE_TERMS_CHANGED');
 await expect(db.query("select reserve_intelligence_credits($1,$1,$2,'local.email.validate','api','test',2)",[o,randomUUID()])).rejects.toThrow('INTELLIGENCE_SERVICE_NOT_INCLUDED');
 expect((await db.query('select balance_credits::float balance,reserved_credits::float reserved from intelligence_wallets where organization_id=$1',[o])).rows[0]).toEqual({balance:1000,reserved:0});
 const version=(await db.query<{v:string}>("select updated_at::text v from billing_plans where plan_code='intelligence_custom'")).rows[0].v;
 const second=(await db.query<{id:string}>("select create_intelligence_checkout_v2($1,$2,'intelligence_custom',1000,15,$3,'consultas-v2-2026-12-08',$4) id",[buyer,o,randomUUID(),version])).rows[0].id;
 const pay2=(await db.query<{id:string}>('select id from billing_payments where subscription_id=$1',[second])).rows[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[pay2]);
 await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_custom',now(),now()+interval '1 month','{}')",[pay2]);
 expect((await allowed()).sort()).toEqual(['local.cpf.validate','local.email.validate'].sort());
 await db.query("update billing_payments set status='refunded' where id=$1",[pay]);expect(await allowed()).toEqual(['local.email.validate']);
 await db.query("select grant_intelligence_credits($1,50,'grant',$2,'{\"source\":\"admin_manual_grant\"}')",[o,randomUUID()]);expect(await allowed()).toHaveLength(9);
 expect((await db.query("select * from maintenance_audit_logs where event_type='intelligence.plan_saved'")).rows).toHaveLength(2);
 expect((await db.query("select has_function_privilege('authenticated','admin_save_intelligence_plan(uuid,jsonb,timestamptz)','execute') allowed")).rows[0]).toEqual({allowed:false});
});
it('updates a service rate with optimistic locking and validates its cost',async()=>{
 const admin=(await db.query<{id:string}>('select id from profiles where is_platform_admin')).rows[0].id;
 const rate=(await db.query<{v:string}>("select updated_at::text v from intelligence_service_rates where service_code='local.cpf.validate'")).rows[0];
 const value={code:'local.cpf.validate',credits:3,operationalCost:.001,targetMargin:70};
 await expect(db.query('select admin_save_intelligence_rate($1,$2,$3)',[admin,JSON.stringify({...value,credits:-1}),rate.v])).rejects.toThrow('INTELLIGENCE_INVALID_CONFIGURATION');
 await db.query('select admin_save_intelligence_rate($1,$2,$3)',[admin,JSON.stringify(value),rate.v]);
 await expect(db.query('select admin_save_intelligence_rate($1,$2,$3)',[admin,JSON.stringify(value),rate.v])).rejects.toThrow('INTELLIGENCE_CONFIGURATION_CONFLICT');
 expect((await db.query("select credits::float credits,operational_cost_brl::float cost from intelligence_service_rates where service_code='local.cpf.validate'")).rows[0]).toEqual({credits:3,cost:.001});
 expect((await db.query("select has_table_privilege('anon','intelligence_service_rates','select') allowed")).rows[0]).toEqual({allowed:false});
});
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
it('scopes subscription consumption discounts to the purchased services and paid period',async()=>{
 await db.query("update organization_subscriptions set status='active',current_period_end=now()+interval '1 month',metadata=jsonb_set(metadata,'{commercial_terms}',(metadata->'commercial_terms') || '{\"billing_cycle\":\"recurring\",\"intelligence_discount_percent\":10,\"intelligence_service_codes\":[\"br.company.lookup\"]}'::jsonb) where organization_id=$1",[org]);
 const wallet=await getIntelligenceWalletSummary(org,client as never);expect(wallet.serviceDiscounts).toEqual({'br.company.lookup':10});expect(wallet.allowedServiceCodes).toHaveLength(9);
 await db.query("update organization_subscriptions set current_period_end=now()-interval '1 second' where organization_id=$1",[org]);
 expect((await getIntelligenceWalletSummary(org,client as never)).serviceDiscounts).toEqual({});
});

it('keeps new paid SKUs unavailable and blocks active plans until the supplier is configured',async()=>{
 expect((await db.query("select * from intelligence_supplier_policies where provider_id in ('twilio_line','twilio_identity','zerobounce','serpro_cpf') and (enabled or contract_approved or cost_per_request_brl is not null)")).rows).toHaveLength(0);
 expect((await db.query("select * from intelligence_service_rates where not legacy_grant_eligible")).rows).toHaveLength(8);
 await expect(db.exec("update billing_plans set metadata=jsonb_set(metadata,'{intelligence_service_codes}','[\"br.phone.carrier\"]') where plan_code='intelligence_avulso'")).rejects.toThrow('PAID_SERVICE_NOT_READY');
 const policies=[{provider_id:'twilio_line',enabled:true,contract_approved:true,cost_per_request_brl:.05,max_daily_brl:1,max_monthly_brl:10}];
 expect(resolveConsultationCatalog(policies,['twilio_line'],{free:true,paid:true,paidActivation:true}).find(s=>s.code==='br.phone.carrier')).toBeUndefined();
});

it('never dispatches or debits the new paid services while activation is blocked',async()=>{
 const before=await balance();
 const paidTestKey='chi_'+('7'.repeat(64));
 await db.query("insert into intelligence_api_keys(id,organization_id,name,key_hash,key_prefix,scopes,max_daily_credits,expires_at) values($1,$2,'paid-disabled-test',$3,'chi_test',array['consultations:read','consultations:execute'],1000,now()+interval '90 days')",[randomUUID(),org,createHash('sha256').update(paidTestKey).digest('hex')]);
 const inputs:Record<string,Record<string,string>>={
  'br.phone.carrier':{phone:'11999999999'},
  'br.phone.identity_match':{phone:'11999999999',firstName:'TEST',lastName:'SYNTHETIC',addressLine1:'TEST ONLY 1'},
  'email.deliverability':{email:'synthetic@example.test'},
  'br.cpf.registration':{cpf:'52998224725',birthDate:'2000-01-01',fullName:'TEST SYNTHETIC'},
 };
 for(const [serviceCode,input] of Object.entries(inputs)){
  const result=await execute({serviceCode,input,purpose:'Synthetic verification test',authorizationGranted:true},randomUUID(),paidTestKey);
  expect(result.status).toBeGreaterThanOrEqual(400);expect(await result.json()).toMatchObject({error:'INTELLIGENCE_SERVICE_NOT_FOUND'});
 }
 expect(await balance()).toBe(before);expect(fetcher).not.toHaveBeenCalled();
});

it('prepares APIBrasil packages without granting new services to historical wallets',async()=>{
 const plans=(await db.query<{status:string;monthly_price_brl:string;included_credits:string}>("select status,monthly_price_brl,included_credits from billing_plans where metadata->>'apibrasil_launch'='true'")).rows;
 expect(plans).toHaveLength(3);expect(plans.every(p=>p.status==='draft'&&Number(p.monthly_price_brl)/Number(p.included_credits)>=.01)).toBe(true);
 expect((await db.query("select service_code from intelligence_service_rates where provider_id like 'apibrasil_%' and legacy_grant_eligible")).rows).toHaveLength(0);
 await expect(db.exec("update billing_plans set status='active' where plan_code='intelligence_dados_avulso'")).rejects.toThrow('PAID_SERVICE_NOT_READY');
 expect((await db.query("select has_table_privilege('authenticated','intelligence_supplier_catalogs','select') allowed")).rows[0]).toEqual({allowed:false});
});
it('rejects package discounts and rate edits that break APIBrasil margin assumptions',async()=>{
 await expect(db.exec("update billing_plans set monthly_price_brl=10 where plan_code='intelligence_dados_avulso'")).rejects.toThrow('PACKAGE_MARGIN_TOO_LOW');
 await expect(db.exec("update billing_plans set metadata=jsonb_set(metadata,'{intelligence_discount_percent}','20') where plan_code='intelligence_dados_pro'")).rejects.toThrow('PACKAGE_MARGIN_TOO_LOW');
 await expect(db.exec("update intelligence_service_rates set credits=1 where service_code='br.vehicle.fipe'")).rejects.toThrow('MARGIN_TOO_LOW');
 await expect(db.exec("update intelligence_service_rates set operational_cost_brl=null where service_code='br.vehicle.fipe'")).rejects.toThrow('COST_REQUIRED');
 await expect(db.exec("update intelligence_supplier_policies set enabled=true,cost_per_request_brl=10 where provider_id='apibrasil_fipe'")).rejects.toThrow('REPRICE_BEFORE_ENABLEMENT');
});
it('pauses APIBrasil after confirmed supplier cost drift without increasing a customer charge',async()=>{
 const request=randomUUID();
 await db.query("insert into intelligence_requests(id,organization_id,idempotency_key,fingerprint,service_code,channel,status) values($1,$2,$3,'test','br.vehicle.fipe','api','processing')",[request,org,randomUUID()]);
 await db.exec("update intelligence_supplier_policies set enabled=true where provider_id='apibrasil_fipe'");
 await db.query("insert into intelligence_supplier_usage(request_id,provider_id,estimated_cost_brl) values($1,'apibrasil_fipe',.06)",[request]);
 const before=await balance();
 await db.query("update intelligence_supplier_usage set actual_cost_brl=.07 where request_id=$1",[request]);
 expect((await db.query("select enabled from intelligence_supplier_policies where provider_id='apibrasil_fipe'")).rows[0]).toEqual({enabled:false});expect(await balance()).toBe(before);
});


it('saves all catalog prices atomically, protects versions and never enables inventory',async()=>{
 await db.exec(readFileSync('supabase/migrations/0267_intelligence_unified_catalog.sql','utf8'));
 const admin=(await db.query<{id:string}>('select id from profiles where is_platform_admin')).rows[0].id;
 const rate=(await db.query<{v:string}>("select updated_at::text v from intelligence_service_rates where service_code='br.vehicle.fipe'")).rows[0].v;
 const policy=(await db.query<{v:string}>("select updated_at::text v from intelligence_supplier_policies where provider_id='apibrasil_fipe'")).rows[0].v;
 const value={key:'apibrasil:12ac7a9-ecaf-44b7-a765-99b6741f2dbc',serviceCode:'br.vehicle.fipe',providerId:'apibrasil_fipe',cost:.08,operationalCost:.01,saleBrl:.12,targetMargin:30,updatedAt:null,rateUpdatedAt:rate,policyUpdatedAt:policy};
 await expect(db.query('select admin_save_intelligence_product($1,$2)',[other,JSON.stringify(value)])).rejects.toThrow('ADMIN_REQUIRED');
 await db.query('select admin_save_intelligence_product($1,$2)',[admin,JSON.stringify(value)]);
 expect((await db.query("select credits::float credits from intelligence_service_rates where service_code='br.vehicle.fipe'")).rows[0]).toEqual({credits:12});
 expect((await db.query("select cost_per_request_brl::float cost,enabled from intelligence_supplier_policies where provider_id='apibrasil_fipe'")).rows[0]).toEqual({cost:.08,enabled:false});
 await expect(db.query('select admin_save_intelligence_product($1,$2)',[admin,JSON.stringify({...value,cost:999})])).rejects.toThrow('CONFLICT');
 expect((await db.query("select cost_per_request_brl::float cost from intelligence_supplier_policies where provider_id='apibrasil_fipe'")).rows[0]).toEqual({cost:.08});
 const inventory={...value,key:'apibrasil:inventory-only',serviceCode:null,providerId:null,updatedAt:null,saleBrl:7.23,cost:2.42};
 await db.query('select admin_save_intelligence_product($1,$2)',[admin,JSON.stringify(inventory)]);
 expect((await db.query("select * from intelligence_catalog_prices where product_key='apibrasil:inventory-only'")).rows).toHaveLength(1);
 expect((await db.query("select * from intelligence_service_rates where service_code='inventory-only'")).rows).toHaveLength(0);
 expect((await db.query("select has_table_privilege('authenticated','intelligence_catalog_prices','select') allowed")).rows[0]).toEqual({allowed:false});
 expect((await db.query("select has_function_privilege('authenticated','admin_save_intelligence_product(uuid,jsonb)','execute') allowed")).rows[0]).toEqual({allowed:false});
 const before=await balance(),request=randomUUID();
 await db.query("insert into intelligence_requests(id,organization_id,idempotency_key,fingerprint,service_code,channel,status) values($1,$2,$3,'test','br.vehicle.fipe','admin_internal','uncertain')",[request,org,randomUUID()]);
 await db.query("insert into intelligence_supplier_usage(request_id,provider_id,estimated_cost_brl,status) values($1,'apibrasil_fipe',.08,'uncertain')",[request]);
 await db.query('select reconcile_intelligence_internal($1,$2,$3,$4)',[admin,request,encryptCredentialValue('{}'),'Supplier verified manually']);
 expect(await balance()).toBe(before);
 expect((await db.query('select status from intelligence_requests where id=$1',[request])).rows[0]).toEqual({status:'completed'});
 await expect(db.query('select reconcile_intelligence_internal($1,$2,null,$3)',[admin,request,'Supplier verified manually'])).rejects.toThrow('REQUEST_STATE');
});


it('records internal real usage once without a customer ledger entry, including uncertain dispatch',async()=>{
 const admin=(await db.query<{id:string}>('select id from profiles where is_platform_admin')).rows[0].id;
 await db.query("insert into organization_members(organization_id,user_id,role) values($1,$2,'owner')",[org,admin]);
 const before=await balance(),ledger=(await db.query('select count(*) n from intelligence_ledger')).rows[0];
 const input={serviceCode:'br.address.lookup',input:{cep:'01001000'},purpose:'Verificar endereco interno',idempotencyKey:randomUUID(),maxCostBrl:0,sandbox:false};
 const first=await executeInternalConsultation(admin,input,org);expect(first).toMatchObject({internalUse:true,creditsCharged:0,status:'completed'});
 await expect(requestResult(org,first.requestId,client as never)).rejects.toThrow('REQUEST_NOT_FOUND');
 expect(await executeInternalConsultation(admin,input,org)).toEqual(first);expect(fetcher).toHaveBeenCalledOnce();expect(await balance()).toBe(before);
 expect((await db.query('select count(*) n from intelligence_ledger')).rows[0]).toEqual(ledger);
 await expect(executeInternalConsultation(other,input,org)).rejects.toThrow('ADMIN_REQUIRED');
 fetcher.mockRejectedValueOnce(Error('network timeout'));
 const failure={...input,idempotencyKey:randomUUID()};
 await expect(executeInternalConsultation(admin,failure,org)).rejects.toThrow('REQUEST_PENDING');
 await expect(executeInternalConsultation(admin,failure,org)).rejects.toThrow('REQUEST_PENDING');
 expect(fetcher).toHaveBeenCalledTimes(2);expect(await balance()).toBe(before);
});

it('retires suppliers without touching wallets, past usage or the SerpApi policy',async()=>{
 const before=await db.query('select * from intelligence_wallets order by organization_id');
 const usage=await db.query('select count(*) n from intelligence_supplier_usage');
 const serp=await db.query("select * from intelligence_supplier_policies where provider_id='serpapi'");
 await db.exec(readFileSync('supabase/migrations/0269_intelligence_provider_retirement.sql','utf8'));
 expect((await db.query('select * from intelligence_wallets order by organization_id')).rows).toEqual(before.rows);
 expect((await db.query('select count(*) n from intelligence_supplier_usage')).rows).toEqual(usage.rows);
 expect((await db.query("select * from intelligence_supplier_policies where provider_id='serpapi'")).rows).toEqual(serp.rows);
 await expect(db.exec("update intelligence_supplier_policies set enabled=true where provider_id='twilio_line'")).rejects.toThrow('PROVIDER_RETIRED');
 await expect(db.query("insert into intelligence_supplier_usage(request_id,provider_id,estimated_cost_brl) values($1,'twilio_line',1)",[randomUUID()])).rejects.toThrow('PROVIDER_RETIRED');
 await expect(db.exec("update billing_plans set status='draft',metadata=jsonb_set(metadata,'{intelligence_service_codes}','[\"br.phone.carrier\"]') where plan_code='intelligence_avulso'")).rejects.toThrow('SERVICE_RETIRED');
});


it('migrates verified contracts without changing historical grants and keeps supplier failures disabled',async()=>{
 const before=await balance();
 await db.exec(readFileSync('supabase/migrations/0279_intelligence_connection_checks.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/0280_apibrasil_reviewed_execution.sql','utf8'));
 expect(await balance()).toBe(before);
 const providers=(await db.query<{enabled:boolean}>("select enabled from intelligence_supplier_policies where provider_id like 'apibrasil_%'")).rows;
 expect(providers).toHaveLength(21);expect(providers.filter(p=>p.enabled)).toHaveLength(19);
 const plans=(await db.query<{n:number}>("select jsonb_array_length(metadata->'intelligence_service_codes') n from billing_plans where plan_code='intelligence_dados_avulso'")).rows;
 expect(plans[0].n).toBe(19);
 expect((await db.query<{r:string[]}>('select intelligence_allowed_services($1) r',[org])).rows[0].r).not.toContain('br.company.sintegra');
});
it('executes a paid reviewed contract through API, panel and agent with one debit per operation and recorded supplier costs',async()=>{
 vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','true');
 await db.query('update intelligence_api_keys set revoked_at=null where id=$1',[keyId]);
 const sub=(await db.query<{id:string}>("select create_intelligence_checkout($1,$2,'intelligence_dados_avulso',4900,49,$3,'consultas-v1-2026-12-08') id",[user,org,randomUUID()])).rows[0].id;
 const pay=(await db.query<{id:string}>('select id from billing_payments where subscription_id=$1',[sub])).rows[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[pay]);
 await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_dados_avulso',now(),now()+interval '1 month','{}')",[pay]);
 fetcher.mockImplementation(async()=>new Response(JSON.stringify({error:false,homolog:false,tax:'0,660',data:{cnpj:'11222333000181',nomeEmpresarial:'EMPRESA SINTETICA',situacaoCadastral:'Habilitada',socios:[{cpf:'PRIVATE'}]}})));
 const input={cnpj:'11222333000181',uf:'SP'},serviceCode='br.company.sintegra';
 const before=await balance(),key=randomUUID();
 const first=await execute({serviceCode,input,maxCredits:208},key);expect(first.status).toBe(200);
 const firstBody=await first.json();expect(firstBody.creditsCharged).toBe(208);expect(JSON.stringify(firstBody)).not.toContain('PRIVATE');
 expect(await (await execute({serviceCode,input,maxCredits:208},key)).json()).toEqual(firstBody);
 const panel={walletOrganizationId:org,executorOrganizationId:org,serviceCode,input,channel:'panel' as const,idempotencyKey:randomUUID(),maxCredits:208};
 expect((await executeIntelligenceQuery(panel,client as never)).creditsCharged).toBe(208);
 expect((await executeIntelligenceQuery(panel,client as never)).creditsCharged).toBe(208);
 const agentId=randomUUID(),leadId=randomUUID();await db.query('insert into leads(id,organization_id) values($1,$2)',[leadId,org]);
 const rule={serviceCode,enabled:true,requiredFields:['cnpj','uf'],triggerMoment:'on_collect',purpose:'Conferir cadastro informado',requireAuthorization:false,maxCreditsPerLead:208,maxCreditsPerDay:1000,validityHours:24};
 await db.query('insert into intelligence_agent_configs(organization_id,agent_id,config) values($1,$2,$3)',[org,agentId,JSON.stringify({enabled:true,rules:[rule]})]);
 const tools=await createIntelligenceAgentTools({client:client as never,organizationId:org,agentId,leadId,assertCurrent:async()=>{}});
 expect(tools).not.toBeNull();expect((await tools!.execute('consultar_lead_0',input)).executed).toBe(true);expect((await tools!.execute('consultar_lead_0',input)).executed).toBe(true);
 expect(await balance()).toBe(before-624);expect(fetcher).toHaveBeenCalledTimes(3);
 const costs=(await db.query<{n:number}>("select actual_cost_brl::float n from intelligence_supplier_usage where provider_id='apibrasil_company_sintegra' and status='consumed'")).rows;
 expect(costs).toEqual([{n:.66},{n:.66},{n:.66}]);
});


it('keeps funded customer access and offers when supplier funding is zero; API and agent failures preserve credits',async()=>{
 vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','true');vi.stubEnv('INTELLIGENCE_COMMERCIAL_ENABLED','true');
 supplierAccount.mockResolvedValue({balance:0});
 const before=await balance(),catalog=await getConsultationCatalog(client as never);
 expect(catalog.find(s=>s.code==='br.company.sintegra')?.executable).toBe(true);
 expect((await getConsultationPlans(client as never)).find(p=>p.code==='intelligence_dados_avulso')?.enabled).toBe(true);
 const r=await execute({serviceCode:'br.company.sintegra',input:{cnpj:'11222333000181',uf:'SP'},maxCredits:208});
 expect(r.status).toBe(503);expect(await r.json()).toMatchObject({error:'INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT',message:expect.stringContaining('administradores da ConnectyHub')});
 expect(await balance()).toBe(before);expect(fetcher).not.toHaveBeenCalled();
 const row=(await db.query<{agent_id:string}>("select agent_id from intelligence_agent_configs where organization_id=$1 and config->'rules' @> $2::jsonb",[org,JSON.stringify([{serviceCode:"br.company.sintegra"}])])).rows[0];
 const leadId=randomUUID();await db.query('insert into leads(id,organization_id) values($1,$2)',[leadId,org]);
 const tools=await createIntelligenceAgentTools({client:client as never,organizationId:org,agentId:row.agent_id,leadId,assertCurrent:async()=>{}});
 expect(tools).not.toBeNull();expect(await tools!.execute('consultar_lead_0',{cnpj:'11222333000181',uf:'SP'})).toEqual({executed:false,pausedReason:'provider_error'});
 expect(await balance()).toBe(before);expect(fetcher).not.toHaveBeenCalled();
 expect((await db.query('select reserved_credits::float n from intelligence_wallets where organization_id=$1',[org])).rows[0]).toEqual({n:0});
 supplierAccount.mockResolvedValue({balance:100});
});

it('makes manual wallet grants general-purpose without changing balances or purchased package rights',async()=>{
 const manual=(await db.query<{wallet_organization_id:string}>("select wallet_organization_id from intelligence_ledger where metadata->>'source'='admin_manual_grant' limit 1")).rows[0].wallet_organization_id;
 const beforeWallets=await db.query('select * from intelligence_wallets order by organization_id'),beforeLedger=await db.query('select * from intelligence_ledger order by id');
 const purchased=(await db.query<{r:string[]}>('select intelligence_allowed_services($1) r',[org])).rows[0].r;
 await db.exec(readFileSync('supabase/migrations/0281_intelligence_manual_credit_access.sql','utf8'));
 expect((await db.query<{r:string[]}>('select intelligence_allowed_services($1) r',[manual])).rows[0].r).toContain('br.company.sintegra');
 expect((await db.query<{r:string[]}>('select intelligence_allowed_services($1) r',[org])).rows[0].r).toEqual(purchased);
 expect((await db.query('select * from intelligence_wallets order by organization_id')).rows).toEqual(beforeWallets.rows);
 expect((await db.query('select * from intelligence_ledger order by id')).rows).toEqual(beforeLedger.rows);
});

it('creates a dedicated company credential, runs a sandbox lookup, hides the secret and enforces revocation',async()=>{
 const endpoint='https://app.test/api/admin/desenvolvedores/consultas?empresa='+org;
 const change=(body:object)=>manageKey(new Request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
 const before=await balance();
 const issued=await change({action:'createKey',name:'Teste isolado',scopes:['consultations:execute'],dailyLimit:75});
 expect(issued.status).toBe(200);
 const {token:secret}=await issued.json();
 expect(secret).toMatch(/^chi_[a-f0-9]{64}$/);
 const response=await listKeys(new Request(endpoint));
 const {keys}=await response.json();
 expect(JSON.stringify(keys)).not.toContain(secret);
 const key=keys.find((item:{name:string})=>item.name==='Teste isolado');
 expect(Number(key.max_daily_credits)).toBe(75);
 expect(key.key_prefix).toEqual(secret.slice(0,12));
 const sandbox={serviceCode:'br.company.lookup',input:company.input,sandbox:true};
 const lookup=await execute(sandbox,randomUUID(),secret);
 expect(lookup.status).toBe(200);
 expect(await lookup.json()).toMatchObject({sandbox:true,creditsCharged:0});
 expect((await change({action:'revokeKey',id:key.id})).status).toBe(200);
 expect((await execute(sandbox,randomUUID(),secret)).status).toBe(401);
 expect(await balance()).toBe(before);
 expect(fetcher).not.toHaveBeenCalled();
});

it('credits a R$ 100 prepaid order only once upon payment and rejects mismatched amounts',async()=>{
 await db.exec(readFileSync('supabase/migrations/0313_consultation_brl_checkout.sql','utf8'));
 const buyer=randomUUID(), request=randomUUID();
 await db.query('insert into auth.users(id,email) values($1,$2)',[buyer,buyer+'@example.test']);
 await db.query("insert into profiles(id,is_platform_admin,full_name,phone_verified_at,signup_completed_at,cpf_hash) values($1,false,'TEST ONLY',now(),now(),'synthetic')",[buyer]);
 const o=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[buyer])).rows[0].r.id;
 const version=(await db.query<{stamp:string}>("select updated_at::text stamp from billing_plans where plan_code='intelligence_avulso'")).rows[0].stamp;
 const order=(units:number,brl:number,id=request)=>db.query<{id:string}>("select create_intelligence_checkout_v2($1,$2,'intelligence_avulso',$3,$4,$5,'consultas-v2-2026-12-08',$6) id",[buyer,o,units,brl,id,version]);
 const units=async()=>Number((await db.query<{n:string}>('select balance_credits n from intelligence_wallets where organization_id=$1',[o])).rows[0]?.n??0);
 for(const [u,p] of [[10001,100],[1000,10],[10000.1,100.001]])await expect(order(u,p)).rejects.toThrow('INTELLIGENCE_TERMS_CHANGED');
 const sub=(await order(10000,100)).rows[0].id;
 expect((await order(10000,100)).rows[0].id).toBe(sub);
 await expect(order(10100,101)).rejects.toThrow('INTELLIGENCE_IDEMPOTENCY_CONFLICT');
 const payments=(await db.query<{id:string,brl:number}>('select id,amount_brl::float brl from billing_payments where subscription_id=$1',[sub])).rows;
 expect(payments).toHaveLength(1);
 expect(payments[0].brl).toBe(100);
 expect(await units()).toBe(0);
 const pay=payments[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[pay]);
 for(let i=0;i<2;i++)await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_avulso',now(),now()+interval '1 month','{}')",[pay]);
 expect(await units()).toBe(10000);
 const key=randomUUID();
 const id=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'fixture','local.cpf.validate','panel') r",[o,key])).rows[0].r.id;
 await expect(db.query("select reserve_intelligence_credits($1,$1,$2,'fixture.brl','panel','test',723,$3,'{}')",[o,randomUUID(),randomUUID()])).rejects.toThrow('INTELLIGENCE_SERVICE_NOT_INCLUDED');
 // Simulated R$ 7.23 reservation on a service included in this package.
 await db.query("select reserve_intelligence_credits($1,$1,$2,'local.cpf.validate','panel','test',723,$3,'{}')",[o,id,key]);
 for(let i=0;i<2;i++)await db.query("select settle_intelligence_reservation($1,723,'{}')",[id]);
 expect(await units()).toBe(9277);
 const ledger=await db.query("select amount_credits::float charged,balance_after_credits::float remaining from intelligence_ledger where request_id=$1 and entry_type='debit'",[id]);
 expect(ledger.rows).toEqual([{charged:-723,remaining:9277}]);
});

it('adds new operations without touching balances, historical payments or re-enabling paused providers', async () => {
  const before = await balance();
  const original = (await db.query('select id, payload from billing_payments order by id')).rows;
  const sql = readFileSync('supabase/migrations/0327_consultas_apibrasil.sql', 'utf8');
  await db.exec(sql);
  await db.exec(
    "update intelligence_supplier_policies set enabled=false where provider_id='apibrasil_phone_operator'",
  );
  await db.exec(sql);
  expect(
    (
      await db.query(
        "select enabled from intelligence_supplier_policies where provider_id='apibrasil_phone_operator'",
      )
    ).rows,
  ).toEqual([{ enabled: false }]);
  expect(
    (
      await db.query(
        "select credits::int n from intelligence_service_rates where service_code='br.phone.operator'",
      )
    ).rows,
  ).toEqual([{ n: 27 }]);
  expect(
    (
      await db.query(
        "select jsonb_array_length(metadata->'intelligence_service_codes') n from billing_plans where plan_code='intelligence_dados_avulso'",
      )
    ).rows,
  ).toEqual([{ n: 65 }]);
  const reports = readFileSync('supabase/migrations/0328_consultas_cadastrais.sql', 'utf8');
  // Active plans must not acquire new items if any existing provider is paused.
  await expect(db.exec(reports)).rejects.toThrow('INTELLIGENCE_PAID_SERVICE_NOT_READY');
  await db.exec("update intelligence_supplier_policies set enabled=true where provider_id='apibrasil_phone_operator'");
  await db.exec(reports);
  await db.exec(reports);
  expect((await db.query("select jsonb_array_length(metadata->'intelligence_service_codes') n from billing_plans where plan_code='intelligence_dados_avulso'")).rows).toEqual([{n:70}]);
  expect((await db.query("select credits::int n from intelligence_service_rates where service_code='br.cpf.profile'")).rows).toEqual([{n:117}]);
  expect(await balance()).toBe(before);
  expect((await db.query('select id, payload from billing_payments order by id')).rows).toEqual(original);
});

it('bills a phone search once per match set across app, API and agent, with no charge on misses', async () => {
 const serviceCode='local.phone.companies', phone='11998761234';
 const migration=readFileSync('supabase/migrations/0340_company_phone_search.sql','utf8');
 await db.exec(migration);
 await db.exec(migration);
 expect((await db.query("select jsonb_array_length(metadata->'intelligence_service_codes') n from billing_plans where plan_code='intelligence_dados_avulso'")).rows).toEqual([{n:71}]);
 const sub=(await db.query<{id:string}>("select create_intelligence_checkout($1,$2,'intelligence_dados_avulso',4900,49,$3,'consultas-v1-2026-12-08') id",[user,org,randomUUID()])).rows[0].id;
 const pay=(await db.query<{id:string}>('select id from billing_payments where subscription_id=$1',[sub])).rows[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[pay]);
 await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_dados_avulso',now(),now()+interval '1 month','{}')",[pay]);
 await db.query("update intelligence_api_keys set revoked_at=null,max_daily_credits=2000 where id=$1",[keyId]);
 const start=await balance(), key=randomUUID(), purpose='Conferir telefone comercial';
 const request={serviceCode,input:{phone},purpose,authorizationGranted:true,maxCredits:97};
 const lookup=vi.spyOn(companySearch,'companySearchOutput').mockResolvedValue({
   result:{formats:[phone],month:'2026-12',checkedAt:new Date().toISOString(),limited:false,
     companies:['11222333000181','00000000000191'].map(cnpj=>({cnpj,phone,confirmation:'matched' as const,name:'Exemplo'}))},warnings:[],
 });
 try {
   expect((await (await execute({...request,sandbox:true})).json()).creditsCharged).toBe(0);
   expect((await execute({...request,authorizationGranted:false})).ok).toBe(false);
   expect((await execute({...request,maxCredits:96})).ok).toBe(false);
   expect(lookup).not.toHaveBeenCalled();
   const first=await (await execute(request,key)).json();
   expect(first).toMatchObject({creditsCharged:97,amountBrl:0.97});
   expect(await (await execute(request,key)).json()).toEqual(first);
   expect(await balance()).toBe(start-97);
   const panel={...request,walletOrganizationId:org,executorOrganizationId:org,channel:'panel' as const,idempotencyKey:randomUUID()};
   lookup.mockResolvedValueOnce({result:null,warnings:[]});
   expect(await executeIntelligenceQuery(panel,client as never)).toMatchObject({creditsCharged:0,result:null});
   lookup.mockRejectedValueOnce(Error('INTELLIGENCE_UNAVAILABLE'));
   expect((await execute(request)).ok).toBe(false);
   expect(await balance()).toBe(start-97);
   expect((await executeIntelligenceQuery({...panel,idempotencyKey:randomUUID()},client as never)).creditsCharged).toBe(97);
   const agentId=randomUUID(),leadId=randomUUID();
   await db.query('insert into leads(id,organization_id,phone_number) values($1,$2,$3)',[leadId,org,'55'+phone]);
   const rule={serviceCode,purpose,enabled:true,triggerMoment:'on_collect',maxCreditsPerLead:97,maxCreditsPerDay:970,validityHours:24};
   await db.query('insert into intelligence_agent_configs(organization_id,agent_id,config) values($1,$2,$3)',[org,agentId,JSON.stringify({enabled:true,rules:[rule]})]);
   const tools=await createIntelligenceAgentTools({client:client as never,organizationId:org,agentId,leadId,assertCurrent:async()=>{}});
   const run=(n:string,auth=true)=>tools!.execute('consultar_lead_0',{phone:n,authorizationGranted:auth});
   expect((await run(phone,false)).executed).toBe(false);
   expect((await run('21998761234')).executed).toBe(false);
   expect((await run(phone)).executed).toBe(true);
   expect((await run('(11) 9876-1234')).executed).toBe(true);
   expect(await balance()).toBe(start-291);
   expect((await db.query("select metadata->'intelligence_verifications'->'local.phone.companies'->'businesses'->'companies'->0->>'name' as company from leads where id=$1",[leadId])).rows).toEqual([{company:'Exemplo'}]);
   expect(fetcher).not.toHaveBeenCalled();
 } finally {lookup.mockRestore();}
});
