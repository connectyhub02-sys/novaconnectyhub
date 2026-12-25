begin;
-- Every change Max makes through the panel's own actions: what was asked, who ordered it and how it ended.
create table public.max_panel_changes(
 id uuid primary key default gen_random_uuid(),
 device uuid not null references public.max_internal_identity(id),
 actor uuid not null references public.profiles(id),
 route text not null check(char_length(route) between 5 and 300),
 method text not null check(method in ('POST','PUT','PATCH','DELETE')),
 action text not null default '' check(char_length(action)<=80),
 level text not null check(level in ('free','confirm')),
 request jsonb not null,
 state text not null check(state in ('waiting','running','done','refused','uncertain','cancelled')),
 result jsonb,
 created_at timestamptz not null default now(),
 finished_at timestamptz
);
create index max_panel_changes_recent on public.max_panel_changes(device,created_at desc);
alter table public.max_panel_changes enable row level security;
revoke all on public.max_panel_changes from public,anon,authenticated;
grant select,insert,update on public.max_panel_changes to service_role;
notify pgrst,'reload schema';
commit;
