-- Bing grants are isolated by organization. Tokens never appear in browser-readable rows.
create table public.bing_connections (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  status text not null default 'disconnected' check(status in ('connected','disconnected')),
  encrypted_tokens text,
  expires_at timestamptz,
  site_url text,
  revision uuid not null default gen_random_uuid(),
  pending_state_hash text,
  refresh_lease uuid,
  refresh_until timestamptz,
  connected_by uuid references auth.users(id) on delete set null,
  connected_at timestamptz,
  updated_at timestamptz not null default now()
);
create table public.bing_oauth_attempts (
  state_hash text primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  shell text not null check(shell in ('admin','client')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);
alter table public.bing_connections enable row level security;
alter table public.bing_oauth_attempts enable row level security;
revoke all on public.bing_connections, public.bing_oauth_attempts from public, anon, authenticated;
grant all on public.bing_connections, public.bing_oauth_attempts to service_role;

-- One lease across workers prevents concurrent refresh-token rotation. Revision
-- changes on reconnect/disconnect also prevent an old refresh restoring access.
create function public.claim_bing_refresh(p_organization_id uuid, p_revision uuid, p_lease uuid)
returns boolean language plpgsql security definer set search_path=public as $$
begin
  update public.bing_connections set refresh_lease=p_lease, refresh_until=now()+interval '45 seconds'
  where organization_id=p_organization_id and revision=p_revision and status='connected'
    and (refresh_until is null or refresh_until < now());
  return found;
end;
$$;
revoke all on function public.claim_bing_refresh(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_bing_refresh(uuid,uuid,uuid) to service_role;
