-- Enable only no-key, free sources for point lookups. Paid providers and sales stay disabled.
insert into public.intelligence_supplier_policies(provider_id,billing_model,enabled,contract_approved,cost_per_request_brl,max_daily_brl,max_monthly_brl,auto_replenish)
values ('viacep','external_free',true,true,0,0,0,false)
on conflict(provider_id) do nothing;
update public.intelligence_supplier_policies set billing_model='external_free',enabled=true,contract_approved=true,cost_per_request_brl=0,max_daily_brl=0,max_monthly_brl=0,auto_replenish=false where provider_id in ('viacep','brasilapi');
update public.intelligence_supplier_policies set enabled=false,auto_replenish=false where provider_id in ('bigdatacorp','serpapi');
update public.billing_plans set status='draft' where plan_code like 'intelligence_%';
