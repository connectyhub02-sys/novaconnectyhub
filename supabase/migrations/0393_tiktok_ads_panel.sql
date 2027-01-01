-- TikTok Ads panel: connection, drafts and publications, settings, alerts, reports, rules, form leads and ad comments.
-- Only new tables and one function; nothing existing changes and nothing is ever deleted.
create table if not exists public.tiktok_ads_connections (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  status text not null default 'disconnected' check (status in ('disconnected', 'connected')),
  encrypted_token text,
  advertisers jsonb not null default '[]'::jsonb check (jsonb_typeof(advertisers) = 'array' and pg_column_size(advertisers) <= 200000),
  advertiser_id text check (advertiser_id is null or advertiser_id ~ '^[0-9]{5,25}$'),
  advertiser_name text,
  scopes jsonb not null default '[]'::jsonb check (jsonb_typeof(scopes) = 'array'),
  -- One authorization at a time. Only the hash of the state is kept; the browser cookie holds the other half.
  state_hash text, state_user uuid, state_shell text check (state_shell is null or state_shell in ('client', 'admin')), state_expires_at timestamptz,
  connected_by uuid, connected_at timestamptz,
  updated_at timestamptz not null default now(),
  check (status <> 'connected' or encrypted_token is not null)
);
create unique index if not exists tiktok_ads_connections_state on public.tiktok_ads_connections (state_hash) where state_hash is not null;

create table if not exists public.tiktok_ads_campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  advertiser_id text not null check (advertiser_id ~ '^[0-9]{5,25}$'),
  name text not null check (char_length(name) between 1 and 200),
  kind text not null check (kind in ('whatsapp', 'site', 'form')),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 100000),
  status text not null default 'draft' check (status in ('draft', 'publishing', 'published', 'failed', 'uncertain')),
  -- What TikTok already created for this publication, so a retry continues instead of repeating.
  progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) <= 20000),
  tiktok_campaign_id text check (tiktok_campaign_id is null or tiktok_campaign_id ~ '^[0-9]{1,25}$'),
  error_message text check (error_message is null or char_length(error_message) <= 600),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz, archived_at timestamptz
);
create index if not exists tiktok_ads_campaigns_org on public.tiktok_ads_campaigns (organization_id, archived_at, updated_at desc);

create table if not exists public.tiktok_ads_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  alerts jsonb not null default '{}'::jsonb check (jsonb_typeof(alerts) = 'object' and pg_column_size(alerts) <= 4000),
  leads_enabled boolean not null default false,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.tiktok_ads_alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (char_length(kind) between 3 and 40),
  dedupe_key text not null check (char_length(dedupe_key) between 3 and 200),
  severity text not null default 'warning' check (severity in ('info', 'warning', 'critical')),
  title text not null check (char_length(title) between 3 and 160),
  message text not null check (char_length(message) between 3 and 1200),
  object_id text,
  notified_at timestamptz, read_at timestamptz, resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, dedupe_key)
);
create index if not exists tiktok_ads_alerts_org on public.tiktok_ads_alerts (organization_id, created_at desc);

create table if not exists public.tiktok_ads_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  schedule text not null default 'none' check (schedule in ('none', 'daily', 'weekly')),
  last_period text, last_sent_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists tiktok_ads_reports_org on public.tiktok_ads_reports (organization_id, archived_at);

create table if not exists public.tiktok_ads_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  advertiser_id text not null check (advertiser_id ~ '^[0-9]{5,25}$'),
  name text not null check (char_length(name) between 2 and 100),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 8000),
  enabled boolean not null default false,
  last_run_at timestamptz, last_result jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists tiktok_ads_rules_org on public.tiktok_ads_rules (organization_id, archived_at, enabled);

create table if not exists public.tiktok_ads_leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  advertiser_id text not null,
  submission_id text not null check (char_length(submission_id) between 1 and 100),
  campaign_id text, campaign_name text, form_name text,
  submitted_at timestamptz,
  lead_id uuid references public.leads(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, submission_id)
);
create index if not exists tiktok_ads_leads_org on public.tiktok_ads_leads (organization_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['tiktok_ads_connections', 'tiktok_ads_campaigns', 'tiktok_ads_settings', 'tiktok_ads_alerts', 'tiktok_ads_reports', 'tiktok_ads_rules', 'tiktok_ads_leads'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end $$;

-- One transaction per form lead: retries and simultaneous runs never create the same lead twice. No message is sent.
create or replace function public.import_tiktok_ads_lead(p_organization_id uuid, p_advertiser_id text, p_submission_id text, p_campaign_id text, p_campaign_name text, p_form_name text, p_submitted_at timestamptz, p_data jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare row_id uuid; new_lead uuid;
begin
  insert into public.tiktok_ads_leads (organization_id, advertiser_id, submission_id, campaign_id, campaign_name, form_name, submitted_at)
  values (p_organization_id, p_advertiser_id, p_submission_id, p_campaign_id, p_campaign_name, p_form_name, p_submitted_at)
  on conflict (organization_id, submission_id) do nothing returning id into row_id;
  if row_id is null then return null; end if;
  insert into public.leads (organization_id, channel, display_name, source, status, last_event_summary, metadata)
  values (p_organization_id, 'tiktok_lead_form', coalesce(nullif(p_data->>'display_name', ''), 'Lead TikTok'), 'tiktok_lead_form', 'new', 'Formulário do TikTok Ads',
    p_data || jsonb_build_object('tiktok_submission_id', p_submission_id, 'tiktok_campaign_id', p_campaign_id, 'tiktok_campaign_name', p_campaign_name, 'tiktok_form_name', p_form_name, 'outreach_authorized', false))
  returning id into new_lead;
  update public.tiktok_ads_leads set lead_id = new_lead where id = row_id;
  return new_lead;
end $$;
revoke all on function public.import_tiktok_ads_lead(uuid, text, text, text, text, text, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.import_tiktok_ads_lead(uuid, text, text, text, text, text, timestamptz, jsonb) to service_role;
