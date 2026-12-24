-- Google Ads panel: drafts and publications, alerts, reports, automatic rules, own templates, form leads and sales
-- returned to Google. Only new tables and one function; nothing existing changes and nothing is ever deleted.
create table if not exists public.google_ads_campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_id text not null check (customer_id ~ '^[0-9]{10}$'),
  name text not null check (char_length(name) between 1 and 160),
  kind text not null check (kind in ('SEARCH', 'PERFORMANCE_MAX', 'DEMAND_GEN', 'DISPLAY', 'SHOPPING')),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 200000),
  status text not null default 'draft' check (status in ('draft', 'publishing', 'published', 'failed', 'uncertain')),
  google_campaign_id text check (google_campaign_id is null or google_campaign_id ~ '^[0-9]{1,20}$'),
  error_message text check (error_message is null or char_length(error_message) <= 600),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  archived_at timestamptz
);
create index if not exists google_ads_campaigns_org on public.google_ads_campaigns (organization_id, archived_at, updated_at desc);

create table if not exists public.google_ads_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  alerts jsonb not null default '{}'::jsonb check (jsonb_typeof(alerts) = 'object' and pg_column_size(alerts) <= 4000),
  leads_enabled boolean not null default false,
  sales_enabled boolean not null default false,
  sales_conversion_action text check (sales_conversion_action is null or sales_conversion_action ~ '^customers/[0-9]{10}/conversionActions/[0-9]{1,20}$'),
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.google_ads_alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (char_length(kind) between 3 and 40),
  dedupe_key text not null check (char_length(dedupe_key) between 3 and 200),
  severity text not null default 'warning' check (severity in ('info', 'warning', 'critical')),
  title text not null check (char_length(title) between 3 and 160),
  message text not null check (char_length(message) between 3 and 1200),
  object_id text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 4000),
  notified_at timestamptz, read_at timestamptz, resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, dedupe_key)
);
create index if not exists google_ads_alerts_org on public.google_ads_alerts (organization_id, created_at desc);

create table if not exists public.google_ads_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  schedule text not null default 'none' check (schedule in ('none', 'daily', 'weekly')),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 8000),
  last_period text, last_sent_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists google_ads_reports_org on public.google_ads_reports (organization_id, archived_at);

create table if not exists public.google_ads_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_id text not null check (customer_id ~ '^[0-9]{10}$'),
  name text not null check (char_length(name) between 2 and 100),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 8000),
  enabled boolean not null default false,
  last_run_at timestamptz, last_result jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists google_ads_rules_org on public.google_ads_rules (organization_id, archived_at, enabled);

create table if not exists public.google_ads_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 200000),
  source text not null default 'manual' check (source in ('manual', 'ai')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists google_ads_templates_org on public.google_ads_templates (organization_id, archived_at, updated_at desc);

-- Leads of Google forms. Google keeps them for 60 days; here they stay.
create table if not exists public.google_ads_leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_id text not null,
  submission_id text not null check (char_length(submission_id) between 1 and 300),
  campaign_id text, campaign_name text, gclid text,
  submitted_at timestamptz,
  lead_id uuid references public.leads(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, submission_id)
);
create index if not exists google_ads_leads_org on public.google_ads_leads (organization_id, created_at desc);

-- Which Google click started each store checkout, only for visitors who allowed Google measurement.
create table if not exists public.google_ads_sales (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  session_id uuid not null,
  click_kind text not null check (click_kind in ('gclid', 'gbraid', 'wbraid')),
  click_id text not null check (char_length(click_id) between 10 and 600),
  status text not null default 'waiting' check (status in ('waiting', 'ready', 'sending', 'sent', 'failed', 'skipped')),
  order_id uuid, value numeric, currency text, paid_at timestamptz,
  attempts integer not null default 0, next_attempt_at timestamptz not null default now(),
  request_id text, error_message text check (error_message is null or char_length(error_message) <= 400),
  created_at timestamptz not null default now(), sent_at timestamptz,
  unique (organization_id, session_id)
);
create index if not exists google_ads_sales_queue on public.google_ads_sales (status, next_attempt_at);

do $$
declare t text;
begin
  foreach t in array array['google_ads_campaigns', 'google_ads_settings', 'google_ads_alerts', 'google_ads_reports', 'google_ads_rules', 'google_ads_templates', 'google_ads_leads', 'google_ads_sales'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end $$;

-- One transaction per form lead: retries and simultaneous runs never create the same lead twice. No message is sent.
create or replace function public.import_google_ads_lead(p_organization_id uuid, p_customer_id text, p_submission_id text, p_campaign_id text, p_campaign_name text, p_gclid text, p_submitted_at timestamptz, p_data jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare row_id uuid; new_lead uuid;
begin
  insert into public.google_ads_leads (organization_id, customer_id, submission_id, campaign_id, campaign_name, gclid, submitted_at)
  values (p_organization_id, p_customer_id, p_submission_id, p_campaign_id, p_campaign_name, p_gclid, p_submitted_at)
  on conflict (organization_id, submission_id) do nothing returning id into row_id;
  if row_id is null then return null; end if;
  insert into public.leads (organization_id, channel, display_name, source, status, last_event_summary, metadata)
  values (p_organization_id, 'google_lead_form', coalesce(nullif(p_data->>'display_name', ''), 'Lead Google'), 'google_lead_form', 'new', 'Formulário do Google Ads',
    p_data || jsonb_build_object('google_submission_id', p_submission_id, 'google_campaign_id', p_campaign_id, 'google_campaign_name', p_campaign_name, 'outreach_authorized', false))
  returning id into new_lead;
  update public.google_ads_leads set lead_id = new_lead where id = row_id;
  return new_lead;
end $$;
revoke all on function public.import_google_ads_lead(uuid, text, text, text, text, text, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.import_google_ads_lead(uuid, text, text, text, text, text, timestamptz, jsonb) to service_role;
