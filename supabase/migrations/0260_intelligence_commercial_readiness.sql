-- Private source snapshots, separated by customer. This migration does not activate offers.
create table public.intelligence_source_cache (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 cache_key text not null,
 response_cipher text not null,
 checked_at timestamptz not null,
 expires_at timestamptz not null,
 primary key(organization_id, cache_key)
);
create index intelligence_source_cache_expiry on public.intelligence_source_cache(expires_at);
alter table public.intelligence_source_cache enable row level security;
revoke all on public.intelligence_source_cache from public, anon, authenticated;
grant all on public.intelligence_source_cache to service_role;

-- Shared supplier limits across panel, API, agents and application processes.
alter table public.intelligence_supplier_policies
 add column max_hourly_requests integer not null default 60 check (max_hourly_requests > 0),
 add column max_monthly_requests integer check (max_monthly_requests > 0);
create or replace function public.reserve_intelligence_supplier(p_request uuid,p_provider text) returns void language plpgsql security definer set search_path=public as $$
declare p intelligence_supplier_policies;d numeric;m numeric;begin
 select * into p from intelligence_supplier_policies where provider_id=p_provider for update;
 if not found or not p.enabled or not p.contract_approved or p.cost_per_request_brl is null then raise exception 'INTELLIGENCE_PROVIDER_NOT_ENABLED';end if;
 if exists(select 1 from intelligence_supplier_usage where request_id=p_request) then return;end if;
 select coalesce(sum(estimated_cost_brl) filter(where created_at>=date_trunc('day',now())),0),coalesce(sum(estimated_cost_brl),0)
 into d,m from intelligence_supplier_usage where provider_id=p_provider and status<>'released' and created_at>=date_trunc('month',now());
 if (select count(*) from intelligence_supplier_usage where provider_id=p_provider and status in ('reserved','uncertain') and created_at>now()-interval '1 minute')>=5 or (select count(*) from intelligence_supplier_usage where provider_id=p_provider and created_at>now()-interval '1 minute')>=60 then raise exception 'INTELLIGENCE_SUPPLIER_RATE_LIMIT';end if;
 if (select count(*) from intelligence_supplier_usage where provider_id=p_provider and status='uncertain' and created_at>now()-interval '10 minutes')>=5 then raise exception 'INTELLIGENCE_SUPPLIER_CIRCUIT_OPEN';end if;
 if (select count(*) from intelligence_supplier_usage where provider_id=p_provider and status<>'released' and created_at>now()-interval '1 hour')>=p.max_hourly_requests then raise exception 'INTELLIGENCE_SUPPLIER_RATE_LIMIT';end if;
 if p.max_monthly_requests is not null and (select count(*) from intelligence_supplier_usage where provider_id=p_provider and status<>'released' and created_at>=date_trunc('month',now()))>=p.max_monthly_requests then raise exception 'INTELLIGENCE_SUPPLIER_QUOTA_EXHAUSTED';end if;
 if d+p.cost_per_request_brl>p.max_daily_brl or m+p.cost_per_request_brl>p.max_monthly_brl then raise exception 'INTELLIGENCE_SUPPLIER_BUDGET';end if;
 insert into intelligence_supplier_usage(request_id,provider_id,estimated_cost_brl) values(p_request,p_provider,p.cost_per_request_brl);
end $$;
