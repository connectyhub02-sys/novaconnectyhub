-- Meta Ads: automatic alerts (rejected ad, blocked account, payment, budget, cost spike) and the first WhatsApp
-- message to form leads. Only new tables; nothing existing changes. Alerts are resolved or read, never deleted.
create table if not exists public.meta_ad_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  alerts jsonb not null default '{}'::jsonb check (jsonb_typeof(alerts) = 'object' and pg_column_size(alerts) <= 4000),
  lead_message jsonb not null default '{}'::jsonb check (jsonb_typeof(lead_message) = 'object' and pg_column_size(lead_message) <= 8000),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.meta_ad_settings enable row level security;
revoke all on public.meta_ad_settings from public, anon, authenticated;
grant select on public.meta_ad_settings to authenticated;
grant select, insert, update on public.meta_ad_settings to service_role;
drop policy if exists "ad settings visible by organization" on public.meta_ad_settings;
create policy "ad settings visible by organization" on public.meta_ad_settings for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));

create table if not exists public.meta_ad_alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('ad_rejected', 'account_blocked', 'payment_failed', 'spend_limit', 'cost_spike', 'budget_ending')),
  dedupe_key text not null check (char_length(dedupe_key) between 3 and 200),
  severity text not null default 'warning' check (severity in ('info', 'warning', 'critical')),
  title text not null check (char_length(title) between 3 and 160),
  message text not null check (char_length(message) between 3 and 1200),
  object_id text check (object_id is null or object_id ~ '^(act_)?[0-9]{1,30}$'),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 4000),
  notified_at timestamptz,
  read_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, dedupe_key)
);
create index if not exists meta_ad_alerts_org on public.meta_ad_alerts (organization_id, created_at desc);
alter table public.meta_ad_alerts enable row level security;
revoke all on public.meta_ad_alerts from public, anon, authenticated;
grant select on public.meta_ad_alerts to authenticated;
grant select, insert, update on public.meta_ad_alerts to service_role;
drop policy if exists "ad alerts visible by organization" on public.meta_ad_alerts;
create policy "ad alerts visible by organization" on public.meta_ad_alerts for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));

-- One first message per imported form lead, whatever happens (sent, skipped or failed), so it is never sent twice.
create table if not exists public.meta_lead_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  delivery_id uuid not null references public.meta_lead_deliveries(id) on delete cascade,
  lead_id uuid,
  channel text not null check (channel in ('official', 'scanned', 'none')),
  status text not null check (status in ('queued', 'sent', 'skipped', 'failed')),
  detail text check (detail is null or char_length(detail) <= 400),
  created_at timestamptz not null default now(),
  unique (delivery_id)
);
create index if not exists meta_lead_messages_org on public.meta_lead_messages (organization_id, created_at desc);
alter table public.meta_lead_messages enable row level security;
revoke all on public.meta_lead_messages from public, anon, authenticated;
grant select on public.meta_lead_messages to authenticated;
grant select, insert, update on public.meta_lead_messages to service_role;
drop policy if exists "lead messages visible by organization" on public.meta_lead_messages;
create policy "lead messages visible by organization" on public.meta_lead_messages for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));
