import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {PGlite} from '@electric-sql/pglite';
import {commercialDb} from './helpers/commercial-db';
let db:PGlite;const admin=randomUUID(),customer=randomUUID(),org=randomUUID(),other=randomUUID();
beforeAll(async()=>{db=await commercialDb();await db.exec(`alter table profiles add column signup_completed_at timestamptz,add column cpf_hash text,add column is_platform_admin boolean default false;alter table organizations add column slug text unique,add column metadata jsonb default '{}';alter table organization_members add column role text;
create table if not exists maintenance_audit_logs(id uuid primary key default gen_random_uuid(),actor_id uuid,event_type text,target_table text,target_id uuid,metadata jsonb);`);
for(const name of ['0257_intelligence_product_and_wallet','0261_intelligence_admin_grants'])await db.exec(readFileSync('supabase/migrations/'+name+'.sql','utf8'));
await db.exec('alter table billing_notification_events add column dedupe_key text unique');
await db.exec(readFileSync('supabase/migrations/0121_account_billing_notice_outbox.sql','utf8').split('create function public.queue_topup_attention')[0]);
await db.exec(readFileSync('supabase/migrations/0262_intelligence_credit_notices.sql','utf8'));
for(const id of [admin,customer]){await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);await db.query('insert into profiles(id,is_platform_admin) values($1,$2)',[id,id===admin]);}
for(const id of [org,other])await db.query("insert into organizations(id,name,status,plan_code) values($1,'Test','active','services')",[id]);
},60000);afterAll(async()=>{await db?.close();});
const grant=(id=randomUUID(),amount=100,target=org,actor=admin)=>db.query<{r:{ledgerId:string;replayed:boolean}}>("select admin_grant_intelligence_credits($1,$2,$3,$4,'Créditos de demonstração') r",[target,actor,amount,id]);
it('grants once, enables only consultations, audits and preserves AI/plan/subscriptions',async()=>{
 const key=randomUUID();const first=(await grant(key)).rows[0].r;const replay=(await grant(key)).rows[0].r;expect(replay.ledgerId).toBe(first.ledgerId);expect(replay.replayed).toBe(true);
 expect(Number((await db.query<{n:string}>('select balance_credits n from intelligence_wallets where organization_id=$1',[org])).rows[0].n)).toBe(100);
 expect((await db.query('select status from intelligence_entitlements where organization_id=$1',[org])).rows[0]).toEqual({status:'active'});
 expect((await db.query('select * from maintenance_audit_logs')).rows).toHaveLength(1);
 expect((await db.query('select event_type,dedupe_key,metadata from account_billing_notice_outbox')).rows).toEqual([{event_type:'consultation_credits_granted',dedupe_key:'intelligence:grant:'+first.ledgerId,metadata:{consultation_ledger_id:first.ledgerId}}]);
 expect((await db.query('select * from test_credit_grants')).rows).toHaveLength(0);
 expect((await db.query('select * from organization_subscriptions')).rows).toHaveLength(0);
 expect((await db.query('select plan_code from organizations where id=$1',[org])).rows[0]).toEqual({plan_code:'services'});
 await expect(grant(key,101)).rejects.toThrow('INTELLIGENCE_IDEMPOTENCY_CONFLICT');
 await expect(grant(key,100,other)).rejects.toThrow('INTELLIGENCE_IDEMPOTENCY_CONFLICT');
});
it('rejects non-admin and invalid amount and browser RPC access',async()=>{
 await expect(grant(randomUUID(),100,org,customer)).rejects.toThrow('INTELLIGENCE_ADMIN_REQUIRED');
 await expect(grant(randomUUID(),0)).rejects.toThrow('INTELLIGENCE_INVALID_GRANT');
 expect((await db.query<{allowed:boolean}>("select has_function_privilege('authenticated','admin_grant_intelligence_credits(uuid,uuid,numeric,uuid,text)','EXECUTE') allowed")).rows[0].allowed).toBe(false);
});
it('does not override suspension or paid tier',async()=>{
 await db.query("update intelligence_entitlements set status='suspended',plan_tier='profissional',discount_percent=5 where organization_id=$1",[org]);await grant();
 expect((await db.query('select status,plan_tier,discount_percent::int from intelligence_entitlements where organization_id=$1',[org])).rows[0]).toEqual({status:'suspended',plan_tier:'profissional',discount_percent:5});
});
it('rolls back credit and entitlement if audit fails',async()=>{
 await db.exec("create function fail_grant_audit() returns trigger language plpgsql as $$begin raise exception 'audit unavailable';end$$; create trigger fail_audit before insert on maintenance_audit_logs for each row execute function fail_grant_audit();");
 await expect(grant(randomUUID(),20,other)).rejects.toThrow('audit unavailable');
 expect((await db.query('select * from intelligence_wallets where organization_id=$1',[other])).rows).toHaveLength(0);
 expect((await db.query('select * from intelligence_entitlements where organization_id=$1',[other])).rows).toHaveLength(0);
 expect((await db.query('select * from account_billing_notice_outbox where organization_id=$1',[other])).rows).toHaveLength(0);
});
it('rolls back the credit when the notification cannot be recorded',async()=>{
 await db.exec("drop trigger fail_audit on maintenance_audit_logs; create function fail_consultation_notice() returns trigger language plpgsql as $$begin raise exception 'notice unavailable';end$$; create trigger fail_notice before insert on account_billing_notice_outbox for each row execute function fail_consultation_notice();");
 await expect(grant(randomUUID(),20,other)).rejects.toThrow('notice unavailable');
 expect((await db.query('select * from intelligence_wallets where organization_id=$1',[other])).rows).toHaveLength(0);
 expect((await db.query('select * from intelligence_ledger where wallet_organization_id=$1',[other])).rows).toHaveLength(0);
 expect((await db.query('select * from account_billing_notice_outbox where organization_id=$1',[other])).rows).toHaveLength(0);
});
