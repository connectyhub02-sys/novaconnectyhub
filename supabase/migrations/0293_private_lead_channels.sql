-- Confirmed links are reversible. Keep the original lead ID as a snapshot so
-- unrelated merges and reassignments invalidate the link instead of moving it.
begin;
create table public.lead_private_channels (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  group_id uuid not null,
  lead_id uuid not null,
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  channel text not null check (channel in ('whatsapp','instagram_direct','facebook_messenger')),
  confirmed_by uuid not null,
  confirmed_at timestamptz not null default now(),
  unique (organization_id,lead_id),
  unique (organization_id,group_id,channel)
);
alter table public.lead_private_channels enable row level security;
revoke all on public.lead_private_channels from public, anon, authenticated;
grant select,insert,delete on public.lead_private_channels to service_role;
notify pgrst, 'reload schema';
commit;
