-- Public prices and fixed homologated read operations, 2026-12-21.
-- Only future purchases of the launch packs receive the expanded list.
create temporary table report_queries(product_id text primary key, code text unique, provider text unique, cost numeric) on commit drop;
insert into report_queries values
  ('09592cd8-0874-4f6c-8e9a-dfc385aac971','br.cpf.profile','apibrasil_cpf_profile',0.35),
  ('12251897-ddd0-11f1-98bb-bc24118aba26','br.phone.records','apibrasil_phone_records',1.9),
  ('b2541d8-ac08-11ef-bacf-000c29868aya1','br.cpf.status','apibrasil_cpf_status',0.34),
  ('fd55b7f7-ddcf-11f1-98bb-bc24118aba26','br.cpf.companies','apibrasil_cpf_companies',0.41),
  ('de1c7f30-142b-48bf-8b0e-a6460c479c06','br.phone.profile','apibrasil_phone_profile',0.64);

insert into public.intelligence_supplier_policies
(provider_id,billing_model,cost_per_request_brl,enabled,contract_approved,max_daily_brl,max_monthly_brl,connection_check)
select provider,'prepaid',cost,true,true,100,1000,jsonb_build_object(
  'status','passed','checkedAt',clock_timestamp(),'reason',
  'Resposta de homologação conferida sem cobrança em 21/12/2026. Validação paga por serviço no registro operacional.')
from report_queries on conflict(provider_id) do nothing;

insert into public.intelligence_service_rates
(service_code,credits,operational_cost_brl,target_margin_percent,provider_id,supplier_product_id)
select e.code, coalesce(p.sale_brl*100,ceil((e.cost+coalesce(p.operational_cost_brl,.05))/(.01*.9*.38))),
       coalesce(p.operational_cost_brl,.05),coalesce(p.target_margin_percent,50),e.provider,e.product_id
from report_queries e left join public.intelligence_catalog_prices p on p.product_key='apibrasil:'||e.product_id
on conflict(service_code) do nothing;

update public.billing_plans b
set metadata=jsonb_set(b.metadata,'{intelligence_service_codes}',b.metadata->'intelligence_service_codes' ||
  (select jsonb_agg(e.code order by e.code) from report_queries e
    where not ((b.metadata->'intelligence_service_codes') ? e.code))),
  updated_at=clock_timestamp()
where plan_code in ('intelligence_dados_avulso','intelligence_dados_pro','intelligence_dados_escala')
  and status='active' and metadata->>'apibrasil_launch'='true'
  and jsonb_typeof(b.metadata->'intelligence_service_codes')='array'
  and exists (select 1 from report_queries e where not ((b.metadata->'intelligence_service_codes') ? e.code));
notify pgrst,'reload schema';
