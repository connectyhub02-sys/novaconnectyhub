-- ConnectyHub Intelligence ("Consultas e Pesquisa")
-- Additive migration: independent product entitlement, segregated Consultation Credits wallet,
-- idempotent reservation/settlement/release/refund RPCs, and billing fulfillment trigger.
-- Proposed commercial plans are inserted as 'draft' (sandbox/inactive until commercial approval).

create table if not exists public.intelligence_entitlements (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'suspended')),
  plan_tier text not null default 'avulso' check (plan_tier in ('avulso', 'essencial', 'profissional', 'escala', 'empresarial')),
  discount_percent numeric(5,2) not null default 0 check (discount_percent >= 0 and discount_percent <= 100),
  granted_by_payment_id uuid references public.billing_payments(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.intelligence_wallets (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  balance_credits numeric(18,6) not null default 0 check (balance_credits >= 0),
  reserved_credits numeric(18,6) not null default 0 check (reserved_credits >= 0),
  lifetime_purchased_credits numeric(18,6) not null default 0 check (lifetime_purchased_credits >= 0),
  lifetime_used_credits numeric(18,6) not null default 0 check (lifetime_used_credits >= 0),
  updated_at timestamptz not null default now(),
  check (reserved_credits <= balance_credits)
);

create table if not exists public.intelligence_ledger (
  id uuid primary key default gen_random_uuid(),
  wallet_organization_id uuid not null references public.organizations(id) on delete cascade,
  executor_organization_id uuid references public.organizations(id) on delete set null,
  entry_type text not null check (entry_type in ('purchase', 'grant', 'reserve', 'debit', 'release', 'refund', 'adjustment')),
  amount_credits numeric(18,6) not null,
  balance_after_credits numeric(18,6) not null,
  service_code text,
  channel text,
  price_version text,
  quantity integer not null default 1 check (quantity >= 1),
  request_id uuid,
  external_reference text not null unique,
  actor_user_id uuid references auth.users(id) on delete set null,
  agent_id uuid,
  lead_id uuid,
  project_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_intelligence_ledger_wallet_time
  on public.intelligence_ledger(wallet_organization_id, created_at desc);

create table if not exists public.intelligence_reservations (
  id uuid primary key default gen_random_uuid(),
  wallet_organization_id uuid not null references public.organizations(id) on delete cascade,
  executor_organization_id uuid not null references public.organizations(id) on delete cascade,
  request_id uuid not null unique,
  service_code text not null,
  channel text not null,
  price_version text not null,
  reserved_credits numeric(18,6) not null check (reserved_credits >= 0),
  settled_credits numeric(18,6),
  status text not null default 'reserved' check (status in ('reserved', 'settled', 'released', 'refunded', 'uncertain')),
  idempotency_key text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create index if not exists idx_intelligence_reservations_open
  on public.intelligence_reservations(status, created_at)
  where status in ('reserved', 'uncertain');

do $$
declare
  t text;
begin
  foreach t in array array[
    'intelligence_entitlements',
    'intelligence_wallets',
    'intelligence_ledger',
    'intelligence_reservations'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

create or replace function public.has_intelligence_service(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.intelligence_entitlements e
    where e.organization_id = p_org
      and e.status = 'active'
  );
$$;

create or replace function public.my_intelligence_service() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.has_intelligence_service((
    select o.id
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.user_id = auth.uid()
    order by m.created_at
    limit 1
  )), false);
$$;

revoke all on function public.has_intelligence_service(uuid), public.my_intelligence_service() from public, anon;
grant execute on function public.has_intelligence_service(uuid), public.my_intelligence_service() to authenticated, service_role;

create or replace function public.ensure_intelligence_workspace(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.organizations;
  p public.profiles;
begin
  select * into p from public.profiles where id = p_user for update;
  if p.id is null or p.signup_completed_at is null or p.phone_verified_at is null or p.cpf_hash is null then
    raise exception 'ACCOUNT_COMPLETION_REQUIRED';
  end if;

  select * into o from public.organizations where owner_id = p_user order by created_at, id limit 1;
  if o.id is not null then
    return to_jsonb(o);
  end if;

  insert into public.organizations(name, slug, owner_id, plan_code, status, metadata)
  values('Meus serviços', 'servicos-' || gen_random_uuid(), p_user, 'services', 'active', '{"service_only":true,"intelligence_origin":true}'::jsonb)
  returning * into o;

  insert into public.organization_members(organization_id, user_id, role)
  values(o.id, p_user, 'owner');

  return to_jsonb(o);
end $$;

create or replace function public.ensure_intelligence_wallet(p_org uuid) returns public.intelligence_wallets
language plpgsql security definer set search_path = public as $$
declare
  w public.intelligence_wallets;
begin
  insert into public.intelligence_wallets(organization_id)
  values(p_org)
  on conflict (organization_id) do nothing;

  select * into w from public.intelligence_wallets where organization_id = p_org;
  return w;
end $$;

create or replace function public.grant_intelligence_credits(
  p_org uuid,
  p_amount numeric,
  p_entry_type text,
  p_external_reference text,
  p_metadata jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  existing_id uuid;
  w public.intelligence_wallets;
  new_balance numeric(18,6);
  ledger_id uuid;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'INTELLIGENCE_INVALID_AMOUNT';
  end if;
  if p_entry_type not in ('purchase', 'grant', 'adjustment') then
    raise exception 'INTELLIGENCE_INVALID_ENTRY_TYPE';
  end if;
  if p_external_reference is null or length(trim(p_external_reference)) = 0 then
    raise exception 'INTELLIGENCE_EXTERNAL_REFERENCE_REQUIRED';
  end if;

  select id into existing_id from public.intelligence_ledger where external_reference = p_external_reference;
  if existing_id is not null then
    return existing_id;
  end if;

  perform public.ensure_intelligence_wallet(p_org);
  select * into w from public.intelligence_wallets where organization_id = p_org for update;

  select id into existing_id from public.intelligence_ledger where external_reference=p_external_reference;
  if existing_id is not null then return existing_id;end if;
  new_balance := w.balance_credits + p_amount;

  update public.intelligence_wallets
  set balance_credits = new_balance,
      lifetime_purchased_credits = lifetime_purchased_credits + case when p_entry_type = 'purchase' then p_amount else 0 end,
      updated_at = now()
  where organization_id = p_org;

  insert into public.intelligence_ledger(
    wallet_organization_id, executor_organization_id, entry_type, amount_credits,
    balance_after_credits, external_reference, metadata
  )
  values (
    p_org, p_org, p_entry_type, p_amount,
    new_balance, p_external_reference, coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into ledger_id;

  return ledger_id;
end $$;

create or replace function public.reserve_intelligence_credits(
  p_wallet_org uuid,
  p_executor_org uuid,
  p_request_id uuid,
  p_service_code text,
  p_channel text,
  p_price_version text,
  p_amount numeric,
  p_idempotency_key text default null,
  p_metadata jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  existing public.intelligence_reservations;
  w public.intelligence_wallets;
  available numeric(18,6);
  res public.intelligence_reservations;
begin
  if p_amount is null or p_amount < 0 then
    raise exception 'INTELLIGENCE_INVALID_AMOUNT';
  end if;

  select * into existing from public.intelligence_reservations where request_id = p_request_id;
  if found then
    return to_jsonb(existing);
  end if;

  perform public.ensure_intelligence_wallet(p_wallet_org);
  select * into w from public.intelligence_wallets where organization_id = p_wallet_org for update;

  select * into existing from public.intelligence_reservations where request_id=p_request_id;
  if found then return to_jsonb(existing);end if;
  available := w.balance_credits - w.reserved_credits;
  if available < p_amount then
    raise exception 'INTELLIGENCE_BALANCE_INSUFFICIENT';
  end if;

  update public.intelligence_wallets
  set reserved_credits = reserved_credits + p_amount,
      updated_at = now()
  where organization_id = p_wallet_org;

  insert into public.intelligence_reservations(
    wallet_organization_id, executor_organization_id, request_id, service_code,
    channel, price_version, reserved_credits, status, idempotency_key, metadata
  )
  values (
    p_wallet_org, p_executor_org, p_request_id, p_service_code,
    p_channel, p_price_version, p_amount, 'reserved', p_idempotency_key, coalesce(p_metadata, '{}'::jsonb)
  )
  returning * into res;

  return to_jsonb(res);
end $$;

create or replace function public.settle_intelligence_reservation(
  p_request_id uuid,
  p_final_amount numeric default null,
  p_metadata jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  res public.intelligence_reservations;
  w public.intelligence_wallets;
  charge_amount numeric(18,6);
  new_balance numeric(18,6);
begin
  select * into res from public.intelligence_reservations where request_id = p_request_id for update;
  if not found then
    raise exception 'INTELLIGENCE_RESERVATION_NOT_FOUND';
  end if;
  if res.status <> 'reserved' then
    return to_jsonb(res);
  end if;

  charge_amount := coalesce(p_final_amount, res.reserved_credits);
  if charge_amount < 0 or charge_amount > res.reserved_credits then
    raise exception 'INTELLIGENCE_INVALID_SETTLE_AMOUNT';
  end if;

  select * into w from public.intelligence_wallets where organization_id = res.wallet_organization_id for update;
  new_balance := w.balance_credits - charge_amount;

  update public.intelligence_wallets
  set balance_credits = new_balance,
      reserved_credits = greatest(0, reserved_credits - res.reserved_credits),
      lifetime_used_credits = lifetime_used_credits + charge_amount,
      updated_at = now()
  where organization_id = res.wallet_organization_id;

  update public.intelligence_reservations
  set status = 'settled',
      settled_credits = charge_amount,
      settled_at = now(),
      metadata = res.metadata || coalesce(p_metadata, '{}'::jsonb)
  where id = res.id
  returning * into res;

  if charge_amount > 0 then
    insert into public.intelligence_ledger(
      wallet_organization_id, executor_organization_id, entry_type, amount_credits,
      balance_after_credits, service_code, channel, price_version, request_id,
      external_reference, metadata
    )
    values (
      res.wallet_organization_id, res.executor_organization_id, 'debit', -charge_amount,
      new_balance, res.service_code, res.channel, res.price_version, res.request_id,
      'intelligence_debit:' || res.request_id::text, res.metadata
    )
    on conflict (external_reference) do nothing;
  end if;

  return to_jsonb(res);
end $$;

create or replace function public.release_intelligence_reservation(
  p_request_id uuid,
  p_status text default 'released',
  p_metadata jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  res public.intelligence_reservations;
begin
  if p_status not in ('released', 'uncertain') then
    raise exception 'INTELLIGENCE_INVALID_RELEASE_STATUS';
  end if;

  select * into res from public.intelligence_reservations where request_id = p_request_id for update;
  if not found then
    raise exception 'INTELLIGENCE_RESERVATION_NOT_FOUND';
  end if;
  if res.status <> 'reserved' then
    return to_jsonb(res);
  end if;

  if p_status = 'released' then
    perform 1 from public.intelligence_wallets where organization_id = res.wallet_organization_id for update;
    update public.intelligence_wallets
    set reserved_credits = greatest(0, reserved_credits - res.reserved_credits),
        updated_at = now()
    where organization_id = res.wallet_organization_id;
  end if;

  update public.intelligence_reservations
  set status = p_status,
      settled_at = case when p_status = 'released' then now() else settled_at end,
      metadata = res.metadata || coalesce(p_metadata, '{}'::jsonb)
  where id = res.id
  returning * into res;

  return to_jsonb(res);
end $$;

create or replace function public.refund_intelligence_charge(
  p_request_id uuid,
  p_refund_amount numeric default null,
  p_external_reference text default null,
  p_metadata jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  res public.intelligence_reservations;
  w public.intelligence_wallets;
  refund_amt numeric(18,6);
  new_balance numeric(18,6);
  ext_ref text;
begin
  select * into res from public.intelligence_reservations where request_id = p_request_id for update;
  if not found then
    raise exception 'INTELLIGENCE_RESERVATION_NOT_FOUND';
  end if;
  if res.status = 'refunded' then
    return to_jsonb(res);
  end if;
  if res.status <> 'settled' then
    raise exception 'INTELLIGENCE_NOT_SETTLED';
  end if;

  refund_amt := coalesce(p_refund_amount, res.settled_credits, 0);
  if refund_amt <= 0 or refund_amt > coalesce(res.settled_credits, 0) then
    raise exception 'INTELLIGENCE_INVALID_REFUND_AMOUNT';
  end if;

  ext_ref := coalesce(p_external_reference, 'intelligence_refund:' || res.request_id::text);

  select * into w from public.intelligence_wallets where organization_id = res.wallet_organization_id for update;
  new_balance := w.balance_credits + refund_amt;

  update public.intelligence_wallets
  set balance_credits = new_balance,
      lifetime_used_credits = greatest(0, lifetime_used_credits - refund_amt),
      updated_at = now()
  where organization_id = res.wallet_organization_id;

  update public.intelligence_reservations
  set status = 'refunded',
      metadata = res.metadata || coalesce(p_metadata, '{}'::jsonb)
  where id = res.id
  returning * into res;

  insert into public.intelligence_ledger(
    wallet_organization_id, executor_organization_id, entry_type, amount_credits,
    balance_after_credits, service_code, channel, price_version, request_id,
    external_reference, metadata
  )
  values (
    res.wallet_organization_id, res.executor_organization_id, 'refund', refund_amt,
    new_balance, res.service_code, res.channel, res.price_version, res.request_id,
    ext_ref, res.metadata
  )
  on conflict (external_reference) do nothing;

  return to_jsonb(res);
end $$;

revoke all on function
  public.ensure_intelligence_workspace(uuid),
  public.ensure_intelligence_wallet(uuid),
  public.grant_intelligence_credits(uuid, numeric, text, text, jsonb),
  public.reserve_intelligence_credits(uuid, uuid, uuid, text, text, text, numeric, text, jsonb),
  public.settle_intelligence_reservation(uuid, numeric, jsonb),
  public.release_intelligence_reservation(uuid, text, jsonb),
  public.refund_intelligence_charge(uuid, numeric, text, jsonb)
from public, anon, authenticated;

grant execute on function
  public.ensure_intelligence_workspace(uuid),
  public.ensure_intelligence_wallet(uuid),
  public.grant_intelligence_credits(uuid, numeric, text, text, jsonb),
  public.reserve_intelligence_credits(uuid, uuid, uuid, text, text, text, numeric, text, jsonb),
  public.settle_intelligence_reservation(uuid, numeric, jsonb),
  public.release_intelligence_reservation(uuid, text, jsonb),
  public.refund_intelligence_charge(uuid, numeric, text, jsonb)
to service_role;

-- Proposed commercial plans (draft/sandbox until commercial approval)
insert into public.billing_plans(plan_code, name, status, monthly_price_brl, included_credits, offer_kind, billing_cycle, billing_interval)
values
  ('intelligence_avulso', 'Consultas e Pesquisa — Avulso', 'draft', 29, 2900, 'product', 'one_time', 'month'),
  ('intelligence_essencial', 'Consultas e Pesquisa — Essencial', 'draft', 99, 9900, 'product', 'recurring', 'month'),
  ('intelligence_profissional', 'Consultas e Pesquisa — Profissional', 'draft', 299, 29900, 'product', 'recurring', 'month'),
  ('intelligence_escala', 'Consultas e Pesquisa — Escala', 'draft', 999, 99900, 'product', 'recurring', 'month')
on conflict (plan_code) do nothing;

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

  if p_request is null or p_credits is null or p_credits <= 0 or p_amount_brl is null or p_amount_brl < 29 then
    raise exception 'INTELLIGENCE_INVALID_SELECTION';
  end if;

  select * into s from public.organization_subscriptions
  where organization_id = p_org and metadata->>'intelligence_request_id' = p_request::text;
  if found then
    if s.plan_code is distinct from p_plan_code or (s.metadata->'commercial_terms'->>'intelligence_credits')::numeric is distinct from p_credits or (s.metadata->'commercial_terms'->>'price_brl')::numeric is distinct from p_amount_brl or p_accepted_terms is distinct from 'consultas-v1-2026-12-08' then raise exception 'INTELLIGENCE_IDEMPOTENCY_CONFLICT';end if;
    return s.id;
  end if;

  select * into plan from public.billing_plans where plan_code = p_plan_code and status = 'active' and plan_code like 'intelligence_%';
  if not found then
    raise exception 'INTELLIGENCE_PLAN_NOT_FOUND';
  end if;

  if p_credits <> plan.included_credits or p_amount_brl <> plan.monthly_price_brl or
     p_accepted_terms is distinct from 'consultas-v1-2026-12-08' then
    raise exception 'INTELLIGENCE_TERMS_CHANGED';
  end if;

  mode := case when p_plan_code = 'intelligence_avulso' then 'one_time' else 'recurring' end;
  tier := replace(p_plan_code, 'intelligence_', '');
  discount := case tier when 'profissional' then 5 when 'escala' then 10 else 0 end;

  terms := jsonb_build_object(
    'billing_cycle', mode,
    'billing_interval', 'month',
    'price_brl', p_amount_brl,
    'included_credits', 0,
    'intelligence_service', true,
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

create or replace function public.fulfill_intelligence_service() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p public.billing_payments;
  t jsonb;
  credits numeric(18,6);
  tier text;
  discount numeric(5,2);
begin
  select * into p from public.billing_payments where id = new.payment_id;
  t := p.payload->'commercial_terms';
  if p.status <> 'approved' or coalesce((t->>'intelligence_service')::boolean, false) = false then
    return new;
  end if;

  credits := coalesce((t->>'intelligence_credits')::numeric, 0);
  tier := coalesce(t->>'intelligence_tier', 'avulso');
  discount := coalesce((t->>'intelligence_discount_percent')::numeric, 0);

  if credits > 0 then
    perform public.grant_intelligence_credits(
      p.organization_id,
      credits,
      'purchase',
      'billing_payment:' || p.id::text,
      jsonb_build_object('payment_id', p.id, 'subscription_id', p.subscription_id, 'tier', tier)
    );
  end if;

  insert into public.intelligence_entitlements(organization_id, status, plan_tier, discount_percent, granted_by_payment_id)
  values(p.organization_id, 'active', tier, discount, p.id)
  on conflict (organization_id) do update
  set status = case when coalesce((intelligence_entitlements.metadata->>'refund_debt')::numeric,0)>0 then 'suspended' else 'active' end,
      plan_tier = excluded.plan_tier,
      discount_percent = excluded.discount_percent,
      granted_by_payment_id = excluded.granted_by_payment_id,
      updated_at = now();

  return new;
end $$;

drop trigger if exists fulfill_intelligence_service on public.billing_payment_fulfillments;
create trigger fulfill_intelligence_service
  after insert on public.billing_payment_fulfillments
  for each row execute function public.fulfill_intelligence_service();

revoke all on function public.create_intelligence_checkout(uuid, uuid, text, numeric, numeric, uuid, text) from public, anon, authenticated;
grant execute on function public.create_intelligence_checkout(uuid, uuid, text, numeric, numeric, uuid, text) to service_role;
