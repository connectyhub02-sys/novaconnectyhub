begin;
alter table public.voice_line_controls add column policy jsonb;
create table public.voice_sdr_events(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations on delete cascade,
 line_id uuid not null references public.voice_line_controls on delete cascade,
 lead_id uuid references public.leads on delete set null,
 booking_id uuid, booking_version integer,
 kind text not null check(kind in ('incoming','commercial','callback')),
 result text not null, reserved integer not null default 0 check(reserved between 0 and 120),
 seconds integer check(seconds between 0 and 121), created_at timestamptz not null default now(),
 unique(line_id,booking_id,booking_version)
);
create index voice_sdr_history on public.voice_sdr_events(line_id,created_at desc);
alter table public.voice_sdr_events enable row level security;
revoke all on public.voice_sdr_events from public,anon,authenticated;
grant select,insert,update,delete on public.voice_sdr_events to service_role;
notify pgrst,'reload schema';
commit;
