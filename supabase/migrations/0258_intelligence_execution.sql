-- Local preparation only. Apply after 0257. No supplier or commercial activation.
create table public.intelligence_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references organizations(id) on delete cascade,
 idempotency_key text not null, fingerprint text not null, service_code text not null, channel text not null,
 status text not null default 'processing' check(status in ('processing','completed','failed','uncertain')),
 response_cipher text, error_code text, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 days', unique(organization_id,idempotency_key)
);
create table public.intelligence_api_keys (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references organizations(id) on delete cascade,
 name text not null, key_hash text unique not null, key_prefix text not null, scopes text[] not null,
 max_daily_credits numeric(18,6) not null check(max_daily_credits>0), expires_at timestamptz,
 revoked_at timestamptz, created_at timestamptz not null default now()
);
create table public.intelligence_rates(key_id uuid primary key, minute timestamptz not null, count integer not null);
create table public.intelligence_agent_configs (
 agent_id uuid primary key, organization_id uuid not null references organizations(id) on delete cascade,
 config jsonb not null default '{"enabled":false,"rules":[]}', updated_at timestamptz not null default now()
);
create table public.intelligence_batches (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references organizations(id) on delete cascade,
 request_key text not null, fingerprint text not null, service_code text not null, mapping jsonb not null,
 input_cipher text, row_count integer not null check(row_count between 1 and 5000),
 processed integer not null default 0, max_credits numeric(18,6) not null, unit_credits numeric(18,6) not null,
 sandbox boolean not null default true, purpose text not null, authorized boolean not null default false,
 status text not null default 'draft' check(status in ('draft','queued','processing','completed','cancelled','paused')),
 error_code text, created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '7 days',
 unique(organization_id,request_key)
);
create unique index intelligence_one_batch on intelligence_batches(organization_id) where status in ('queued','processing');
create table public.intelligence_supplier_policies (
 provider_id text primary key, enabled boolean not null default false, contract_approved boolean not null default false,
 billing_model text not null default 'manual_alert_only', cost_per_request_brl numeric(18,6),
 max_daily_brl numeric(18,6) not null default 0, max_monthly_brl numeric(18,6) not null default 0,
 auto_replenish boolean not null default false check(auto_replenish=false),
 updated_at timestamptz not null default now()
);
insert into intelligence_supplier_policies(provider_id,billing_model) values ('brasilapi','local_free'),('bigdatacorp','postpaid'),('serpapi','subscription_quota');
create table public.intelligence_supplier_usage (
 request_id uuid primary key references intelligence_requests(id) on delete cascade, provider_id text not null references intelligence_supplier_policies(provider_id),
 estimated_cost_brl numeric(18,6) not null, actual_cost_brl numeric(18,6),
 status text not null default 'reserved' check(status in ('reserved','consumed','released','uncertain')),
 created_at timestamptz not null default now()
);
do $$ declare t text; begin foreach t in array array['intelligence_requests','intelligence_api_keys','intelligence_rates','intelligence_agent_configs','intelligence_batches','intelligence_supplier_policies','intelligence_supplier_usage'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public,anon,authenticated',t);
 execute format('grant all on %I to service_role',t);
end loop; end $$;

create function public.claim_intelligence_request(p_org uuid,p_key text,p_fingerprint text,p_service text,p_channel text) returns jsonb
language plpgsql security definer set search_path=public as $$ declare r intelligence_requests; fresh boolean:=false; begin
 if length(p_key) not between 1 and 200 then raise exception 'INTELLIGENCE_KEY_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_key,0));
 select * into r from intelligence_requests where organization_id=p_org and idempotency_key=p_key;
 if found then
  if r.fingerprint<>p_fingerprint then raise exception 'INTELLIGENCE_IDEMPOTENCY_CONFLICT';end if;
 else
  insert into intelligence_requests(organization_id,idempotency_key,fingerprint,service_code,channel)
  values(p_org,p_key,p_fingerprint,p_service,p_channel) returning * into r; fresh:=true;
 end if;
 return to_jsonb(r)||jsonb_build_object('fresh',fresh);
end $$;
create function public.take_intelligence_rate(p_key uuid,p_limit integer) returns void language plpgsql security definer set search_path=public as $$
declare n integer;begin
 insert into intelligence_rates values(p_key,date_trunc('minute',now()),1) on conflict(key_id) do update set
 count=case when intelligence_rates.minute=date_trunc('minute',now()) then intelligence_rates.count+1 else 1 end,
 minute=date_trunc('minute',now()) returning count into n;
 if n>p_limit then raise exception 'INTELLIGENCE_RATE_LIMIT';end if;
end $$;

-- Lock the paying wallet for all limits and reservation decisions. No capped client-side event sums.
create function public.check_intelligence_budget() returns trigger language plpgsql set search_path=public as $$
declare used numeric;lim numeric;begin
 perform 1 from intelligence_wallets where organization_id=new.wallet_organization_id for update;
 if new.metadata ? 'dailyLimit' then
  lim:=(new.metadata->>'dailyLimit')::numeric;
  select coalesce(sum(coalesce(settled_credits,reserved_credits)),0) into used from intelligence_reservations
  where wallet_organization_id=new.wallet_organization_id and status in ('reserved','settled','uncertain')
  and created_at>=date_trunc('day',now()) and metadata->>'budgetScope'=new.metadata->>'budgetScope';
  if used+new.reserved_credits>lim then raise exception 'INTELLIGENCE_DAILY_LIMIT';end if;
 end if;
 if new.metadata ? 'leadLimit' then
  lim:=(new.metadata->>'leadLimit')::numeric;
  select coalesce(sum(coalesce(settled_credits,reserved_credits)),0) into used from intelligence_reservations
  where wallet_organization_id=new.wallet_organization_id and status in ('reserved','settled','uncertain')
  and metadata->>'agentId'=new.metadata->>'agentId' and metadata->>'leadId'=new.metadata->>'leadId';
  if used+new.reserved_credits>lim then raise exception 'INTELLIGENCE_LEAD_LIMIT';end if;
 end if;
 return new;
end $$;
create trigger intelligence_budget before insert on intelligence_reservations for each row execute function check_intelligence_budget();

create function public.reserve_intelligence_supplier(p_request uuid,p_provider text) returns void language plpgsql security definer set search_path=public as $$
declare p intelligence_supplier_policies;d numeric;m numeric;begin
 select * into p from intelligence_supplier_policies where provider_id=p_provider for update;
 if not found or not p.enabled or not p.contract_approved or p.cost_per_request_brl is null then raise exception 'INTELLIGENCE_PROVIDER_NOT_ENABLED';end if;
 if exists(select 1 from intelligence_supplier_usage where request_id=p_request) then return;end if;
 select coalesce(sum(estimated_cost_brl) filter(where created_at>=date_trunc('day',now())),0),coalesce(sum(estimated_cost_brl),0)
 into d,m from intelligence_supplier_usage where provider_id=p_provider and status<>'released' and created_at>=date_trunc('month',now());
 if (select count(*) from intelligence_supplier_usage where provider_id=p_provider and status in ('reserved','uncertain') and created_at>now()-interval '1 minute')>=5 or (select count(*) from intelligence_supplier_usage where provider_id=p_provider and created_at>now()-interval '1 minute')>=60 then raise exception 'INTELLIGENCE_SUPPLIER_RATE_LIMIT';end if;
 if (select count(*) from intelligence_supplier_usage where provider_id=p_provider and status='uncertain' and created_at>now()-interval '10 minutes')>=5 then raise exception 'INTELLIGENCE_SUPPLIER_CIRCUIT_OPEN';end if;
 if d+p.cost_per_request_brl>p.max_daily_brl or m+p.cost_per_request_brl>p.max_monthly_brl then raise exception 'INTELLIGENCE_SUPPLIER_BUDGET';end if;
 insert into intelligence_supplier_usage(request_id,provider_id,estimated_cost_brl) values(p_request,p_provider,p.cost_per_request_brl);
end $$;
revoke all on function claim_intelligence_request(uuid,text,text,text,text),take_intelligence_rate(uuid,integer),reserve_intelligence_supplier(uuid,text) from public,anon,authenticated;
grant execute on function claim_intelligence_request(uuid,text,text,text,text),take_intelligence_rate(uuid,integer),reserve_intelligence_supplier(uuid,text) to service_role;

create function public.complete_intelligence_request(p_request uuid,p_amount numeric,p_response text) returns void
language plpgsql security definer set search_path=public as $$ begin
 perform 1 from intelligence_requests where id=p_request and status='processing' for update;
 if not found then raise exception 'INTELLIGENCE_REQUEST_PENDING';end if;
 perform settle_intelligence_reservation(p_request,p_amount,'{}');
 update intelligence_requests set status='completed',response_cipher=p_response where id=p_request;
end $$;
revoke all on function complete_intelligence_request(uuid,numeric,text) from public,anon,authenticated;
grant execute on function complete_intelligence_request(uuid,numeric,text) to service_role;

create table intelligence_agent_checks(organization_id uuid not null references organizations(id) on delete cascade,agent_id uuid not null,lead_id uuid not null,service_code text not null,fingerprint text not null,request_key uuid not null default gen_random_uuid(),expires_at timestamptz not null,primary key(organization_id,agent_id,lead_id,service_code,fingerprint));
alter table intelligence_agent_checks enable row level security;
revoke all on intelligence_agent_checks from public,anon,authenticated;grant all on intelligence_agent_checks to service_role;
create function intelligence_agent_check_key(p_org uuid,p_agent uuid,p_lead uuid,p_service text,p_fingerprint text,p_hours numeric) returns uuid language plpgsql security definer set search_path=public as $$
declare r intelligence_agent_checks;begin
 if p_hours<=0 or p_hours>720 then raise exception 'INTELLIGENCE_CONFIG_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||p_agent::text||p_lead::text||p_service||p_fingerprint,0));
 select * into r from intelligence_agent_checks where organization_id=p_org and agent_id=p_agent and lead_id=p_lead and service_code=p_service and fingerprint=p_fingerprint;
 if found and ((r.expires_at>now() and not exists(select 1 from intelligence_requests where organization_id=p_org and idempotency_key='agent:'||r.request_key::text and status='failed')) or exists(select 1 from intelligence_requests where organization_id=p_org and idempotency_key='agent:'||r.request_key::text and status in ('processing','uncertain'))) then return r.request_key;end if;
 insert into intelligence_agent_checks values(p_org,p_agent,p_lead,p_service,p_fingerprint,gen_random_uuid(),now()+p_hours*interval '1 hour') on conflict(organization_id,agent_id,lead_id,service_code,fingerprint) do update set request_key=excluded.request_key,expires_at=excluded.expires_at returning * into r;
 return r.request_key;end $$;
create function record_intelligence_lead_result(p_org uuid,p_lead uuid,p_service text,p_result jsonb) returns void language plpgsql security definer set search_path=public as $$
begin
 update leads set metadata=jsonb_set(coalesce(metadata,'{}'),'{intelligence_verifications}',coalesce(metadata->'intelligence_verifications','{}')||jsonb_build_object(p_service,p_result)),updated_at=now() where id=p_lead and organization_id=p_org;
 if not found then raise exception 'INTELLIGENCE_LEAD_UNAVAILABLE';end if;
end $$;
revoke all on function intelligence_agent_check_key(uuid,uuid,uuid,text,text,numeric),record_intelligence_lead_result(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function intelligence_agent_check_key(uuid,uuid,uuid,text,text,numeric),record_intelligence_lead_result(uuid,uuid,text,jsonb) to service_role;

alter table intelligence_batches add column object_key text;
create table intelligence_batch_results(batch_id uuid references intelligence_batches(id) on delete cascade,row_index integer not null,response_cipher text not null,created_at timestamptz not null default now(),primary key(batch_id,row_index));
alter table intelligence_batch_results enable row level security;revoke all on intelligence_batch_results from public,anon,authenticated;grant all on intelligence_batch_results to service_role;

alter table intelligence_batches add column attempt integer not null default 0;

create function intelligence_admin_totals() returns jsonb language sql security definer set search_path=public as $$
select jsonb_build_object(
 'purchasedCredits',(select coalesce(sum(amount_credits),0) from intelligence_ledger where entry_type='purchase'),
 'consumedCredits',(select coalesce(-sum(amount_credits),0) from intelligence_ledger where entry_type='debit'),
 'refundedCredits',(select coalesce(sum(amount_credits),0) from intelligence_ledger where entry_type='refund'),
 'availableCredits',(select coalesce(sum(balance_credits-reserved_credits),0) from intelligence_wallets),
 'reservedCredits',(select coalesce(sum(reserved_credits),0) from intelligence_wallets),
 'supplierEstimatedBrl',(select coalesce(sum(estimated_cost_brl),0) from intelligence_supplier_usage where status<>'released'),
 'supplierConfirmedBrl',(select coalesce(sum(actual_cost_brl),0) from intelligence_supplier_usage where status<>'released'),
 'supplierUnreconciled',(select count(*) from intelligence_supplier_usage where actual_cost_brl is null and status<>'released'),
 'uncertainRequests',(select count(*) from intelligence_requests where status in ('uncertain','processing'))
);$$;
revoke all on function intelligence_admin_totals() from public,anon,authenticated;grant execute on function intelligence_admin_totals() to service_role;
create function reconcile_intelligence_request(p_request uuid,p_response text,p_amount numeric,p_note text) returns void language plpgsql security definer set search_path=public as $$
declare r intelligence_requests;begin
 if length(trim(p_note))<10 then raise exception 'INTELLIGENCE_RECONCILIATION_EVIDENCE_REQUIRED';end if;
 select * into r from intelligence_requests where id=p_request for update;
 if not found then raise exception 'INTELLIGENCE_REQUEST_NOT_FOUND';end if;
 if r.status not in ('uncertain','processing') or r.created_at>now()-interval '5 minutes' then raise exception 'INTELLIGENCE_RECONCILIATION_STATE';end if;
 -- Operator attests non-execution or provides a verified result; never dispatch another provider call.
 update intelligence_reservations set status='reserved',metadata=metadata||jsonb_build_object('reconciliation_note',p_note) where request_id=p_request and status='uncertain';
 if p_response is null then
  if exists(select 1 from intelligence_reservations where request_id=p_request) then perform release_intelligence_reservation(p_request,'released',jsonb_build_object('reconciliation_note',p_note));end if;
  update intelligence_requests set status='failed',error_code='INTELLIGENCE_NOT_EXECUTED_CONFIRMED' where id=p_request;
  update intelligence_supplier_usage set status='released',actual_cost_brl=0 where request_id=p_request;
 else update intelligence_requests set status='processing' where id=p_request;perform complete_intelligence_request(p_request,p_amount,p_response);update intelligence_supplier_usage set status='consumed' where request_id=p_request;
 end if;
end $$;
revoke all on function reconcile_intelligence_request(uuid,text,numeric,text) from public,anon,authenticated;grant execute on function reconcile_intelligence_request(uuid,text,numeric,text) to service_role;

alter table intelligence_supplier_usage add column reconciliation_note text;

alter table intelligence_batches add column api_key_id uuid references intelligence_api_keys(id);
-- Financial reversal is keyed by payment, never by a retry-specific refund ID.
create function reverse_intelligence_payment(p_payment uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare pay billing_payments; w intelligence_wallets; amount numeric; recovered numeric; prior intelligence_ledger; begin
 select * into pay from billing_payments where id=p_payment;
 if not found then raise exception 'INTELLIGENCE_PAYMENT_NOT_FOUND';end if;
 select * into w from intelligence_wallets where organization_id=pay.organization_id for update;
 select * into prior from intelligence_ledger where external_reference='intelligence_payment_reversal:'||p_payment::text;
 if found then return prior.metadata;end if;
 select coalesce(sum(amount_credits),0) into amount from intelligence_ledger where wallet_organization_id=pay.organization_id and entry_type='purchase' and metadata->>'payment_id'=p_payment::text;
 if amount<=0 then return jsonb_build_object('reversedCredits',0,'uncoveredCredits',0,'balanceAfterCredits',coalesce(w.balance_credits,0));end if;
 recovered:=least(amount,w.balance_credits-w.reserved_credits);
 update intelligence_wallets set balance_credits=balance_credits-recovered,updated_at=now() where organization_id=pay.organization_id;
 insert into intelligence_ledger(wallet_organization_id,entry_type,amount_credits,balance_after_credits,external_reference,metadata)
 values(pay.organization_id,'adjustment',-recovered,w.balance_credits-recovered,'intelligence_payment_reversal:'||p_payment::text,jsonb_build_object('payment_id',p_payment,'reversedCredits',recovered,'uncoveredCredits',amount-recovered,'balanceAfterCredits',w.balance_credits-recovered));
 if amount>recovered then update intelligence_entitlements set status='suspended',metadata=metadata||jsonb_build_object('refund_debt',amount-recovered,'refund_payment_id',p_payment) where organization_id=pay.organization_id;end if;
 return jsonb_build_object('reversedCredits',recovered,'uncoveredCredits',amount-recovered,'balanceAfterCredits',w.balance_credits-recovered);
end $$;
revoke all on function reverse_intelligence_payment(uuid) from public,anon,authenticated;grant execute on function reverse_intelligence_payment(uuid) to service_role;
create function intelligence_payment_reversal_trigger() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if new.status in ('refunded','charged_back','chargeback') and exists(select 1 from organization_subscriptions where id=new.subscription_id and plan_code like 'intelligence_%') then
  perform reverse_intelligence_payment(new.id);
  update organization_subscriptions set current_period_end=now() where id=new.subscription_id;
 end if;return new;end $$;
create trigger intelligence_payment_reversal after update of status on billing_payments for each row when(old.status is distinct from new.status) execute function intelligence_payment_reversal_trigger();
