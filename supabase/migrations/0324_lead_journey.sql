-- Lead file as the intelligence core: an append-only journey per lead (where it came from, how sure we are,
-- what it did, whether it bought) and the campaigns created from the panel or by Max.
create table if not exists public.lead_journey_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  event_key text not null check (char_length(event_key) between 3 and 200),
  event_type text not null check (event_type ~ '^[a-z_]{2,40}$'),
  occurred_at timestamptz not null,
  confidence text not null default 'desconhecida' check (confidence in ('confirmada', 'estimada', 'desconhecida')),
  channel text check (channel is null or char_length(channel) <= 40),
  meta_campaign_id text check (meta_campaign_id is null or meta_campaign_id ~ '^[0-9]{1,30}$'),
  meta_adset_id text check (meta_adset_id is null or meta_adset_id ~ '^[0-9]{1,30}$'),
  meta_ad_id text check (meta_ad_id is null or meta_ad_id ~ '^[0-9]{1,30}$'),
  value_minor bigint check (value_minor is null or value_minor >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  summary text check (summary is null or char_length(summary) <= 300),
  evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (organization_id, event_key)
);
create index if not exists lead_journey_lead on public.lead_journey_events (organization_id, lead_id, occurred_at);
create index if not exists lead_journey_campaign on public.lead_journey_events (organization_id, meta_campaign_id, event_type, occurred_at) where meta_campaign_id is not null;
create index if not exists lead_journey_type on public.lead_journey_events (organization_id, event_type, occurred_at desc);

-- Append-only: events are never edited or erased; only the link to a removed lead may become empty.
create or replace function public.lead_journey_append_only() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.organizations where id = old.organization_id) then
      raise exception 'lead_journey_events is append-only';
    end if;
    return old;
  end if;
  if new.lead_id is null and old.lead_id is not null
     and (to_jsonb(new) - 'lead_id') = (to_jsonb(old) - 'lead_id') then
    return new;
  end if;
  raise exception 'lead_journey_events is append-only';
end $$;
drop trigger if exists lead_journey_append_only on public.lead_journey_events;
create trigger lead_journey_append_only before update or delete on public.lead_journey_events
  for each row execute function public.lead_journey_append_only();

alter table public.lead_journey_events enable row level security;
revoke all on public.lead_journey_events from public, anon, authenticated;
grant select on public.lead_journey_events to authenticated;
grant select, insert, update on public.lead_journey_events to service_role;
drop policy if exists "lead journey visible by organization" on public.lead_journey_events;
create policy "lead journey visible by organization" on public.lead_journey_events for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));

-- Campaigns created through ConnectyHub (panel, gestor or Max): destination and dates help estimate origins.
create table if not exists public.meta_ad_campaign_records (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  campaign_id text not null check (campaign_id ~ '^[0-9]{1,30}$'),
  ad_account_id text not null,
  name text,
  destination text check (destination is null or destination in ('WEBSITE', 'WHATSAPP', 'LEAD_FORM')),
  objective text,
  whatsapp_phone text check (whatsapp_phone is null or whatsapp_phone ~ '^[0-9]{8,15}$'),
  created_by text not null default 'panel' check (created_by in ('panel', 'gestor', 'api')),
  start_at timestamptz,
  end_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (organization_id, campaign_id)
);
alter table public.meta_ad_campaign_records enable row level security;
revoke all on public.meta_ad_campaign_records from public, anon, authenticated;
grant select, insert, update on public.meta_ad_campaign_records to service_role;
