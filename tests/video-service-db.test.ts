import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {PGlite} from '@electric-sql/pglite';
import {commercialDb} from './helpers/commercial-db';
let db:PGlite;const user=randomUUID(),other=randomUUID(),admin=randomUUID();let org:string;
beforeAll(async()=>{
 db=await commercialDb();await db.exec(`
 alter table profiles add column is_platform_admin boolean default false,add column signup_completed_at timestamptz,add column cpf_hash text;
 alter table organizations add column slug text unique,add column metadata jsonb default '{}';
 alter table organization_members add column role text;
 alter table platform_products add column product_code text unique,add column slug text,add column agent_tag text,add column price text,add column fulfillment jsonb,add column metadata jsonb;
 alter table storage.buckets add column file_size_limit bigint;
 `);await db.exec(readFileSync('supabase/migrations/0243_video_service_orders.sql','utf8'));await db.exec(readFileSync('supabase/migrations/0244_video_cancel_issued_payment_guard.sql','utf8'));await db.exec(readFileSync('supabase/migrations/0245_video_commercial_and_publishing_service.sql','utf8'));await db.exec(readFileSync('supabase/migrations/0247_publishing_primary_membership.sql','utf8'));
 for(const id of [user,other,admin]){await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);await db.query("insert into profiles(id,full_name,phone_verified_at,signup_completed_at,cpf_hash,is_platform_admin) values($1,'Test',now(),now(),'test',$2)",[id,id===admin]);}
 org=(await db.query<{r:{id:string}}>('select ensure_video_service_workspace($1) r',[user])).rows[0].r.id;
},60000);afterAll(async()=>{await db?.close();});
async function checkout(mode='one_time',edit=1,clone=0){return (await db.query<{id:string}>('select create_video_service_checkout($1,$2,$3,$4,$5,$6,$7) id',[user,org,edit,clone,mode,randomUUID(),'Escopo de produção aprovado para este teste somente.'])).rows[0].id;}
async function pay(sub:string){const row=(await db.query<{id:string;payload:{target_plan_code:string}}> ('select id,payload from billing_payments where subscription_id=$1 order by created_at desc limit 1',[sub])).rows[0];await db.query("update billing_payments set status='approved',paid_at=now() where id=$1",[row.id]);await db.query("select fulfill_confirmed_billing_payment($1,$2,now(),now()+interval '1 month','{}')",[row.id,row.payload.target_plan_code]);return row.id;}
it('creates a service-only workspace without trial, agent rights or credits',async()=>{expect((await db.query('select plan_code,status from organizations where id=$1',[org])).rows[0]).toEqual({plan_code:'services',status:'active'});expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);expect((await db.query<{r:{id:string}}>('select ensure_video_service_workspace($1) r',[user])).rows[0].r.id).toBe(org);});
it('keeps unapproved offers unavailable and forbids purchasing in another owner account',async()=>{await expect(checkout()).rejects.toThrow('VIDEO_OFFER_UNAVAILABLE');await db.exec("update video_service_settings set enabled=true,terms='Escopo de produção aprovado para este teste somente.'");await expect(db.query('select create_video_service_checkout($1,$2,1,0,\'one_time\',$3)',[other,org,randomUUID()])).rejects.toThrow('VIDEO_BUYER_MISMATCH');});
it('creates no balance before payment, fulfills once, permits a second independent one-time order',async()=>{const sub=await checkout();expect((await db.query('select * from video_service_purchases where subscription_id=$1',[sub])).rows).toHaveLength(0);const payment=await pay(sub);await db.query("select fulfill_confirmed_billing_payment($1,'video_one_time',now(),now()+interval '1 month','{}')",[payment]);expect((await db.query('select * from video_service_purchases where subscription_id=$1',[sub])).rows).toHaveLength(1);expect(await checkout()).not.toBe(sub);expect((await db.query('select plan_code from organizations where id=$1',[org])).rows[0]).toEqual({plan_code:'services'});});
it('one production accepts multiple materials but two draft submissions cannot overspend',async()=>{const sub=await checkout();await pay(sub);const purchase=(await db.query<{id:string}>('select id from video_service_purchases where subscription_id=$1',[sub])).rows[0].id;
 const jobs:string[]=[];for(let i=0;i<2;i++){const j=(await db.query<{id:string}>("select create_video_job($1,$2,'edit') id",[user,purchase])).rows[0].id;if(i===1){expect(j).toBe(jobs[0]);const extra=(await db.query<{id:string}>("insert into video_service_jobs(purchase_id,buyer_id,organization_id,kind) values($1,$2,$3,'edit') returning id",[purchase,user,org])).rows[0].id;jobs.push(extra);}else jobs.push(j);const job=jobs[i];await db.query("update video_service_jobs set title='Apartamento',subject='Descrição autorizada do imóvel e informações.' where id=$1",[job]);for(let f=0;f<2;f++){const id=randomUUID();await db.query("select reserve_video_asset($1,$2,$3,$4,'bruto.mp4','source',1024,'video/mp4')",[user,job,id,`${user}/${job}/${id}/bruto.mp4`]);await db.query("update video_service_assets set state='ready' where id=$1",[id]);}}
 await db.query('select submit_video_job($1,$2)',[user,jobs[0]]);await db.query('select submit_video_job($1,$2)',[user,jobs[0]]);await expect(db.query('select submit_video_job($1,$2)',[user,jobs[1]])).rejects.toThrow('VIDEO_BALANCE_EXHAUSTED');await expect(db.query('select submit_video_job($1,$2)',[other,jobs[0]])).rejects.toThrow('VIDEO_JOB_NOT_FOUND');
 await expect(db.query("select transition_video_job($1,$2,'delivered','')",[user,jobs[0]])).rejects.toThrow();await expect(db.query("select transition_video_job($1,$2,'delivered','')",[admin,jobs[0]])).rejects.toThrow('VIDEO_DELIVERY_REQUIRED');
});
it('keeps private storage and RPC access restricted to server',async()=>{expect((await db.query('select public from storage.buckets where id=\'video-service\'')).rows[0]).toEqual({public:false});expect((await db.query<{allowed:boolean}>("select has_function_privilege('authenticated','submit_video_job(uuid,uuid)','execute') allowed")).rows[0].allowed).toBe(false);});
it('prices mixed renewals from paid video cycles without changing SaaS or granting unpaid units',async()=>{
 const sub=await checkout('recurring',4,4);await pay(sub);
 expect((await db.query<{amount_brl:string}>('select amount_brl from billing_payments where subscription_id=$1',[sub])).rows[0].amount_brl).toBe('3230.00');
 const renewal=async()=> (await db.query<{r:{payment_id:string}}>("select prepare_contract_renewal(id,current_period_end,current_period_end,current_period_end+interval '1 month','asaas','{}') r from organization_subscriptions where id=$1",[sub])).rows[0].r.payment_id;
 const second=await renewal();expect((await db.query<{amount_brl:string}>('select amount_brl from billing_payments where id=$1',[second])).rows[0].amount_brl).toBe('3060.00');
 expect((await db.query('select * from video_service_purchases where subscription_id=$1',[sub])).rows).toHaveLength(1);
 await pay(sub);const third=await renewal();expect((await db.query<{amount_brl:string}>('select amount_brl from billing_payments where id=$1',[third])).rows[0].amount_brl).toBe('2890.00');
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
});

it('cancels future recurring charges while preserving paid video balances and guarding other owners',async()=>{
 const sub=await checkout('recurring',1,0);await pay(sub);
 await expect(db.query('select cancel_video_renewals($1,$2)',[other,sub])).rejects.toThrow('VIDEO_BUYER_MISMATCH');
 await db.query('select cancel_video_renewals($1,$2)',[user,sub]);
 expect((await db.query('select status,next_billing_at from organization_subscriptions where id=$1',[sub])).rows[0]).toEqual({status:'canceled',next_billing_at:null});
 const purchase=(await db.query<{id:string}>('select id from video_service_purchase_balances where subscription_id=$1',[sub])).rows[0].id;
 expect((await db.query("select create_video_job($1,$2,'edit') id",[user,purchase])).rows).toHaveLength(1);
});

it('does not report renewal cancellation while an issued provider charge is still payable',async()=>{
 const sub=await checkout('recurring',1,0);await pay(sub);
 await db.query("select prepare_contract_renewal(id,current_period_end,current_period_end,current_period_end+interval '1 month','asaas','{}') from organization_subscriptions where id=$1",[sub]);
 await db.query("update billing_payments set provider_payment_id='pay_test_existing' where subscription_id=$1 and status='pending'",[sub]);
 await expect(db.query('select cancel_video_renewals($1,$2)',[user,sub])).rejects.toThrow('VIDEO_PAYMENT_IN_PROGRESS');
 expect((await db.query('select status from organization_subscriptions where id=$1',[sub])).rows[0]).toEqual({status:'active'});
});

it('prices mixed one-time bundles with volume discount and no progressive stacking',async()=>{
 for(const [edit,clone,expected] of [[4,0,'950.00'],[8,0,'1840.00'],[0,4,'2280.00'],[0,8,'4416.00'],[4,4,'3128.00']]){
  const sub=await checkout('one_time',Number(edit),Number(clone));expect((await db.query<{amount_brl:string}>('select amount_brl from billing_payments where subscription_id=$1',[sub])).rows[0].amount_brl).toBe(expected);
 }
});
it('publishing grants only its exact company after fulfillment and preserves paid access on cancellation',async()=>{
 await db.exec("update video_service_settings set publishing_enabled=true,publishing_terms='Publicação mensal aprovada para este teste.'");
 const args=[user,org,randomUUID(),'Publicação mensal aprovada para este teste.'];
 const sub=(await db.query<{id:string}>('select create_publishing_service_checkout($1,$2,$3,$4) id',args)).rows[0].id;
 expect((await db.query<{id:string}>('select create_publishing_service_checkout($1,$2,$3,$4) id',args)).rows[0].id).toBe(sub);
 expect((await db.query<{ok:boolean}>('select has_social_publishing_service($1) ok',[org])).rows[0].ok).toBe(false);
 const payment=await pay(sub);
 expect((await db.query<{ok:boolean}>('select has_social_publishing_service($1) ok',[org])).rows[0].ok).toBe(true);
 expect((await db.query<{ok:boolean}>('select has_social_publishing_service($1) ok',[randomUUID()])).rows[0].ok).toBe(false);
 expect((await db.query('select plan_code from organizations where id=$1',[org])).rows[0]).toEqual({plan_code:'services'});
 expect((await db.query('select * from video_service_purchases where payment_id=$1',[payment])).rows).toHaveLength(0);
 await db.exec(readFileSync('supabase/migrations/0315_retire_video_offers.sql','utf8'));
 await expect(checkout()).rejects.toThrow(/VIDEO_OFFER_UNAVAILABLE/);
 await expect(db.query('select create_publishing_service_checkout($1,$2,$3,$4)',[user,org,randomUUID(),args[3]])).rejects.toThrow(/VIDEO_OFFER_UNAVAILABLE/);
 expect((await db.query<{ok:boolean}>('select has_social_publishing_service($1) ok',[org])).rows[0].ok).toBe(true);
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
 await db.query('select cancel_video_renewals($1,$2)',[user,sub]);
 expect((await db.query<{ok:boolean}>('select has_social_publishing_service($1) ok',[org])).rows[0].ok).toBe(true);
 await db.query("update billing_payments set status='refunded' where id=$1",[payment]);
 expect((await db.query<{ok:boolean}>('select has_social_publishing_service($1) ok',[org])).rows[0].ok).toBe(false);
});
