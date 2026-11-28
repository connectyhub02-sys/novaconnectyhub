-- Tenant-scoped configuration and delivery receipts. No Google secrets in these tables.
create table public.google_service_connections (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 service text not null check (service in ('merchant','adsense','tagmanager')),
 account_path text,
 config jsonb not null default '{}'::jsonb,
 automatic boolean not null default false,
 last_result jsonb not null default '{}'::jsonb,
 last_run_at timestamptz,
 updated_by uuid,
 updated_at timestamptz not null default now(),
 lease_id uuid,
 lease_until timestamptz,
 primary key (organization_id, service)
);
create table public.google_merchant_products (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 item_id uuid not null,
 account_path text not null,
 data_source text not null,
 input_name text not null,
 content_hash text not null,
 synced_at timestamptz not null default now(),
 primary key (organization_id, item_id)
);
alter table public.google_service_connections enable row level security;
alter table public.google_merchant_products enable row level security;
revoke all on public.google_service_connections, public.google_merchant_products from anon, authenticated;
grant all on public.google_service_connections, public.google_merchant_products to service_role;
create index google_services_due on public.google_service_connections(last_run_at nulls first) where automatic;
create function public.claim_google_service(p_org uuid, p_service text, p_lease uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
 insert into google_service_connections(organization_id,service) values(p_org,p_service) on conflict do nothing;
 update google_service_connections set lease_id=p_lease, lease_until=now()+interval '10 minutes'
 where organization_id=p_org and service=p_service and (lease_until is null or lease_until < now());
 return found;
end $$;
revoke all on function public.claim_google_service(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.claim_google_service(uuid,text,uuid) to service_role;
