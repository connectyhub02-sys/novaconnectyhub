-- Reviewed HTTPS contracts. No purchase, recharge, agent activation or customer debit.
-- Tested against APIBrasil homologation on 2026-12-10; prepaid balance remains required.
create temporary table consultation_contract_seed(product_id text,service_code text,provider_id text,cost numeric,verified boolean) on commit drop;
insert into consultation_contract_seed values
 ('fd25566a-bc08-11ef-bacf-000c298680d9','br.utility.ddd','apibrasil_utility_ddd',0.03,false),
 ('1zac7a9-ecaf-44b7-a115-991a74111dbc','br.address.distance','apibrasil_address_distance',0.03,true),
 ('da05ccf3-0d65-43bd-9c37-d402f61d61ed','br.utility.freight','apibrasil_utility_freight',0.05,true),
 ('6ecd521d-b23d-4684-9add-c75b6d36df9f','br.address.coordinates','apibrasil_address_coordinates',0.09,true),
 ('934dc874-871d-4b01-91bd-9784c1767236','br.utility.tracking','apibrasil_utility_tracking',0.04,false),
 ('cd22dc18-4317-4a94-9ab0-2467ff8d340f','br.utility.holidays','apibrasil_utility_holidays',0.03,true),
 ('81f9be04-e083-4a48-a939-1473432e4512','br.address.postal','apibrasil_address_postal',0.79,true),
 ('5f64b619-90b4-4cdf-b965-4ebda0606034','br.address.municipality','apibrasil_address_municipality',0.07,true),
 ('b3855014-de01-11f1-98bb-bc24118aba26','br.utility.bin','apibrasil_utility_bin',0.08,true),
 ('18297681-e09d-40b0-b308-c1f3d24757e1','br.company.sintegra','apibrasil_company_sintegra',0.66,true),
 ('4f54eff9-67d2-4f83-8d92-81057206eacf','br.company.ccc','apibrasil_company_ccc',0.79,true),
 ('7a6d2cd7-9801-4a31-94ef-40510326b4d5','br.company.simples','apibrasil_company_simples',0.66,true),
 ('4062982d-ed73-4278-b1c2-c20a57f1091a','br.company.branches','apibrasil_company_branches',0.71,true),
 ('691776d7-7405-4937-9f72-0736cb989af4','br.company.basic','apibrasil_company_basic',0.35,true),
 ('5550e3e5-a7d9-47ae-8767-fc673cd0d4f4','br.company.registration','apibrasil_company_registration',0.71,true),
 ('6eb18a85-d9e4-4add-a726-bcaa3123393c','br.company.revenue','apibrasil_company_revenue',1.19,true),
 ('1c5b1b97-a157-489a-bcb2-7dbe406724fe','br.company.suframa','apibrasil_company_suframa',1.13,true);
alter table public.intelligence_service_rates add column if not exists supplier_product_id text;
insert into public.intelligence_supplier_policies(provider_id,billing_model,cost_per_request_brl)
select c.provider_id,'prepaid',coalesce(p.supplier_cost_brl,c.cost) from consultation_contract_seed c
left join intelligence_catalog_prices p on p.product_key='apibrasil:'||c.product_id
on conflict(provider_id) do nothing;
insert into public.intelligence_service_rates(service_code,credits,operational_cost_brl,target_margin_percent,provider_id,supplier_product_id)
select c.service_code,coalesce(p.sale_brl*100,ceil((s.cost_per_request_brl+coalesce(p.operational_cost_brl,.05))/(.01*.9*.38))),coalesce(p.operational_cost_brl,.05),coalesce(p.target_margin_percent,50),c.provider_id,c.product_id
from consultation_contract_seed c join intelligence_supplier_policies s using(provider_id)
left join intelligence_catalog_prices p on p.product_key='apibrasil:'||c.product_id
on conflict(service_code) do nothing;
-- Retain editable prices and operational costs; preserve history and existing entitlements.
update intelligence_supplier_policies p set enabled=c.verified,contract_approved=c.verified,
 max_daily_brl=case when c.verified then greatest(p.max_daily_brl,100) else p.max_daily_brl end,
 max_monthly_brl=case when c.verified then greatest(p.max_monthly_brl,1000) else p.max_monthly_brl end,
 connection_check=jsonb_build_object('status',case when c.verified then 'passed' else 'error' end,'checkedAt','2026-12-10T23:19:33Z','reason',case when c.verified then 'HTTPS e resposta conferidos em homologação, custo zero. Consulta real aguarda saldo no fornecedor.' else 'APIBrasil retornou HTTP 500 sem cobrança em homologação. Serviço desabilitado até normalização da fonte.' end),updated_at=clock_timestamp()
from consultation_contract_seed c where p.provider_id=c.provider_id;
insert into consultation_contract_seed values
 ('12ac7a9-ecaf-44b7-a765-99b6741f2dbc','br.vehicle.fipe','apibrasil_fipe',.06,true),
 ('18278ca2-3601-4439-8ccb-73ba662282f','br.address.ibge','apibrasil_cep',.04,true),
 ('116132f2-77cb-47e9-b818-1ef5c3222ab','br.company.apibrasil','apibrasil_cnpj',.04,true),
 ('12c405a2-ddd0-11f1-98bb-bc24118aba26','br.identity.match','apibrasil_match',.84,true);
update intelligence_service_rates r set supplier_product_id=c.product_id from consultation_contract_seed c where c.service_code=r.service_code;
-- Four existing adapters were already checked in homologation after PJ registration.
update intelligence_supplier_policies set enabled=true,contract_approved=true,max_daily_brl=greatest(max_daily_brl,100),max_monthly_brl=greatest(max_monthly_brl,1000),
 connection_check=jsonb_build_object('status','passed','checkedAt','2026-12-10T23:19:33Z','reason','Credencial PJ e contrato HTTPS conferidos em homologação sem cobrança. Execução real aguarda saldo.'),updated_at=clock_timestamp()
where provider_id in ('apibrasil_fipe','apibrasil_cep','apibrasil_cnpj','apibrasil_match');
-- Launch packs only. No retroactive changes to purchases or per-customer grants.
update billing_plans set status='active',metadata=jsonb_set(metadata,'{intelligence_service_codes}',(select jsonb_agg(service_code order by service_code) from consultation_contract_seed where verified)),updated_at=clock_timestamp()
where plan_code in ('intelligence_dados_avulso','intelligence_dados_pro','intelligence_dados_escala') and status='draft' and metadata->>'apibrasil_launch'='true';

create or replace function public.admin_sync_apibrasil_catalog(p_actor uuid,p_snapshot jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED';end if;
 if p_snapshot->>'source' is distinct from 'https://doc.apibrasil.io/apis.md' or jsonb_typeof(p_snapshot->'products') is distinct from 'array'
 or jsonb_array_length(p_snapshot->'products') not between 100 and 2000 then raise exception 'INTELLIGENCE_INVALID_CONFIGURATION';end if;
 perform pg_advisory_xact_lock(hashtextextended('apibrasil.catalog',0));
 insert into intelligence_supplier_catalogs values('apibrasil',p_snapshot,clock_timestamp()) on conflict(provider_id) do update set snapshot=excluded.snapshot,updated_at=excluded.updated_at;
 -- A changed public cost never changes the customer's price silently.
 update intelligence_supplier_policies p set enabled=false,updated_at=clock_timestamp()
 from (select provider_id provider,supplier_product_id id from intelligence_service_rates where supplier_product_id is not null) m
 where p.provider_id=m.provider and not exists(select 1 from jsonb_array_elements(p_snapshot->'products') e where e->>'id'=m.id and e->>'billing'='query' and (e->>'costBrl')::numeric<=p.cost_per_request_brl);
 insert into maintenance_audit_logs(actor_id,event_type,target_table,metadata) values(p_actor,'intelligence.apibrasil_catalog_synced','intelligence_supplier_catalogs',jsonb_build_object('count',jsonb_array_length(p_snapshot->'products')));
end $$;

notify pgrst,'reload schema';
