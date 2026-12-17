-- Keep the v2 version lock and the existing payment, fulfillment and refund flow.
-- Only the two standard prepaid products can be increased at par.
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

  if coalesce(p_accepted_terms,'') not in ('consultas-v1-2026-12-08','consultas-v2-2026-12-08') then
    raise exception 'INTELLIGENCE_TERMS_CHANGED';
  end if;

  if (p_credits is distinct from plan.included_credits or p_amount_brl is distinct from plan.monthly_price_brl)
     and not coalesce((
       p_accepted_terms = 'consultas-v2-2026-12-08'
       and plan.plan_code in ('intelligence_avulso','intelligence_dados_avulso')
       and plan.billing_cycle = 'one_time'
       and plan.offer_kind = 'product'
       and plan.included_credits = plan.monthly_price_brl * 100
       and p_amount_brl between plan.monthly_price_brl and 10000000
       and trunc(p_amount_brl, 2) = p_amount_brl
       and p_credits = p_amount_brl * 100
     ), false) then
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
  values(inv, p_org, 'plan', plan.name || ' (saldo de R$ ' || replace(trim_scale(p_credits / 100)::text, '.', ',') || ')', 1, p_amount_brl, p_amount_brl, jsonb_build_object('recurrence', mode));

  insert into public.billing_payments(id, organization_id, subscription_id, invoice_id, status, provider, amount_brl, payload)
  values(pay, p_org, s.id, inv, 'pending', 'asaas', p_amount_brl, m);

  return s.id;
end $$;

revoke all on function public.create_intelligence_checkout(uuid, uuid, text, numeric, numeric, uuid, text) from public, anon, authenticated;
grant execute on function public.create_intelligence_checkout(uuid, uuid, text, numeric, numeric, uuid, text) to service_role;
