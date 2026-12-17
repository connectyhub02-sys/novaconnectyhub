-- Run after 0307 in a disposable transaction. The function bodies use temporary copies.
begin;
do $setup$
declare t text; f text; body text;
begin
 foreach t in array array['max_operation_receipts','max_internal_identity','profiles','organizations','agent_registry','credit_wallets','organization_subscriptions','maintenance_audit_logs','credit_transactions','platform_product_compliance_rules'] loop
   execute format('create temp table %I as select * from public.%I with no data',t,t);
 end loop;
 alter table pg_temp.max_operation_receipts alter column id set default gen_random_uuid(),alter column created_at set default now();
 alter table pg_temp.credit_transactions alter column id set default gen_random_uuid();
 foreach f in array array['grant_credit_wallet','max_internal_operation_v2','max_internal_operation','max_internal_control'] loop
   select pg_get_functiondef(oid) into strict body from pg_proc where proname=f and pronamespace='public'::regnamespace;
   body:=replace(body,'public.ensure_credit_wallet(p_organization_id)','1');
   body:=replace(body,'public.','pg_temp.');
   execute body;
 end loop;
end $setup$;
do $check$
declare
 d uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
 t bigint:=floor(extract(epoch from clock_timestamp())*1000);
 x jsonb; y jsonb; z jsonb; op text;
begin
 insert into pg_temp.profiles (id,full_name,is_platform_admin) values (u,'Administrador teste',true);
 insert into pg_temp.max_internal_identity(id,actor_id,operations_enabled,last_stamp,expires_at) values (d,u,true,t,now()+interval '1 day');
 insert into pg_temp.organizations(id,name,owner_id,plan_code,status) values(o,'Loja de teste',gen_random_uuid(),'pro','active');
 insert into pg_temp.agent_registry(id,organization_id,scope,name,status,agent_code,metadata,prompt)
  values(a,o,'organization','Atendente teste','needs_review','cliente-whatsapp-teste','{"whatsapp_behavior_config":{"agentEnabled":true,"foo":42}}','keep');
 insert into pg_temp.credit_wallets(id,organization_id,status,balance_credits,lifetime_purchased_credits,reserved_credits) values(gen_random_uuid(),o,'active',100,0,30);
 insert into pg_temp.organization_subscriptions(id,organization_id,subscription_kind,status) values(gen_random_uuid(),o,'plan','active');
 x:=pg_temp.max_internal_control(d,t,jsonb_build_object('action','customer_state','organizationId',o));
 assert x->'agents'->0->>'enabled'='true';
 x:=jsonb_build_object('action','agent_power','agentId',a,'enabled',false,'reason','simulação');
 assert pg_temp.max_internal_control(d,t,x)?'error';
 assert pg_temp.max_internal_control(d,t,x||jsonb_build_object('organizationId',gen_random_uuid()))?'error';
 y:=pg_temp.max_internal_control(d,t,x||jsonb_build_object('organizationId',o));
 assert y->>'preview'='true';
 update pg_temp.agent_registry set updated_at=clock_timestamp() where id=a;
 assert pg_temp.max_internal_control(d,t,jsonb_build_object('action','confirm_control','receiptId',y->>'id'))?'error';
 foreach op in array array['agent_power','block_access','unblock_access'] loop
   x:=pg_temp.max_internal_control(d,t,jsonb_build_object('action',op,'organizationId',o,'agentId',a,'enabled',false,'reason','simulação'));
   assert x->>'preview'='true',x::text;
   y:=jsonb_build_object('action','confirm_control','receiptId',x->>'id');
   assert pg_temp.max_internal_operation(d,t,y||'{"action":"confirm"}')?'error';
   z:=pg_temp.max_internal_control(d,t,y);
   assert z->>'applied'='true',z::text;
   assert pg_temp.max_internal_control(d,t,y)=z;
   if op='block_access' then
     assert (select status='blocked' from pg_temp.credit_wallets);
     assert (select status='paused' from pg_temp.organization_subscriptions);
     assert (select status='suspended' from pg_temp.organizations);
   end if;
   raise notice '% OK',op;
 end loop;
 assert (select metadata='{"whatsapp_behavior_config":{"agentEnabled":false,"foo":42}}'::jsonb and prompt='keep' from pg_temp.agent_registry);
 assert (select status='active' from pg_temp.organization_subscriptions);
 assert (select count(*)=3 from pg_temp.maintenance_audit_logs);
 x:=pg_temp.max_internal_operation(d,t,jsonb_build_object('action','grant','organizationId',o,'amount',1000,'reason','simulação'));
 assert x->>'preview'='true',x::text;
 assert (select balance_credits=100 from pg_temp.credit_wallets);
 y:=jsonb_build_object('action','confirm','receiptId',x->>'id');
 z:=pg_temp.max_internal_operation(d,t,y);
 assert z->>'applied'='true',z::text;
 assert pg_temp.max_internal_operation(d,t,y)=z;
 assert (select balance_credits=1100 and reserved_credits=30 from pg_temp.credit_wallets);
 assert (select count(*)=1 from pg_temp.credit_transactions);
 raise notice 'grant, repeat, stale, isolation OK';
end $check$;
rollback;
