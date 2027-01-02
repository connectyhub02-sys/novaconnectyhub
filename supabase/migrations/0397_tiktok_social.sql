begin;
set local lock_timeout='4s';
-- The TikTok account of each company, authorized by its owner at TikTok (TikTok Social MCP). It reads and answers comments and reads numbers.
create table public.tiktok_social_connections (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null unique references public.organizations(id) on delete cascade,
 status text not null default 'disconnected' check(status in ('disconnected','connected','reconnect')),
 encrypted_tokens text, expires_at timestamptz, scopes text[] not null default '{}',
 account_id text check(length(account_id) between 1 and 200), account_name text check(length(account_name)<=200),
 connected_by uuid, connected_at timestamptz,
 -- One authorization at a time. Only the hash of the state is kept; the browser cookie holds the other half.
 state_hash text, encrypted_verifier text, state_user uuid, state_shell text check(state_shell in ('client','admin')), state_expires_at timestamptz,
 -- TikTok may replace the renewal key when it is used: one renewal at a time.
 renewing_until timestamptz, updated_at timestamptz not null default now(),
 check(status<>'connected' or (encrypted_tokens is not null and account_id is not null and expires_at is not null))
);
create unique index tiktok_social_connections_state on public.tiktok_social_connections(state_hash) where state_hash is not null;
-- TikTok registers our application once for each return address. It gives a public number, not a secret.
create table public.tiktok_social_apps (
 redirect_uri text primary key check(length(redirect_uri)<=500), client_id text not null check(length(client_id) between 1 and 500), created_at timestamptz not null default now()
);
alter table public.tiktok_social_connections enable row level security;
alter table public.tiktok_social_apps enable row level security;
revoke all on public.tiktok_social_connections,public.tiktok_social_apps from public,anon,authenticated;
grant all on public.tiktok_social_connections,public.tiktok_social_apps to service_role;

-- TikTok enters the same comments of YouTube and Threads, tied to its own connection.
alter table public.social_comment_settings drop constraint social_comment_settings_network_check, add constraint social_comment_settings_network_check check(network in ('youtube','threads','tiktok')),
 alter column connection_id drop not null, add column tiktok_connection_id uuid references public.tiktok_social_connections(id) on delete cascade,
 add constraint social_comment_settings_link check((network='tiktok')=(tiktok_connection_id is not null) and (network='tiktok')=(connection_id is null));
alter table public.social_comments drop constraint social_comments_network_check, add constraint social_comments_network_check check(network in ('youtube','threads','tiktok')),
 alter column connection_id drop not null, add column tiktok_connection_id uuid references public.tiktok_social_connections(id) on delete cascade,
 add column liked boolean not null default false, add column hidden boolean not null default false,
 add constraint social_comments_link check((network='tiktok')=(tiktok_connection_id is not null) and (network='tiktok')=(connection_id is null));
create index social_comment_settings_tiktok on public.social_comment_settings(tiktok_connection_id) where tiktok_connection_id is not null;
create index social_comments_tiktok on public.social_comments(tiktok_connection_id) where tiktok_connection_id is not null;
alter table public.social_post_comments drop constraint social_post_comments_network_check, add constraint social_post_comments_network_check check(network in ('instagram','facebook','youtube','threads','tiktok'));
alter table public.social_comment_promises drop constraint social_comment_promises_network_check, add constraint social_comment_promises_network_check check(network in ('instagram','facebook','youtube','threads','tiktok'));
commit;
