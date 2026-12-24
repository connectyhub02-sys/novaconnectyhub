-- Administrative customer controls: act on any account state without posing as customer usage.

-- Removal is an adjustment. It does not depend on plan status and is not reported as consumption.
create or replace function public.admin_remove_credits(p_org uuid,p_actor uuid,p_amount numeric,p_request uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.organizations; w public.credit_wallets; prior public.credit_transactions; payer uuid; amount numeric; available numeric; remaining numeric; tx uuid; ref text; result jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_actor and is_platform_admin) then raise exception 'ADMIN_REQUIRED'; end if;
  -- A null amount means everything that is not reserved.
  if p_request is null or length(trim(coalesce(p_reason,'')))<3
    or (p_amount is not null and (p_amount::text in ('NaN','Infinity','-Infinity') or p_amount<=0 or p_amount<>round(p_amount,6))) then raise exception 'INVALID_REMOVAL'; end if;
  select * into o from public.organizations where id=p_org;
  if not found then raise exception 'ORGANIZATION_NOT_FOUND'; end if;
  payer:=coalesce(o.billing_organization_id,o.id);
  select * into w from public.credit_wallets where organization_id=payer for update;
  if not found then raise exception 'NO_CREDITS'; end if;
  ref:='admin-removal:'||p_request;
  select * into prior from public.credit_transactions where wallet_id=w.id and external_reference=ref limit 1;
  if found then
    return jsonb_build_object('transactionId',prior.id,'amountCredits',-prior.amount_credits,'balanceAfterCredits',prior.balance_after_credits,'replayed',true);
  end if;
  available:=greatest(w.balance_credits-w.reserved_credits,0);
  amount:=coalesce(p_amount,available);
  if available<=0 then raise exception 'NO_CREDITS'; end if;
  if amount>available then raise exception 'INSUFFICIENT_CREDITS'; end if;
  remaining:=w.balance_credits-amount;
  -- A manual removal must never cause a charge to the customer's card.
  if exists(select 1 from public.credit_topup_policies where organization_id=payer and enabled and available-amount<=threshold_credits) then raise exception 'AUTOMATIC_TOPUP_ACTIVE'; end if;
  update public.credit_wallets set balance_credits=remaining,updated_at=now() where id=w.id;
  insert into public.credit_transactions(organization_id,wallet_id,transaction_type,amount_credits,balance_after_credits,external_reference,description,metadata)
    values(payer,w.id,'adjustment',-amount,remaining,ref,trim(p_reason),
      jsonb_build_object('source','admin_customer_control','actor_id',p_actor,'reason',trim(p_reason),'manual_credit_removal',true,'requested_organization_id',p_org))
    returning id into tx;
  result:=jsonb_build_object('transactionId',tx,'amountCredits',amount,'balanceAfterCredits',remaining,'reservedCredits',w.reserved_credits,'walletOrganizationId',payer,'replayed',false);
  insert into public.maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata)
    values(p_actor,'billing.customer_control.remove_credits','organizations',p_org,result||jsonb_build_object('organizationId',p_org,'organizationName',o.name,'previousPlanCode',o.plan_code,'previousStatus',o.status,'reason',trim(p_reason),'requestId',p_request));
  return result;
end $$;
revoke all on function public.admin_remove_credits(uuid,uuid,numeric,uuid,text) from public,anon,authenticated;
grant execute on function public.admin_remove_credits(uuid,uuid,numeric,uuid,text) to service_role;

-- Block and unblock are all or nothing. Product purchases keep their own status.
create or replace function public.admin_set_customer_access(p_org uuid,p_actor uuid,p_block boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.organizations; next_status text; access jsonb; result jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_actor and is_platform_admin) then raise exception 'ADMIN_REQUIRED'; end if;
  if p_block is null then raise exception 'INVALID_ACCESS_CHANGE'; end if;
  select * into o from public.organizations where id=p_org for update;
  if not found then raise exception 'ORGANIZATION_NOT_FOUND'; end if;
  if o.status='archived' then raise exception 'ACCOUNT_ARCHIVED'; end if;
  if o.plan_code='internal' then raise exception 'INTERNAL_ACCOUNT'; end if;
  if p_block then
    if o.status in ('suspended','blocked') then raise exception 'ALREADY_BLOCKED'; end if;
    next_status:='suspended';
    update public.organization_subscriptions set metadata=coalesce(metadata,'{}')||jsonb_build_object('admin_block_previous_status',status),status='paused',updated_at=now()
      where organization_id=p_org and subscription_kind='plan' and status in ('pending','active','past_due','incomplete');
    update public.credit_wallets set status='blocked',updated_at=now() where organization_id=p_org;
  else
    if o.status not in ('suspended','blocked','paused','inactive')
      and not exists(select 1 from public.credit_wallets where organization_id=p_org and status='blocked') then raise exception 'NOT_BLOCKED'; end if;
    next_status:=case when o.status not in ('suspended','blocked','paused','inactive') then o.status when o.plan_code='trial' then 'trial' else 'active' end;
    -- Only the most recent paused plan returns; there can be a single open plan per account.
    update public.organization_subscriptions set status=coalesce(metadata->>'admin_block_previous_status','active'),metadata=metadata-'admin_block_previous_status',updated_at=now()
      where id=(select id from public.organization_subscriptions where organization_id=p_org and subscription_kind='plan' and status='paused' order by created_at desc limit 1)
      and not exists(select 1 from public.organization_subscriptions where organization_id=p_org and subscription_kind='plan' and status in ('pending','active','past_due','incomplete'));
    update public.credit_wallets set status='active',updated_at=now() where organization_id=p_org;
  end if;
  update public.organizations set status=next_status,updated_at=now() where id=p_org;
  access:=public.resolve_organization_contract_access(p_org);
  result:=jsonb_build_object('status',next_status,'accessAllowed',access->'allowed','accessReason',access->>'reason');
  insert into public.maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata)
    values(p_actor,case when p_block then 'billing.customer_control.block_access' else 'billing.customer_control.unblock_access' end,'organizations',p_org,
      result||jsonb_build_object('organizationId',p_org,'organizationName',o.name,'previousPlanCode',o.plan_code,'previousStatus',o.status,'reason',p_reason));
  return result;
end $$;
revoke all on function public.admin_set_customer_access(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.admin_set_customer_access(uuid,uuid,boolean,text) to service_role;

-- The trial's monthly ceiling ends with the trial, whichever path activates the paid plan.
create or replace function public.clear_trial_credit_limit() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  update public.organization_billing_limits set monthly_credit_limit=null,metadata=coalesce(metadata,'{}')||jsonb_build_object('trial_limit_cleared_at',now()),updated_at=now()
    where organization_id=new.id and metadata->>'source'='trial_credit_catalog';
  return new;
end $$;
revoke all on function public.clear_trial_credit_limit() from public,anon,authenticated;
drop trigger if exists clear_trial_credit_limit on public.organizations;
create trigger clear_trial_credit_limit after update of plan_code on public.organizations for each row
  when (old.plan_code='trial' and new.plan_code is distinct from 'trial') execute function public.clear_trial_credit_limit();

-- Paid accounts that inherited that ceiling, unless an administrator ever set limits on them.
update public.organization_billing_limits l set monthly_credit_limit=null,metadata=coalesce(l.metadata,'{}')||jsonb_build_object('trial_limit_cleared_at',now()),updated_at=now()
from public.organizations o
where o.id=l.organization_id and o.plan_code in ('starter','pro','scale')
  and l.monthly_credit_limit=(select included_credits from public.billing_plans where plan_code='trial')
  and not exists(select 1 from public.maintenance_audit_logs a where a.target_id=o.id and a.event_type='billing.customer_control.update_limits');
notify pgrst,'reload schema';
