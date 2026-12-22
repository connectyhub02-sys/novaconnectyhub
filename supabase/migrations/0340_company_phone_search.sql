-- New purchases only. Do not change historical terms, credits or agents' settings.
insert into public.intelligence_service_rates(service_code,credits,legacy_grant_eligible)
values ('local.phone.companies',97,false) on conflict (service_code) do nothing;

update public.billing_plans
set metadata=jsonb_set(metadata,'{intelligence_service_codes}',
    (metadata->'intelligence_service_codes') || '["local.phone.companies"]'::jsonb),
    updated_at=clock_timestamp()
where offer_kind='product' and status='active' and plan_code like 'intelligence\_%' escape '\'
 and jsonb_typeof(metadata->'intelligence_service_codes')='array'
 and not (metadata->'intelligence_service_codes' ? 'local.phone.companies');
