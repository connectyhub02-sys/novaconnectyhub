-- New sources are configured but disabled. No balances, purchases or existing plans change.
insert into public.intelligence_supplier_policies(provider_id,billing_model)
values ('twilio_line','postpaid'),('twilio_identity','postpaid'),('zerobounce','prepaid'),('serpro_cpf','postpaid');

alter table public.intelligence_service_rates
 add column legacy_grant_eligible boolean not null default false,
 add column provider_id text references public.intelligence_supplier_policies(provider_id);
-- Preserve the exact access set of historical/manual credits; new services need a selected package.
update public.intelligence_service_rates set legacy_grant_eligible=true;
insert into public.intelligence_service_rates(service_code,credits,provider_id) values
 ('br.phone.carrier',25,'twilio_line'),('br.phone.identity_match',199,'twilio_identity'),
 ('email.deliverability',49,'zerobounce'),('br.cpf.registration',99,'serpro_cpf');

create or replace function public.intelligence_allowed_services(p_org uuid) returns text[]
language sql stable security definer set search_path=public as $$
 select array(select r.service_code from intelligence_service_rates r where exists(
  select 1 from intelligence_ledger l left join billing_payments p on p.id::text=l.metadata->>'payment_id' and p.organization_id=l.wallet_organization_id
  where l.wallet_organization_id=p_org and l.amount_credits>0 and (
   (l.entry_type='grant' and l.metadata->>'source'='admin_manual_grant' and r.legacy_grant_eligible) or
   (l.entry_type='purchase' and p.status='approved' and
    ((not (p.payload->'commercial_terms' ? 'intelligence_service_codes') and r.legacy_grant_eligible)
      or p.payload#>'{commercial_terms,intelligence_service_codes}' ? r.service_code))
  )
  ));
$$;

create function public.guard_intelligence_paid_plan() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.plan_code like 'intelligence_%' and new.status='active' and exists (
  select 1 from intelligence_service_rates r join intelligence_supplier_policies p on p.provider_id=r.provider_id
  where new.metadata->'intelligence_service_codes' ? r.service_code
   and (not p.enabled or not p.contract_approved or p.cost_per_request_brl is null
     or p.cost_per_request_brl<=0 or p.max_daily_brl<p.cost_per_request_brl or p.max_monthly_brl<p.cost_per_request_brl)
 ) then raise exception 'INTELLIGENCE_PAID_SERVICE_NOT_READY';end if;
 return new;
end $$;
revoke all on function public.guard_intelligence_paid_plan() from public,anon,authenticated;
create trigger guard_intelligence_paid_plan before insert or update on public.billing_plans
for each row execute function public.guard_intelligence_paid_plan();
