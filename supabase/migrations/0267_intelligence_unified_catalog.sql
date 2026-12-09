-- Admin pricing for the complete inventory. Catalog entries never grant execution.
create table public.intelligence_catalog_prices (
 product_key text primary key,
 supplier_cost_brl numeric(18,6) check(supplier_cost_brl>=0 and supplier_cost_brl<=1000000),
 operational_cost_brl numeric(18,6) check(operational_cost_brl>=0 and operational_cost_brl<=1000000),
 sale_brl numeric(18,6) not null check(sale_brl>0 and sale_brl<=10000),
 target_margin_percent numeric(5,2) not null check(target_margin_percent>=0 and target_margin_percent<100),
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.intelligence_catalog_prices enable row level security;
revoke all on public.intelligence_catalog_prices from public,anon,authenticated;
grant all on public.intelligence_catalog_prices to service_role;

-- The admin owns the sale price. Margin is advisory, not a fixed 50% restriction.
-- Package credit-value guards, supplier budgets and cost-variance pause remain.
drop trigger guard_apibrasil_rate on public.intelligence_service_rates;
drop trigger guard_apibrasil_supplier on public.intelligence_supplier_policies;

create function public.admin_save_intelligence_product(p_actor uuid,p_value jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare prior intelligence_catalog_prices; rate intelligence_service_rates; policy intelligence_supplier_policies;
 product text:=p_value->>'key'; code text:=p_value->>'serviceCode'; provider text:=p_value->>'providerId';
 cost numeric:=(p_value->>'cost')::numeric; op numeric:=(p_value->>'operationalCost')::numeric;
 sale numeric:=(p_value->>'saleBrl')::numeric; margin numeric:=(p_value->>'targetMargin')::numeric;
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED';end if;
 if product is null or product!~'^(service|apibrasil):[a-zA-Z0-9_.-]{1,100}$'
 or sale is null or sale<=0 or sale>10000 or sale<>round(sale,6)
 or (cost is not null and (cost<0 or cost>1000000 or cost<>round(cost,6)))
 or (op is not null and (op<0 or op>1000000 or op<>round(op,6)))
 or margin is null or margin<0 or margin>=100 or margin<>round(margin,2)
 then raise exception 'INTELLIGENCE_INVALID_CONFIGURATION';end if;
 perform pg_advisory_xact_lock(hashtextextended('intelligence.product:'||product,0));
 select * into prior from intelligence_catalog_prices where product_key=product for update;
 if prior.updated_at is distinct from (p_value->>'updatedAt')::timestamptz then raise exception 'INTELLIGENCE_CONFIGURATION_CONFLICT';end if;
 if code is not null then
  -- Lock order matches supplier reservation. Changes are atomic with runtime rates.
  if provider<>'local' then
   select * into policy from intelligence_supplier_policies where provider_id=provider for update;
   if not found or policy.updated_at is distinct from (p_value->>'policyUpdatedAt')::timestamptz then raise exception 'INTELLIGENCE_CONFIGURATION_CONFLICT';end if;
   if provider in ('brasilapi','viacep') and cost is distinct from 0 then raise exception 'INTELLIGENCE_FREE_COST_MUST_BE_ZERO';end if;
   if policy.enabled and cost is null then raise exception 'INTELLIGENCE_INVALID_CONFIGURATION';end if;
  elsif cost is distinct from 0 then raise exception 'INTELLIGENCE_FREE_COST_MUST_BE_ZERO';end if;
  select * into rate from intelligence_service_rates where service_code=code for update;
  if not found or rate.updated_at is distinct from (p_value->>'rateUpdatedAt')::timestamptz or (rate.provider_id is not null and rate.provider_id<>provider) then raise exception 'INTELLIGENCE_CONFIGURATION_CONFLICT';end if;
  update intelligence_service_rates set credits=round(sale*100,6),operational_cost_brl=op,target_margin_percent=margin,updated_at=clock_timestamp() where service_code=code;
  if provider<>'local' then update intelligence_supplier_policies set cost_per_request_brl=cost,updated_at=clock_timestamp() where provider_id=provider;end if;
 end if;
 insert into intelligence_catalog_prices values(product,cost,op,sale,margin,clock_timestamp())
 on conflict(product_key) do update set supplier_cost_brl=excluded.supplier_cost_brl,operational_cost_brl=excluded.operational_cost_brl,sale_brl=excluded.sale_brl,target_margin_percent=excluded.target_margin_percent,updated_at=excluded.updated_at;
 insert into maintenance_audit_logs(actor_id,event_type,target_table,metadata) values(p_actor,'intelligence.product_price_saved','intelligence_catalog_prices',jsonb_build_object('before',to_jsonb(prior),'after',p_value));
end $$;
revoke all on function public.admin_save_intelligence_product(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_save_intelligence_product(uuid,jsonb) to service_role;
create function public.reconcile_intelligence_internal(p_actor uuid,p_request uuid,p_response text,p_note text) returns void
language plpgsql security definer set search_path=public as $$
declare r intelligence_requests;
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED';end if;
 if length(trim(coalesce(p_note,'')))<10 then raise exception 'INTELLIGENCE_RECONCILIATION_EVIDENCE_REQUIRED';end if;
 select * into r from intelligence_requests where id=p_request for update;
 if not found or r.channel<>'admin_internal' or r.status not in ('uncertain','processing') then raise exception 'INTELLIGENCE_REQUEST_STATE';end if;
 -- A processing call may still be in flight. Never reconcile it during dispatch.
 if r.status='processing' and r.created_at>now()-interval '5 minutes' then raise exception 'INTELLIGENCE_REQUEST_PENDING';end if;
 update intelligence_supplier_usage set status=case when p_response is null then 'released' else 'consumed' end,reconciliation_note=p_note where request_id=p_request;
 update intelligence_requests set status=case when p_response is null then 'failed' else 'completed' end,response_cipher=p_response,error_code=case when p_response is null then 'INTELLIGENCE_NOT_EXECUTED' else null end where id=p_request;
 insert into maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata) values(p_actor,'intelligence.internal_reconciled','intelligence_requests',p_request,jsonb_build_object('note',p_note,'completed',p_response is not null));
end $$;
revoke all on function public.reconcile_intelligence_internal(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reconcile_intelligence_internal(uuid,uuid,text,text) to service_role;
notify pgrst,'reload schema';
