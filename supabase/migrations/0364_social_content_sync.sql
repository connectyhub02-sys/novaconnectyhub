begin;
-- What each connected profile has published, kept so the panel opens at once and new posts made outside it are found.
create table public.social_remote_posts (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('facebook','instagram','youtube','tiktok','threads','x','linkedin')),
 account_id text not null check(length(account_id) between 1 and 200), external_id text not null check(length(external_id) between 1 and 200),
 -- Disconnecting a profile takes its copy away with it; connecting again reads everything again.
 connection_id uuid references public.social_connections(id) on delete cascade,
 integration_id uuid references public.organization_integrations(id) on delete cascade,
 title text not null default '', caption text not null default '', posted_at timestamptz not null, permalink text,
 media jsonb not null default '[]' check(jsonb_typeof(media)='array'), comments_count integer,
 first_seen_at timestamptz not null default now(), last_seen_at timestamptz not null default now(),
 missed integer not null default 0, removed_at timestamptz,
 primary key(organization_id,network,account_id,external_id),
 check(((network in ('facebook','instagram')) and integration_id is not null and connection_id is null)
    or ((network not in ('facebook','instagram')) and connection_id is not null and integration_id is null))
);
create index social_remote_posts_recent on public.social_remote_posts(organization_id,network,account_id,posted_at desc);
create index social_remote_posts_connection on public.social_remote_posts(connection_id) where connection_id is not null;
create index social_remote_posts_integration on public.social_remote_posts(integration_id) where integration_id is not null;

create table public.social_sync_state (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('facebook','instagram','youtube','tiktok','threads','x','linkedin')),
 account_id text not null check(length(account_id) between 1 and 200),
 connection_id uuid references public.social_connections(id) on delete cascade,
 integration_id uuid references public.organization_integrations(id) on delete cascade,
 mode text not null default 'full' check(mode in ('full','recent')),
 cursor text not null default '', scan_started_at timestamptz, pages integer not null default 0,
 completed_at timestamptz, full_at timestamptz, next_at timestamptz not null default now(),
 failures integer not null default 0, error text check(length(error)<=300),
 lease_id uuid, lease_until timestamptz, created_at timestamptz not null default now(),
 primary key(organization_id,network,account_id)
);
create index social_sync_state_due on public.social_sync_state(next_at);
alter table public.social_remote_posts enable row level security;
alter table public.social_sync_state enable row level security;
revoke all on public.social_remote_posts,public.social_sync_state from public,anon,authenticated;
grant all on public.social_remote_posts,public.social_sync_state to service_role;

-- One reader per profile at a time.
create function public.claim_social_sync(p_org uuid,p_network text,p_account text,p_lease uuid) returns setof public.social_sync_state
language sql security definer set search_path=public as $$
 update social_sync_state set lease_id=p_lease,lease_until=now()+interval '4 minutes'
 where organization_id=p_org and network=p_network and account_id=p_account and (lease_until is null or lease_until<now()) returning *;
$$;

-- A post counts as gone only after two complete readings in a row did not bring it, and only inside the range they covered.
create function public.close_social_sync_scan(p_org uuid,p_network text,p_account text,p_started timestamptz) returns integer
language plpgsql security definer set search_path=public as $$
declare oldest timestamptz; missing integer;
begin
 select min(posted_at) into oldest from social_remote_posts where organization_id=p_org and network=p_network and account_id=p_account and last_seen_at>=p_started;
 if oldest is null then return 0; end if;
 update social_remote_posts set missed=missed+1,removed_at=case when missed>=1 then coalesce(removed_at,now()) end
 where organization_id=p_org and network=p_network and account_id=p_account and last_seen_at<p_started and posted_at>=oldest and removed_at is null;
 get diagnostics missing=row_count;
 return missing;
end $$;
revoke all on function public.claim_social_sync(uuid,text,text,uuid),public.close_social_sync_scan(uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.claim_social_sync(uuid,text,text,uuid),public.close_social_sync_scan(uuid,text,text,timestamptz) to service_role;
commit;
