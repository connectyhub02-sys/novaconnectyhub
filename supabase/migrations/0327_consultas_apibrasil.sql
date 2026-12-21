-- Public prices and fixed homologated read operations, 2026-12-21.
-- Only future purchases of the launch packs receive the expanded list.
create temporary table expanded_queries(product_id text primary key, code text unique, provider text unique, cost numeric) on commit drop;
insert into expanded_queries values
  ('1385bd1c-dbdb-4b33-8237-af89c1447383','br.company.sicaf','apibrasil_company_sicaf',0.64),
  ('a84f7566-75a8-4ecc-955d-d151ec964014','br.company.federal_certificate','apibrasil_company_federal_certificate',1.92),
  ('ba15g539-bf4d-4z7f-1fc4-bb88f171a1a','br.company.joint_certificate','apibrasil_company_joint_certificate',0.72),
  ('12d4e-7eb92-44a4da-9fc72d-7ce4681a','br.company.state_certificate','apibrasil_company_state_certificate',1.8),
  ('6637c-4540af-748afa2-abfc0-13a8d41a','br.company.consolidated','apibrasil_company_consolidated',3.6),
  ('10846c30-1c6c-4d6f-8467-5863404c1fed','br.company.fgts_status','apibrasil_company_fgts_status',1.5),
  ('97264bb1-0a5d-4ad8-be1f-865c8b7b79cb','br.company.fgts','apibrasil_company_fgts',0.95),
  ('3ca5884c-b5aa-4a25-bc6e-cab8a5900d60','br.company.tax_status','apibrasil_company_tax_status',1.52),
  ('9f871d6b-5d9c-4fb2-b8cb-89129e047a08','br.company.state_registry','apibrasil_company_state_registry',0.64),
  ('fbc3892d-ba20-4c18-9d19-2d4f97576e0d','br.company.registry','apibrasil_company_registry',0.95),
  ('776132f2-77cb-47e9-b818-1ef5c322bcb6','br.company.search','apibrasil_company_search',1.6),
  ('344f7970-616c-445c-9a87-ac0dcc3d152b','br.company.registration_summary','apibrasil_company_registration_summary',2.2),
  ('d44b798d-b54d-48e9-a953-e4e3b79ea1fc','br.company.registry_simples','apibrasil_company_registry_simples',6.35),
  ('9a8a4269-dd7e-11f1-98bb-bc24118aba26','br.company.activity','apibrasil_company_activity',2.84),
  ('98b0a367-dd7e-11f1-98bb-bc24118aba26','br.company.headquarters','apibrasil_company_headquarters',4.33),
  ('961c0e3f-9fac-4f67-a99b-e45f206df7a1','br.company.simei','apibrasil_company_simei',0.95),
  ('978d242a-dd7e-11f1-98bb-bc24118aba26','br.company.profile','apibrasil_company_profile',15.7),
  ('98789062-dd7e-11f1-98bb-bc24118aba26','br.company.simples_status','apibrasil_company_simples_status',1.9),
  ('98412e85-dd7e-11f1-98bb-bc24118aba26','br.company.state_status','apibrasil_company_state_status',1.41),
  ('4fa00554-de4d-11f1-98bb-bc24118aba26','br.area.demographics','apibrasil_area_demographics',0.44),
  ('4fd44b80-de4d-11f1-98bb-bc24118aba26','br.area.food','apibrasil_area_food',0.13),
  ('500afa1b-de4d-11f1-98bb-bc24118aba26','br.area.health','apibrasil_area_health',0.13),
  ('5074c0e5-de4d-11f1-98bb-bc24118aba26','br.area.consumption','apibrasil_area_consumption',0.13),
  ('50c6b7a7-de4d-11f1-98bb-bc24118aba26','br.area.expenses','apibrasil_area_expenses',0.13),
  ('5118005f-de4d-11f1-98bb-bc24118aba26','br.area.education','apibrasil_area_education',0.13),
  ('1499fcb4-de5b-11f1-98bb-bc24118aba26','br.area.housing','apibrasil_area_housing',0.13),
  ('514bb2c1-de4d-11f1-98bb-bc24118aba26','br.area.other','apibrasil_area_other',0.13),
  ('518552e7-de4d-11f1-98bb-bc24118aba26','br.area.culture','apibrasil_area_culture',0.13),
  ('14c9f48b-de5b-11f1-98bb-bc24118aba26','br.area.services','apibrasil_area_services',0.13),
  ('51ba689b-de4d-11f1-98bb-bc24118aba26','br.area.transport','apibrasil_area_transport',0.13),
  ('51f01970-de4d-11f1-98bb-bc24118aba26','br.area.clothing','apibrasil_area_clothing',0.13),
  ('5225f242-de4d-11f1-98bb-bc24118aba26','br.area.economy','apibrasil_area_economy',0.44),
  ('525bcd2f-de4d-11f1-98bb-bc24118aba26','br.area.infrastructure','apibrasil_area_infrastructure',0.24),
  ('529077f3-de4d-11f1-98bb-bc24118aba26','br.area.health_prices','apibrasil_area_health_prices',0.24),
  ('15553e8e-de5b-11f1-98bb-bc24118aba26','br.area.competition','apibrasil_area_competition',0.44),
  ('bea49bc8-4a08-4d56-af4e-5bcc95de3020','br.vehicle.basic','apibrasil_vehicle_basic',0.14),
  ('372a1c86-65ae-48a8-bc4b-9bd16635ab8b','br.vehicle.spec_fipe','apibrasil_vehicle_spec_fipe',0.6),
  ('316e4578-3212-48db-9170-5a37ae855166','br.vehicle.version','apibrasil_vehicle_version',0.08),
  ('31f7652d-3f48-489d-b8f9-75b0c78ab85b','br.vehicle.simple','apibrasil_vehicle_simple',0.02),
  ('2056e4571-3211-b8db-1170-5a37ae855','br.vehicle.vin','apibrasil_vehicle_vin',0.08),
  ('e0b9a225-4ee3-4f9b-9377-dea943ad2587','br.vehicle.decoder','apibrasil_vehicle_decoder',5.25),
  ('b22gf539-bf4d-4z7f-8fc4-ba88f171as4b','br.vehicle.specification','apibrasil_vehicle_specification',2.98),
  ('9060566c-debd-11f1-98bb-bc24118aba26','br.vehicle.spec_plate','apibrasil_vehicle_spec_plate',4.09),
  ('a20asj1a94-ecaf-21b7-a765-12a56aa66','br.vehicle.plate','apibrasil_vehicle_plate',2.5),
  ('s1ac7a9-ecaf-44b7-a115-99b6741112a','br.vehicle.price','apibrasil_vehicle_price',0.1),
  ('b5b42e9f-46c3-4713-aa72-c6df3c189059','br.phone.operator','apibrasil_phone_operator',0.04);

insert into public.intelligence_supplier_policies
(provider_id,billing_model,cost_per_request_brl,enabled,contract_approved,max_daily_brl,max_monthly_brl,connection_check)
select provider,'prepaid',cost,true,true,100,1000,jsonb_build_object(
  'status','passed','checkedAt','2026-12-21T14:42:47Z','reason',
  case when code='br.phone.operator' then 'Operadora conferida com retorno real. O histórico pode demorar mais de 30 segundos.'
       else 'Resposta de homologação conferida sem cobrança. Validação paga pendente.' end)
from expanded_queries on conflict(provider_id) do nothing;

insert into public.intelligence_service_rates
(service_code,credits,operational_cost_brl,target_margin_percent,provider_id,supplier_product_id)
select e.code, coalesce(p.sale_brl*100,ceil((e.cost+coalesce(p.operational_cost_brl,.05))/(.01*.9*.38))),
       coalesce(p.operational_cost_brl,.05),coalesce(p.target_margin_percent,50),e.provider,e.product_id
from expanded_queries e left join public.intelligence_catalog_prices p on p.product_key='apibrasil:'||e.product_id
on conflict(service_code) do nothing;

update public.billing_plans b
set metadata=jsonb_set(b.metadata,'{intelligence_service_codes}',b.metadata->'intelligence_service_codes' ||
  (select jsonb_agg(e.code order by e.code) from expanded_queries e
    where not ((b.metadata->'intelligence_service_codes') ? e.code))),
  updated_at=clock_timestamp()
where plan_code in ('intelligence_dados_avulso','intelligence_dados_pro','intelligence_dados_escala')
  and status='active' and metadata->>'apibrasil_launch'='true'
  and jsonb_typeof(b.metadata->'intelligence_service_codes')='array'
  and exists (select 1 from expanded_queries e where not ((b.metadata->'intelligence_service_codes') ? e.code));
notify pgrst,'reload schema';
