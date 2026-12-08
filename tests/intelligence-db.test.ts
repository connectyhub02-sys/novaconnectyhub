import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {PGlite} from '@electric-sql/pglite';
import {commercialDb} from './helpers/commercial-db';
let db:PGlite;const user=randomUUID(),other=randomUUID();let org:string;
beforeAll(async()=>{db=await commercialDb();await db.exec(`alter table profiles add column signup_completed_at timestamptz,add column cpf_hash text;alter table organizations add column slug text unique,add column metadata jsonb default '{}';alter table organization_members add column role text;alter table leads add column if not exists metadata jsonb default '{}';`);
 for(const file of ['0257_intelligence_product_and_wallet','0258_intelligence_execution'])await db.exec(readFileSync('supabase/migrations/'+file+'.sql','utf8'));
 await db.exec('alter table billing_notification_events add column dedupe_key text unique');
 await db.exec(readFileSync('supabase/migrations/0121_account_billing_notice_outbox.sql','utf8').split('create function public.queue_topup_attention')[0]);
 await db.exec(readFileSync('supabase/migrations/0262_intelligence_credit_notices.sql','utf8'));
 for(const id of [user,other]){await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);await db.query("insert into profiles(id,full_name,phone_verified_at,signup_completed_at,cpf_hash) values($1,'Test',now(),now(),'synthetic')",[id]);}
 org=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[user])).rows[0].r.id;
},60000);afterAll(async()=>{await db?.close();});
async function checkout(who=user,key=randomUUID()){return db.query<{id:string}>('select create_intelligence_checkout($1,$2,$3,2900,29,$4,$5) id',[who,org,'intelligence_avulso',key,'consultas-v1-2026-12-08']);}
it('creates independent service account and refuses draft prices/foreign buyers',async()=>{
 expect((await db.query('select plan_code from organizations where id=$1',[org])).rows[0]).toEqual({plan_code:'services'});
 await expect(checkout()).rejects.toThrow('INTELLIGENCE_PLAN_NOT_FOUND');await expect(checkout(other)).rejects.toThrow('INTELLIGENCE_BUYER_MISMATCH');
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
});
it('credits confirmed payment once, preserving SaaS and the AI balance',async()=>{
 await db.exec("update billing_plans set status='active' where plan_code='intelligence_avulso'");const key=randomUUID();const sub=(await checkout(user,key)).rows[0].id;expect((await checkout(user,key)).rows[0].id).toBe(sub);
 expect((await db.query('select * from intelligence_wallets where organization_id=$1',[org])).rows).toHaveLength(0);
 const payment=(await db.query<{id:string}>('select id from billing_payments where subscription_id=$1',[sub])).rows[0].id;
 await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[payment]);
 expect((await db.query('select * from account_billing_notice_outbox')).rows).toHaveLength(0);
 for(let i=0;i<2;i++)await db.query("select fulfill_confirmed_billing_payment($1,'intelligence_avulso',now(),now()+interval '1 month','{}')",[payment]);
 expect(Number((await db.query<{balance_credits:string}>('select balance_credits from intelligence_wallets where organization_id=$1',[org])).rows[0].balance_credits)).toBe(2900);
 const notices=(await db.query('select payment_id,event_type,dedupe_key,metadata from account_billing_notice_outbox')).rows;
 expect(notices).toHaveLength(1);
 expect(notices[0]).toMatchObject({payment_id:payment,event_type:'payment_approved',dedupe_key:`billing:payment:${payment}:payment_approved`});
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
 expect((await db.query('select plan_code from organizations where id=$1',[org])).rows[0]).toEqual({plan_code:'services'});
});
it('claims request once, rejects payload changes and settles a retrievable result atomically',async()=>{
 const key=randomUUID();const args=[org,key,'fingerprint','local.cpf.validate','panel'];
 const first=(await db.query<{r:{id:string;fresh:boolean}}>('select claim_intelligence_request($1,$2,$3,$4,$5) r',args)).rows[0].r;
 const again=(await db.query<{r:{id:string;fresh:boolean}}>('select claim_intelligence_request($1,$2,$3,$4,$5) r',args)).rows[0].r;expect(first.fresh).toBe(true);expect(again.fresh).toBe(false);expect(again.id).toBe(first.id);
 await expect(db.query("select claim_intelligence_request($1,$2,'different','local.cpf.validate','panel')",[org,key])).rejects.toThrow('INTELLIGENCE_IDEMPOTENCY_CONFLICT');
 await db.query("select reserve_intelligence_credits($1,$1,$2,'local.cpf.validate','panel','v1',2,$3,'{}')",[org,first.id,key]);
 await db.query("select complete_intelligence_request($1,2,'encrypted-result')",[first.id]);
 expect((await db.query('select status,response_cipher from intelligence_requests where id=$1',[first.id])).rows[0]).toEqual({status:'completed',response_cipher:'encrypted-result'});
 const w=(await db.query<{balance_credits:string;reserved_credits:string}>('select * from intelligence_wallets where organization_id=$1',[org])).rows[0];expect(Number(w.balance_credits)).toBe(2898);expect(Number(w.reserved_credits)).toBe(0);
});
it('enforces budget under wallet lock and rolls back failed reservations',async()=>{
 const key=randomUUID();const metadata={dailyLimit:1,budgetScope:'key:test'};
 await expect(db.query("select reserve_intelligence_credits($1,$1,$2,'local.cpf.validate','api','v1',2,$3,$4)",[org,randomUUID(),key,JSON.stringify(metadata)])).rejects.toThrow('INTELLIGENCE_DAILY_LIMIT');
 expect(Number((await db.query<{reserved_credits:string}>('select reserved_credits from intelligence_wallets where organization_id=$1',[org])).rows[0].reserved_credits)).toBe(0);
});
it('does not allow browser roles to spend, create entitlements or read private results',async()=>{
 expect((await db.query<{allowed:boolean}>("select has_function_privilege('authenticated','complete_intelligence_request(uuid,numeric,text)','execute') allowed")).rows[0].allowed).toBe(false);
 expect((await db.query<{allowed:boolean}>("select has_table_privilege('authenticated','intelligence_requests','select') allowed")).rows[0].allowed).toBe(false);
});

it('holds uncertain funds until reconciliation and never settles twice',async()=>{
 const key=randomUUID();const id=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'u','local.cpf.validate','panel') r",[org,key])).rows[0].r.id;
 await db.query("select reserve_intelligence_credits($1,$1,$2,'local.cpf.validate','panel','v1',2,$3,'{}')",[org,id,key]);
 await db.query("select release_intelligence_reservation($1,'uncertain','{}')",[id]);
 await db.query("update intelligence_requests set status='uncertain',created_at=now()-interval '6 minutes' where id=$1",[id]);
 expect(Number((await db.query<{n:string}>('select reserved_credits n from intelligence_wallets where organization_id=$1',[org])).rows[0].n)).toBe(2);
 await db.query("select reconcile_intelligence_request($1,null,0,'Provider confirmed non-execution')",[id]);
 expect(Number((await db.query<{n:string}>('select reserved_credits n from intelligence_wallets where organization_id=$1',[org])).rows[0].n)).toBe(0);
 await expect(db.query("select complete_intelligence_request($1,2,'response')",[id])).rejects.toThrow('INTELLIGENCE_REQUEST_PENDING');
});
it('refunds a purchase once without touching the AI wallet and suspends uncovered consultation debt',async()=>{
 const payment=(await db.query<{id:string}>('select id from billing_payments where organization_id=$1 limit 1',[org])).rows[0].id;
 const first=(await db.query<{r:{reversedCredits:number;uncoveredCredits:number}}> ('select reverse_intelligence_payment($1) r',[payment])).rows[0].r;
 const replay=(await db.query<{r:unknown}> ('select reverse_intelligence_payment($1) r',[payment])).rows[0].r;
 expect(replay).toMatchObject(first);expect(Number(first.reversedCredits)).toBe(2898);expect(Number(first.uncoveredCredits)).toBe(2);
 expect((await db.query('select status from intelligence_entitlements where organization_id=$1',[org])).rows[0]).toEqual({status:'suspended'});
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
});

it('isolates equal idempotency keys across organizations',async()=>{
 const second=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[other])).rows[0].r.id;const key=randomUUID();
 const a=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'one','local.cpf.validate','api') r",[org,key])).rows[0].r;
 const b=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'two','local.cpf.validate','api') r",[second,key])).rows[0].r;expect(a.id).not.toBe(b.id);
});
it('does not dispatch against a disabled supplier or beyond its cost ceiling',async()=>{
 const id=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'s','web.search','api') r",[org,randomUUID()])).rows[0].r.id;
 await expect(db.query("select reserve_intelligence_supplier($1,'serpapi')",[id])).rejects.toThrow();
 await db.exec("update intelligence_supplier_policies set enabled=true,contract_approved=true,cost_per_request_brl=1,max_daily_brl=0.5,max_monthly_brl=10 where provider_id='serpapi'");
 await expect(db.query("select reserve_intelligence_supplier($1,'serpapi')",[id])).rejects.toThrow('INTELLIGENCE_SUPPLIER_BUDGET');
 expect((await db.query('select * from intelligence_supplier_usage where request_id=$1',[id])).rows).toHaveLength(0);
});
it('keeps an uncertain agent operation stable, but permits a new inbound attempt after known non-execution',async()=>{
 const agent=randomUUID(),lead=randomUUID();const args=[org,agent,lead,'local.cpf.validate','hash',24];
 const first=(await db.query<{k:string}>('select intelligence_agent_check_key($1,$2,$3,$4,$5,$6) k',args)).rows[0].k;
 const r=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'h','local.cpf.validate','agent') r",[org,'agent:'+first])).rows[0].r;
 await db.query("update intelligence_requests set status='uncertain' where id=$1",[r.id]);
 expect((await db.query<{k:string}>('select intelligence_agent_check_key($1,$2,$3,$4,$5,$6) k',args)).rows[0].k).toBe(first);
 await db.query("update intelligence_requests set status='failed' where id=$1",[r.id]);
 expect((await db.query<{k:string}>('select intelligence_agent_check_key($1,$2,$3,$4,$5,$6) k',args)).rows[0].k).not.toBe(first);
});

it('settles a supplier result verified manually without dispatching again',async()=>{
 const second=(await db.query<{r:{id:string}}>('select ensure_intelligence_workspace($1) r',[other])).rows[0].r.id;
 await db.query("select grant_intelligence_credits($1,10,'grant',$2,'{}')",[second,randomUUID()]);
 const id=(await db.query<{r:{id:string}}>("select claim_intelligence_request($1,$2,'manual','local.cpf.validate','panel') r",[second,randomUUID()])).rows[0].r.id;
 await db.query("select reserve_intelligence_credits($1,$1,$2,'local.cpf.validate','panel','v1',2,'key','{}')",[second,id]);
 await db.query("select release_intelligence_reservation($1,'uncertain','{}')",[id]);
 await db.query("update intelligence_requests set status='uncertain',created_at=now()-interval '6 minutes' where id=$1",[id]);
 await db.query("select reconcile_intelligence_request($1,'verified-cipher',2,'Supplier receipt verified by operator')",[id]);
 expect((await db.query('select status,response_cipher from intelligence_requests where id=$1',[id])).rows[0]).toEqual({status:'completed',response_cipher:'verified-cipher'});
 const wallet=(await db.query<{balance_credits:string;reserved_credits:string}>('select * from intelligence_wallets where organization_id=$1',[second])).rows[0];expect(Number(wallet.balance_credits)).toBe(8);expect(Number(wallet.reserved_credits)).toBe(0);
});

it('enables only the two free sources while keeping paid sources and offers disabled',async()=>{
 await db.exec(readFileSync('supabase/migrations/0259_intelligence_free_sources.sql','utf8'));
 const policies=(await db.query<{provider_id:string;enabled:boolean;billing_model:string;auto_replenish:boolean}>('select provider_id,enabled,billing_model,auto_replenish from intelligence_supplier_policies order by provider_id')).rows;
 expect(policies.filter(p=>p.enabled).map(p=>p.provider_id)).toEqual(['brasilapi','viacep']);
 expect(policies.every(p=>!p.auto_replenish)).toBe(true);
 expect((await db.query("select plan_code from billing_plans where plan_code like 'intelligence_%' and status<>'draft'")).rows).toHaveLength(0);
});
