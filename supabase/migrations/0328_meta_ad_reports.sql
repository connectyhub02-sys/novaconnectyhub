-- Saved Ads Manager reports of each company (a view of the table: level, columns, breakdown, period), optionally
-- sent by WhatsApp to the account owner every day or every week. Removing only archives (data is never deleted).
create table if not exists public.meta_ad_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 4000),
  schedule text not null default 'none' check (schedule in ('none', 'daily', 'weekly')),
  last_sent_at timestamptz,
  last_period text check (last_period is null or char_length(last_period) <= 40),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists meta_ad_reports_org on public.meta_ad_reports (organization_id, archived_at, created_at desc);
create index if not exists meta_ad_reports_due on public.meta_ad_reports (schedule) where archived_at is null and schedule <> 'none';
alter table public.meta_ad_reports enable row level security;
revoke all on public.meta_ad_reports from public, anon, authenticated;
grant select on public.meta_ad_reports to authenticated;
grant select, insert, update on public.meta_ad_reports to service_role;
drop policy if exists "ad reports visible by organization" on public.meta_ad_reports;
create policy "ad reports visible by organization" on public.meta_ad_reports for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));

-- Change history of ads ("Histórico de alterações") reads the audit log by company.
create index if not exists maintenance_audit_logs_meta_org on public.maintenance_audit_logs ((metadata->>'organization_id'), created_at desc)
  where event_type like 'meta%';

-- Instant Experience ("Experiência instantânea") becomes an ad destination: only widens the allowed values.
alter table public.meta_ad_campaign_records drop constraint if exists meta_ad_campaign_records_destination_check;
alter table public.meta_ad_campaign_records add constraint meta_ad_campaign_records_destination_check
  check (destination is null or destination in ('WEBSITE', 'WHATSAPP', 'LEAD_FORM', 'MESSENGER', 'INSTAGRAM_DIRECT', 'PHONE_CALL', 'INSTANT_EXPERIENCE'));
