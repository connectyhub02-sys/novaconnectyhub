begin;
-- A file Max takes from the owner's computer to the panel. It waits here, private, until an action of the panel uses it.
create table public.max_files(
 id uuid primary key default gen_random_uuid(),
 device uuid not null references public.max_internal_identity(id),
 actor uuid not null references public.profiles(id),
 name text not null check(char_length(name) between 3 and 180),
 type text not null check(char_length(type) between 3 and 120),
 size bigint not null check(size between 1 and 104857600),
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 hashes jsonb check(jsonb_typeof(hashes)='array'),
 parts integer not null default 0 check(parts between 0 and 13),
 state text not null default 'waiting' check(state in('waiting','sending','ready','removed')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours'
);
create index max_files_recent on public.max_files(device,created_at desc);
create index max_files_leaving on public.max_files(expires_at) where state<>'removed';
alter table public.max_files enable row level security;
revoke all on public.max_files from public,anon,authenticated;
grant select,insert,update on public.max_files to service_role;
insert into storage.buckets(id,name,public) values('max-files','max-files',false) on conflict(id) do update set public=false;

-- The commitments now live here. The computer keeps a copy for the timer; rev tells which side saw the last change.
alter table public.max_agenda_items add column rev integer not null default 1;
alter table public.max_internal_identity add column agenda_here boolean not null default false;
notify pgrst,'reload schema';
commit;
