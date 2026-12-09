-- Configurable product tiers retain legacy values and permit new admin-created packages.
alter table public.intelligence_entitlements drop constraint intelligence_entitlements_plan_tier_check;
alter table public.intelligence_entitlements add constraint intelligence_entitlements_plan_tier_check check(plan_tier ~ '^[a-z0-9_]{1,48}$');

create table public.intelligence_service_rates(
 service_code text primary key,
 credits numeric(18,6) not null check(credits>0 and credits<=1000000),
 operational_cost_brl numeric(18,6) check(operational_cost_brl>=0 and operational_cost_brl<=1000000),
 target_margin_percent numeric(5,2) not null default 70 check(target_margin_percent>=0 and target_margin_percent<100),
 updated_at timestamptz not null default now()
);
alter table public.intelligence_service_rates enable row level security;
revoke all on public.intelligence_service_rates from public,anon,authenticated;
grant all on public.intelligence_service_rates to service_role;
insert into public.intelligence_service_rates(service_code,credits) values
 ('br.address.lookup',5),('local.cpf.validate',2),('local.cnpj.validate',2),('local.phone.validate',2),('local.email.validate',2),('local.cep.validate',2),('local.row.sanitize',5),('br.company.lookup',25),('web.search',79);

update billing_plans set metadata=coalesce(metadata,'{}')||jsonb_build_object(
 'intelligence_discount_percent',case plan_code when 'intelligence_profissional' then 5 when 'intelligence_escala' then 10 else 0 end,
 'intelligence_service_codes',(select jsonb_agg(service_code order by service_code) from intelligence_service_rates)),
 billing_cycle=case when plan_code='intelligence_avulso' then 'one_time' else 'recurring' end
where plan_code in ('intelligence_avulso','intelligence_essencial','intelligence_profissional','intelligence_escala');

create function public.intelligence_allowed_services(p_org uuid) returns text[]
language sql stable security definer set search_path=public as $$
 select array(select r.service_code from intelligence_service_rates r where exists(
  select 1 from intelligence_ledger l left join billing_payments p on p.id::text=l.metadata->>'payment_id' and p.organization_id=l.wallet_organization_id
  where l.wallet_organization_id=p_org and l.amount_credits>0 and (
   (l.entry_type='grant' and l.metadata->>'source'='admin_manual_grant') or
   (l.entry_type='purchase' and p.status='approved' and
    (not (p.payload->'commercial_terms' ? 'intelligence_service_codes') or p.payload#>'{commercial_terms,intelligence_service_codes}' ? r.service_code))
  )
 ));
$$;
revoke all on function public.intelligence_allowed_services(uuid) from public,anon,authenticated;
grant execute on function public.intelligence_allowed_services(uuid) to service_role;

create function public.enforce_intelligence_service_access() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if not (new.service_code=any(intelligence_allowed_services(new.wallet_organization_id))) then
  raise exception 'INTELLIGENCE_SERVICE_NOT_INCLUDED';
 end if;
 return new;
end $$;
revoke all on function public.enforce_intelligence_service_access() from public,anon,authenticated;
create trigger enforce_intelligence_service_access before insert on intelligence_reservations
for each row execute function public.enforce_intelligence_service_access();

create function public.admin_save_intelligence_plan(p_actor uuid,p_value jsonb,p_expected timestamptz default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare prior billing_plans; saved billing_plans; code text:=p_value->>'code'; price numeric:=(p_value->>'priceBrl')::numeric; credits numeric:=(p_value->>'credits')::numeric; discount numeric:=(p_value->>'discountPercent')::numeric; codes jsonb:=p_value->'serviceCodes';
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED'; end if;
 if code is null or code!~'^intelligence_[a-z0-9_]{1,48}$' or length(trim(coalesce(p_value->>'name','')))<2 or length(p_value->>'name')>100
 or coalesce(p_value->>'status','') not in ('draft','active','archived') or coalesce(p_value->>'billingCycle','') not in ('one_time','recurring')
 or price is null or price<5 or price>1000000 or price<>round(price,2) or credits is null or credits<=0 or credits>1000000000 or credits<>round(credits,6)
 or discount is null or discount<0 or discount>90 or discount<>round(discount,2)
 or jsonb_typeof(codes) is distinct from 'array' or jsonb_array_length(codes)=0 or jsonb_array_length(codes)>100
 or exists(select 1 from jsonb_array_elements_text(codes) c where not exists(select 1 from intelligence_service_rates where service_code=c))
 then raise exception 'INTELLIGENCE_INVALID_CONFIGURATION'; end if;
 perform pg_advisory_xact_lock(hashtextextended(code,0));
 select * into prior from billing_plans where plan_code=code for update;
 if found then
  if prior.offer_kind<>'product' or p_expected is null or prior.updated_at is distinct from p_expected then raise exception 'INTELLIGENCE_CONFIGURATION_CONFLICT'; end if;
  update billing_plans set name=trim(p_value->>'name'),short_description=left(p_value->>'description',500),status=p_value->>'status',
    monthly_price_brl=price,included_credits=credits,billing_cycle=p_value->>'billingCycle',billing_interval='month',
    metadata=coalesce(metadata,'{}')||jsonb_build_object('intelligence_discount_percent',discount,'intelligence_service_codes',codes),updated_at=clock_timestamp()
    where id=prior.id returning * into saved;
 else
  if p_expected is not null then raise exception 'INTELLIGENCE_CONFIGURATION_CONFLICT';end if;
  insert into billing_plans(plan_code,name,short_description,status,monthly_price_brl,included_credits,offer_kind,billing_cycle,billing_interval,metadata)
  values(code,trim(p_value->>'name'),left(p_value->>'description',500),p_value->>'status',price,credits,'product',p_value->>'billingCycle','month',jsonb_build_object('intelligence_discount_percent',discount,'intelligence_service_codes',codes)) returning * into saved;
 end if;
 insert into maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata) values(p_actor,'intelligence.plan_saved','billing_plans',saved.id,jsonb_build_object('before',to_jsonb(prior),'after',to_jsonb(saved)));
 return jsonb_build_object('id',saved.id,'updatedAt',saved.updated_at);
end $$;

create function public.admin_save_intelligence_rate(p_actor uuid,p_value jsonb,p_expected timestamptz default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare prior intelligence_service_rates; saved intelligence_service_rates; new_credits numeric:=(p_value->>'credits')::numeric; cost numeric:=(p_value->>'operationalCost')::numeric; margin numeric:=(p_value->>'targetMargin')::numeric;
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED';end if;
 select * into prior from intelligence_service_rates where service_code=p_value->>'code' for update;
 if not found or p_expected is null or prior.updated_at is distinct from p_expected then raise exception 'INTELLIGENCE_CONFIGURATION_CONFLICT';end if;
 if new_credits is null or new_credits<=0 or new_credits>1000000 or new_credits<>round(new_credits,6) or (cost is not null and (cost<0 or cost>1000000 or cost<>round(cost,6))) or margin is null or margin<0 or margin>=100 or margin<>round(margin,2) then raise exception 'INTELLIGENCE_INVALID_CONFIGURATION';end if;
 update intelligence_service_rates set credits=new_credits,operational_cost_brl=cost,target_margin_percent=margin,updated_at=clock_timestamp() where service_code=prior.service_code returning * into saved;
 insert into maintenance_audit_logs(actor_id,event_type,target_table,metadata) values(p_actor,'intelligence.rate_saved','intelligence_service_rates',jsonb_build_object('before',to_jsonb(prior),'after',to_jsonb(saved)));
 return to_jsonb(saved);
end $$;
revoke all on function public.admin_save_intelligence_plan(uuid,jsonb,timestamptz),public.admin_save_intelligence_rate(uuid,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.admin_save_intelligence_plan(uuid,jsonb,timestamptz),public.admin_save_intelligence_rate(uuid,jsonb,timestamptz) to service_role;

create or replace function public.create_intelligence_checkout(
  p_user uuid,
  p_org uuid,
  p_plan_code text,
  p_credits numeric,
  p_amount_brl numeric,
  p_request uuid,
  p_accepted_terms text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  plan public.billing_plans;
  s public.organization_subscriptions;
  inv uuid := gen_random_uuid();
  pay uuid := gen_random_uuid();
  terms jsonb;
  m jsonb;
  mode text;
  tier text;
  discount numeric(5,2);
begin
  perform 1 from public.organizations
  where id = p_org and owner_id = p_user and status not in ('blocked', 'suspended', 'archived', 'paused')
  for update;
  if not found then
    raise exception 'INTELLIGENCE_BUYER_MISMATCH';
  end if;

  if p_request is null or p_credits is null or p_credits <= 0 or p_amount_brl is null or p_amount_brl < 5 then
    raise exception 'INTELLIGENCE_INVALID_SELECTION';
  end if;

  select * into s from public.organization_subscriptions
  where organization_id = p_org and metadata->>'intelligence_request_id' = p_request::text;
  if found then
    if s.plan_code is distinct from p_plan_code or (s.metadata->'commercial_terms'->>'intelligence_credits')::numeric is distinct from p_credits or (s.metadata->'commercial_terms'->>'price_brl')::numeric is distinct from p_amount_brl or coalesce(p_accepted_terms,'') not in ('consultas-v1-2026-12-08','consultas-v2-2026-12-08') then raise exception 'INTELLIGENCE_IDEMPOTENCY_CONFLICT';end if;
    return s.id;
  end if;

  select * into plan from public.billing_plans where plan_code = p_plan_code and status = 'active' and plan_code like 'intelligence_%';
  if not found then
    raise exception 'INTELLIGENCE_PLAN_NOT_FOUND';
  end if;

  if p_credits <> plan.included_credits or p_amount_brl <> plan.monthly_price_brl or
     coalesce(p_accepted_terms,'') not in ('consultas-v1-2026-12-08','consultas-v2-2026-12-08') then
    raise exception 'INTELLIGENCE_TERMS_CHANGED';
  end if;

  mode := plan.billing_cycle;
  tier := replace(p_plan_code, 'intelligence_', '');
  discount := coalesce((plan.metadata->>'intelligence_discount_percent')::numeric,0);

  terms := jsonb_build_object(
    'billing_cycle', mode,
    'billing_interval', 'month',
    'price_brl', p_amount_brl,
    'included_credits', 0,
    'intelligence_service', true,
    'name', plan.name,
    'intelligence_service_codes', plan.metadata->'intelligence_service_codes',
    'intelligence_plan_version', plan.updated_at,
    'intelligence_credits', p_credits,
    'intelligence_tier', tier,
    'intelligence_discount_percent', discount,
    'intelligence_terms', coalesce(p_accepted_terms, '')
  );

  insert into public.organization_subscriptions(
    organization_id, plan_id, plan_code, status, billing_provider, payer_email, subscription_kind, metadata
  )
  values (
    p_org, plan.id, plan.plan_code, 'pending', 'asaas',
    (select email from auth.users where id = p_user),
    'product',
    jsonb_build_object('commercial_terms', terms, 'intelligence_request_id', p_request)
  )
  returning * into s;

  m := jsonb_build_object(
    'commercial_terms', terms,
    'purchase_kind', 'product',
    'target_plan_code', plan.plan_code,
    'checkout_kind', 'initial',
    'intelligence_request_id', p_request,
    'external_reference', 'connectyhub_subscription:' || p_org || ':' || s.id || ':' || inv || ':' || pay,
    'cycle_start_at', now(),
    'cycle_end_at', now() + interval '1 month',
    'checkout_url', '/dashboard/meus-produtos/checkout/' || s.id,
    'checkout_total_brl', p_amount_brl,
    'plan_amount_brl', p_amount_brl
  );

  insert into public.billing_invoices(id, organization_id, subscription_id, status, subtotal_brl, total_brl, provider, metadata)
  values(inv, p_org, s.id, 'open', p_amount_brl, p_amount_brl, 'asaas', m);

  insert into public.billing_invoice_items(invoice_id, organization_id, item_type, description, quantity, unit_price_brl, total_brl, metadata)
  values(inv, p_org, 'plan', plan.name || ' (' || p_credits::text || ' Créditos de Consulta)', 1, p_amount_brl, p_amount_brl, jsonb_build_object('recurrence', mode));

  insert into public.billing_payments(id, organization_id, subscription_id, invoice_id, status, provider, amount_brl, payload)
  values(pay, p_org, s.id, inv, 'pending', 'asaas', p_amount_brl, m);

  return s.id;
end $$;


create function public.create_intelligence_checkout_v2(p_user uuid,p_org uuid,p_plan_code text,p_credits numeric,p_amount_brl numeric,p_request uuid,p_accepted_terms text,p_version timestamptz) returns uuid
language plpgsql security definer set search_path=public as $$
declare current_version timestamptz;
begin
 if p_accepted_terms is distinct from 'consultas-v2-2026-12-08' then raise exception 'INTELLIGENCE_TERMS_CHANGED';end if;
 select updated_at into current_version from billing_plans where plan_code=p_plan_code for share;
 if current_version is null or p_version is null or current_version is distinct from p_version then raise exception 'INTELLIGENCE_TERMS_CHANGED'; end if;
 return create_intelligence_checkout(p_user,p_org,p_plan_code,p_credits,p_amount_brl,p_request,p_accepted_terms);
end $$;
revoke all on function public.create_intelligence_checkout_v2(uuid,uuid,text,numeric,numeric,uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.create_intelligence_checkout_v2(uuid,uuid,text,numeric,numeric,uuid,text,timestamptz) to service_role;
