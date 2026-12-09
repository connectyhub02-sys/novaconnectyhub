-- Metadata is not executable. No existing entitlements, balances or live flags change.
create table public.intelligence_supplier_catalogs (
 provider_id text primary key check(provider_id='apibrasil'),snapshot jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.intelligence_supplier_catalogs enable row level security;
revoke all on public.intelligence_supplier_catalogs from public,anon,authenticated;
grant all on public.intelligence_supplier_catalogs to service_role;

create function public.admin_sync_apibrasil_catalog(p_actor uuid,p_snapshot jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED';end if;
 if p_snapshot->>'source' is distinct from 'https://doc.apibrasil.io/apis.md' or jsonb_typeof(p_snapshot->'products') is distinct from 'array'
 or jsonb_array_length(p_snapshot->'products') not between 100 and 2000 then raise exception 'INTELLIGENCE_INVALID_CONFIGURATION';end if;
 perform pg_advisory_xact_lock(hashtextextended('apibrasil.catalog',0));
 insert into intelligence_supplier_catalogs values('apibrasil',p_snapshot,clock_timestamp()) on conflict(provider_id) do update set snapshot=excluded.snapshot,updated_at=excluded.updated_at;
 -- A changed public cost never changes the customer's price silently.
 update intelligence_supplier_policies p set enabled=false,updated_at=clock_timestamp()
 from (values ('apibrasil_fipe','12ac7a9-ecaf-44b7-a765-99b6741f2dbc'),('apibrasil_cep','18278ca2-3601-4439-8ccb-73ba662282f'),('apibrasil_cnpj','116132f2-77cb-47e9-b818-1ef5c3222ab'),('apibrasil_match','12c405a2-ddd0-11f1-98bb-bc24118aba26')) m(provider,id)
 where p.provider_id=m.provider and not exists(select 1 from jsonb_array_elements(p_snapshot->'products') e where e->>'id'=m.id and e->>'billing'='query' and (e->>'costBrl')::numeric<=p.cost_per_request_brl);
 insert into maintenance_audit_logs(actor_id,event_type,target_table,metadata) values(p_actor,'intelligence.apibrasil_catalog_synced','intelligence_supplier_catalogs',jsonb_build_object('count',jsonb_array_length(p_snapshot->'products')));
end $$;
revoke all on function public.admin_sync_apibrasil_catalog(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_sync_apibrasil_catalog(uuid,jsonb) to service_role;

insert into public.intelligence_supplier_policies(provider_id,billing_model,cost_per_request_brl) values
 ('apibrasil_fipe','prepaid',.06),('apibrasil_cep','prepaid',.04),('apibrasil_cnpj','prepaid',.04),('apibrasil_match','prepaid',.84);
insert into public.intelligence_service_rates(service_code,credits,operational_cost_brl,target_margin_percent,provider_id) values
 ('br.vehicle.fipe',33,.05,50,'apibrasil_fipe'),('br.address.ibge',27,.05,50,'apibrasil_cep'),
 ('br.company.apibrasil',27,.05,50,'apibrasil_cnpj'),('br.identity.match',261,.05,50,'apibrasil_match');

-- Keep at least 50% contribution after a 12% reserve and the largest 10% discount.
-- Assumptions are estimates, not accounting profit guarantees. Reject loss-making edits.
create function public.guard_apibrasil_margin() returns trigger
language plpgsql security definer set search_path=public as $$
declare cost numeric; minimum_credits numeric; op numeric;
begin
 if TG_TABLE_NAME='intelligence_service_rates' and new.provider_id like 'apibrasil_%' then
  select cost_per_request_brl into cost from intelligence_supplier_policies where provider_id=new.provider_id;
  if new.operational_cost_brl is null or cost is null then raise exception 'APIBRASIL_COST_REQUIRED';end if;
  minimum_credits:=ceil((cost+new.operational_cost_brl)/(.01*.9*.38));
  if new.credits<minimum_credits then raise exception 'APIBRASIL_MARGIN_TOO_LOW';end if;
 elsif TG_TABLE_NAME='intelligence_supplier_policies' and new.provider_id like 'apibrasil_%' then
  select operational_cost_brl,credits into op,minimum_credits from intelligence_service_rates where provider_id=new.provider_id;
  if new.enabled and (new.cost_per_request_brl is null or op is null or minimum_credits<ceil((new.cost_per_request_brl+op)/(.01*.9*.38))) then raise exception 'APIBRASIL_REPRICE_BEFORE_ENABLEMENT';end if;
 end if;
 return new;
end $$;
revoke all on function public.guard_apibrasil_margin() from public,anon,authenticated;
create trigger guard_apibrasil_rate before insert or update on public.intelligence_service_rates for each row execute function public.guard_apibrasil_margin();
create trigger guard_apibrasil_supplier before update on public.intelligence_supplier_policies for each row execute function public.guard_apibrasil_margin();

create function public.guard_apibrasil_package() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.plan_code like 'intelligence_%' and exists(select 1 from intelligence_service_rates r where r.provider_id like 'apibrasil_%' and new.metadata->'intelligence_service_codes' ? r.service_code) then
  if new.included_credits<=0 or new.monthly_price_brl/new.included_credits<.01 or coalesce((new.metadata->>'intelligence_discount_percent')::numeric,0)>10 then raise exception 'APIBRASIL_PACKAGE_MARGIN_TOO_LOW';end if;
 end if;
 return new;
end $$;
revoke all on function public.guard_apibrasil_package() from public,anon,authenticated;
create trigger guard_apibrasil_package before insert or update on public.billing_plans for each row execute function public.guard_apibrasil_package();

-- Stop future calls if the confirmed supplier cost exceeds the reserved estimate.
create function public.guard_apibrasil_cost_variance() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.provider_id like 'apibrasil_%' and new.actual_cost_brl>new.estimated_cost_brl then
  update intelligence_supplier_policies set enabled=false,updated_at=clock_timestamp() where provider_id=new.provider_id;
 end if;
 return new;
end $$;
revoke all on function public.guard_apibrasil_cost_variance() from public,anon,authenticated;
create trigger guard_apibrasil_cost_variance after update of actual_cost_brl on public.intelligence_supplier_usage for each row execute function public.guard_apibrasil_cost_variance();

insert into public.billing_plans(plan_code,name,short_description,status,monthly_price_brl,included_credits,offer_kind,billing_cycle,billing_interval,sort_order,metadata)
select code,name,description,'draft',price,credits,'product',cycle,'month',ordering,
 jsonb_build_object('intelligence_discount_percent',discount,'intelligence_service_codes',jsonb_build_array('br.vehicle.fipe','br.address.ibge','br.company.apibrasil','br.identity.match'),'apibrasil_launch',true)
from (values
 ('intelligence_dados_avulso','Dados · Recarga','Créditos avulsos para os serviços selecionados de dados e conferência.',49,4900,'one_time',0,40),
 ('intelligence_dados_pro','Dados · Profissional','Saldo mensal para painel, API e agentes; 5% de desconto nos serviços elegíveis.',199,19900,'recurring',5,41),
 ('intelligence_dados_escala','Dados · Escala','Saldo mensal para maior consumo; 10% de desconto nos serviços elegíveis.',499,49900,'recurring',10,42)
) p(code,name,description,price,credits,cycle,discount,ordering);
notify pgrst,'reload schema';
