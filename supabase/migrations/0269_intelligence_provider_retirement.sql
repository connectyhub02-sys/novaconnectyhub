-- Keep free sources, SerpApi and APIBrasil. Preserve ledgers, results and keys.
update public.intelligence_supplier_policies
set enabled=false,contract_approved=false,updated_at=now()
where provider_id in ('bigdatacorp','twilio_line','twilio_identity','zerobounce','serpro_cpf');

-- Future offers only. Paid contracts, entitlements and invoice snapshots are untouched.
update public.billing_plans p
set metadata=jsonb_set(p.metadata,'{intelligence_service_codes}',
 (select coalesce(jsonb_agg(code order by ord),'[]'::jsonb)
  from jsonb_array_elements_text(p.metadata->'intelligence_service_codes') with ordinality as x(code,ord)
  where code not in ('br.phone.carrier','br.phone.identity_match','email.deliverability','br.cpf.registration','br.person.lookup','br.contact.phone_or_email','br.person.financial_indicators'))),updated_at=now()
where p.plan_code like 'intelligence_%' and p.status<>'archived'
 and p.metadata->'intelligence_service_codes' ?| array['br.phone.carrier','br.phone.identity_match','email.deliverability','br.cpf.registration','br.person.lookup','br.contact.phone_or_email','br.person.financial_indicators'];

create function public.guard_retired_intelligence_provider() returns trigger
language plpgsql set search_path=public as $$
begin
 if new.provider_id in ('bigdatacorp','twilio_line','twilio_identity','zerobounce','serpro_cpf') then
  if tg_table_name='intelligence_supplier_usage' then raise exception 'INTELLIGENCE_PROVIDER_RETIRED';end if;
  if new.enabled or new.contract_approved then raise exception 'INTELLIGENCE_PROVIDER_RETIRED';end if;
 end if;
 return new;
end $$;
create trigger guard_retired_intelligence_policy before insert or update on public.intelligence_supplier_policies
for each row execute function public.guard_retired_intelligence_provider();
create trigger guard_retired_intelligence_usage before insert on public.intelligence_supplier_usage
for each row execute function public.guard_retired_intelligence_provider();

create function public.guard_retired_intelligence_plan() returns trigger
language plpgsql set search_path=public as $$
begin
 if new.plan_code like 'intelligence_%' and new.status<>'archived'
 and new.metadata->'intelligence_service_codes' ?| array['br.phone.carrier','br.phone.identity_match','email.deliverability','br.cpf.registration','br.person.lookup','br.contact.phone_or_email','br.person.financial_indicators']
 then raise exception 'INTELLIGENCE_SERVICE_RETIRED';end if;
 return new;
end $$;
create trigger guard_retired_intelligence_plan before insert or update of metadata,status on public.billing_plans
for each row execute function public.guard_retired_intelligence_plan();
notify pgrst,'reload schema';
