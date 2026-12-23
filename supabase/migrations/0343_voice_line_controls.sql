begin;
create table public.voice_line_controls (
  line_id uuid primary key references public.whatsapp_instances(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  enabled boolean not null default false,
  receive boolean not null default false,
  outbound boolean not null default false,
  callbacks boolean not null default false,
  muted boolean not null default false,
  authorized_phone text not null check (authorized_phone ~ '^55[0-9]{10,11}$'),
  remaining integer not null default 0 check (remaining between 0 and 10),
  max_seconds integer not null default 90 check (max_seconds between 10 and 120),
  expires_at timestamptz not null,
  heartbeat_at timestamptz,
  worker_status text not null default 'offline' check (worker_status in ('offline','ready','connecting','active','paused','error','exhausted')),
  session_id uuid,
  stop_session uuid,
  last_attempt_at timestamptz,
  last_result text,
  last_seconds integer,
  changed_at timestamptz not null default now()
);
alter table public.voice_line_controls enable row level security;
revoke all on public.voice_line_controls from public,anon,authenticated;
grant select,insert,update,delete on public.voice_line_controls to service_role;
notify pgrst, 'reload schema';
commit;
