begin;
set local lock_timeout='4s';
-- What an agent promised in a comment and only the team can deliver. It stays open until a person resolves it.
create table public.social_comment_promises (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('instagram','facebook','youtube','threads')),
 comment_id text not null check(length(comment_id) between 1 and 200),
 agent_id uuid not null,
 author_name text not null default '' check(length(author_name)<=200), comment_text text not null default '' check(length(comment_text)<=1000),
 promise text not null check(length(promise) between 1 and 300),
 -- Where the person was called to talk, if anywhere.
 via text check(via in ('direct','whatsapp')),
 status text not null default 'open' check(status in ('open','done')), done_at timestamptz, done_by uuid,
 -- pending: waiting for the answer to go out; none: nobody to warn; failed: not sent again alone, the panel shows it.
 notice text not null default 'pending' check(notice in ('pending','sending','sent','failed','none')), notified_at timestamptz, reminded_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,network,comment_id)
);
create index social_comment_promises_open on public.social_comment_promises(created_at) where status='open';
alter table public.social_comment_promises enable row level security;
revoke all on public.social_comment_promises from public,anon,authenticated;
grant all on public.social_comment_promises to service_role;
commit;
