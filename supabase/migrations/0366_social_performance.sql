begin;
-- Daily numbers of each connected profile, as the network reports them. A number the network did not give stays absent, never zero.
create table public.social_account_days (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('facebook','instagram','youtube','tiktok','threads','x','linkedin')),
 account_id text not null check(length(account_id) between 1 and 200), day date not null,
 -- Disconnecting a profile takes its numbers away with it.
 connection_id uuid references public.social_connections(id) on delete cascade,
 integration_id uuid references public.organization_integrations(id) on delete cascade,
 metrics jsonb not null default '{}' check(jsonb_typeof(metrics)='object'), followers bigint check(followers>=0),
 collected_at timestamptz not null default now(),
 primary key(organization_id,network,account_id,day),
 check(((network in ('facebook','instagram')) and integration_id is not null and connection_id is null)
    or ((network not in ('facebook','instagram')) and connection_id is not null and integration_id is null))
);
create index social_account_days_connection on public.social_account_days(connection_id) where connection_id is not null;
create index social_account_days_integration on public.social_account_days(integration_id) where integration_id is not null;

create table public.social_stats_state (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('facebook','instagram','youtube','tiktok','threads','x','linkedin')),
 account_id text not null check(length(account_id) between 1 and 200),
 connection_id uuid references public.social_connections(id) on delete cascade,
 integration_id uuid references public.organization_integrations(id) on delete cascade,
 -- How far back the daily history was already read, and when the recent days were read last.
 history_from date, history_done boolean not null default false, days_at timestamptz,
 followers bigint check(followers>=0), audience jsonb not null default '{}', retention jsonb not null default '[]', extras_at timestamptz,
 completed_at timestamptz, next_at timestamptz not null default now(), failures integer not null default 0, error text check(length(error)<=300),
 lease_id uuid, lease_until timestamptz, created_at timestamptz not null default now(),
 primary key(organization_id,network,account_id)
);
create index social_stats_state_due on public.social_stats_state(next_at);

-- The totals of each publication live beside its copy and leave with it.
alter table public.social_remote_posts add column stats jsonb check(stats is null or jsonb_typeof(stats)='object'), add column stats_at timestamptz;

alter table public.social_account_days enable row level security;
alter table public.social_stats_state enable row level security;
revoke all on public.social_account_days,public.social_stats_state from public,anon,authenticated;
grant all on public.social_account_days,public.social_stats_state to service_role;

create function public.claim_social_stats(p_org uuid,p_network text,p_account text,p_lease uuid) returns setof public.social_stats_state
language sql security definer set search_path=public as $$
 update social_stats_state set lease_id=p_lease,lease_until=now()+interval '4 minutes'
 where organization_id=p_org and network=p_network and account_id=p_account and (lease_until is null or lease_until<now()) returning *;
$$;
revoke all on function public.claim_social_stats(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.claim_social_stats(uuid,text,text,uuid) to service_role;
commit;
