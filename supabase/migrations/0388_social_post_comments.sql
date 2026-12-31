begin;
-- What the owner chose for the comments of one publication, when it is not what the network does.
create table public.social_post_comments (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('instagram','facebook','youtube','threads')),
 -- The post made in the panel. Until the network accepts it there is no post_id.
 publication_id uuid,
 post_id text check(length(post_id) between 1 and 200),
 -- Facebook knows the same video by two numbers.
 other_id text check(length(other_id) between 1 and 200),
 account_id text check(length(account_id)<=200),
 title text not null default '' check(length(title)<=300),
 mode text not null check(mode in ('off','automation')),
 settings jsonb not null default '{}' check(jsonb_typeof(settings)='object'),
 applied_at timestamptz, checked_at timestamptz, error text check(length(error)<=300),
 created_at timestamptz not null default now(),
 check(publication_id is not null or post_id is not null),
 unique(organization_id,network,publication_id),
 unique(organization_id,network,post_id)
);
create index social_post_comments_waiting on public.social_post_comments(checked_at nulls first) where applied_at is null;
alter table public.social_post_comments enable row level security;
revoke all on public.social_post_comments from public,anon,authenticated;
grant all on public.social_post_comments to service_role;
commit;
