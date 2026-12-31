begin;
-- Comments received on YouTube and Threads, and what each company allows the agent to do with them.
create table public.social_comment_settings (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('youtube','threads')),
 -- Disconnecting the account takes the comments and the authorization to answer away with it.
 connection_id uuid not null references public.social_connections(id) on delete cascade,
 account_id text not null check(length(account_id) between 1 and 200),
 mode text not null default 'off' check(mode in ('off','approve','auto')),
 agent_id uuid, instruction text not null default '' check(length(instruction)<=1000),
 -- The owner's express authorization, and from when on the agent answers: older comments are never answered alone.
 consent_at timestamptz, consent_by uuid, answer_since timestamptz,
 next_at timestamptz not null default now(), completed_at timestamptz, failures integer not null default 0, error text check(length(error)<=300),
 lease_id uuid, lease_until timestamptz, updated_at timestamptz not null default now(),
 primary key(organization_id,network),
 check(mode='off' or (agent_id is not null and answer_since is not null)),
 check(mode<>'auto' or (consent_at is not null and consent_by is not null))
);
create index social_comment_settings_due on public.social_comment_settings(next_at) where mode<>'off';
create index social_comment_settings_connection on public.social_comment_settings(connection_id);

create table public.social_comments (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('youtube','threads')),
 comment_id text not null check(length(comment_id) between 1 and 200),
 connection_id uuid not null references public.social_connections(id) on delete cascade,
 account_id text not null check(length(account_id) between 1 and 200),
 post_id text not null check(length(post_id) between 1 and 200), post_title text not null default '' check(length(post_title)<=300),
 -- Set when the comment answers another comment instead of the publication.
 parent_id text check(length(parent_id)<=200),
 author_name text not null default '' check(length(author_name)<=200), text_content text not null default '' check(length(text_content)<=10000),
 permalink text check(length(permalink)<=1000), can_reply boolean not null default true, published_at timestamptz not null,
 -- open: waiting; writing: the agent is on it; draft: ready to approve; sending: on its way; uncertain: the network did not confirm, never sent again alone.
 state text not null default 'open' check(state in ('open','writing','draft','sending','answered','skipped','failed','uncertain')),
 reply_text text check(length(reply_text)<=10000), reply_id text check(length(reply_id)<=200), reply_by text check(reply_by in ('agent','person','network')),
 replied_at timestamptz, note text check(length(note)<=300),
 seen_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(organization_id,network,comment_id)
);
create index social_comments_recent on public.social_comments(organization_id,network,published_at desc);
create index social_comments_connection on public.social_comments(connection_id);
create index social_comments_sent on public.social_comments(network,replied_at) where reply_by in ('agent','person');
create index social_comments_seen on public.social_comments(seen_at);

alter table public.social_comment_settings enable row level security;
alter table public.social_comments enable row level security;
revoke all on public.social_comment_settings,public.social_comments from public,anon,authenticated;
grant all on public.social_comment_settings,public.social_comments to service_role;

create function public.claim_social_comments(p_limit integer,p_lease uuid) returns setof public.social_comment_settings
language sql security definer set search_path=public as $$
 update social_comment_settings s set lease_id=p_lease,lease_until=now()+interval '6 minutes'
 from (select organization_id,network from social_comment_settings where mode<>'off' and next_at<=now() and (lease_until is null or lease_until<now()) order by next_at limit least(greatest(p_limit,1),20) for update skip locked) due
 where s.organization_id=due.organization_id and s.network=due.network returning s.*;
$$;
revoke all on function public.claim_social_comments(integer,uuid) from public,anon,authenticated;
grant execute on function public.claim_social_comments(integer,uuid) to service_role;
commit;
