-- One internal desktop. No tenant credentials, no general agent permissions.
create table public.max_internal_identity (
  id uuid primary key,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  public_modulus text not null check(length(public_modulus)=342 and public_modulus ~ '^[A-Za-z0-9_-]+$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 days'),
  revoked_at timestamptz,
  last_seen_at timestamptz,
  last_stamp bigint not null default 0
);
create unique index max_one_internal_device on public.max_internal_identity ((true)) where revoked_at is null;
alter table public.max_internal_identity enable row level security;
revoke all on public.max_internal_identity from public,anon,authenticated,service_role;
grant select on public.max_internal_identity to service_role;
grant update(last_seen_at,last_stamp,revoked_at) on public.max_internal_identity to service_role;
notify pgrst, 'reload schema';
