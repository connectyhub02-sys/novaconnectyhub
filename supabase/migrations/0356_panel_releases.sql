begin;
-- One row per published version: what each screen was and what changed since the previous one.
create table public.panel_releases(
 id bigint generated always as identity primary key,
 version text not null check(char_length(version) between 7 and 64),
 previous_id bigint unique nulls not distinct references public.panel_releases(id),
 pages jsonb not null,
 changes jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.panel_releases enable row level security;
revoke all on public.panel_releases from public,anon,authenticated;
grant select,insert on public.panel_releases to service_role;
notify pgrst,'reload schema';
commit;
