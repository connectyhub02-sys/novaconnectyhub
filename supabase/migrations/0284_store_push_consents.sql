-- Push consent per store. A browser has one push endpoint for the whole ConnectyHub domain
-- (push_subscriptions.endpoint is unique), but a buyer may accept notices from several stores.
-- Each acceptance is kept here, in the store's own lead file, and never shared with another store.

create table if not exists public.store_push_consents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  visitor_cookie_id text not null,
  lead_id uuid references public.leads(id) on delete set null,
  store_slug text,
  source text not null default 'store_prompt',
  granted_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_sent_at timestamptz,
  sent_count integer not null default 0,
  unsubscribed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, subscription_id)
);

create index if not exists idx_store_push_consents_lead
  on public.store_push_consents (organization_id, lead_id)
  where unsubscribed_at is null and lead_id is not null;

create index if not exists idx_store_push_consents_visitor
  on public.store_push_consents (organization_id, visitor_cookie_id);

drop trigger if exists trg_store_push_consents_updated_at on public.store_push_consents;
create trigger trg_store_push_consents_updated_at
before update on public.store_push_consents
for each row execute function public.touch_updated_at();

alter table public.store_push_consents enable row level security;

-- Read for the store's own team; writes only through the service role (public endpoint and planners).
drop policy if exists "store push consents visible by organization" on public.store_push_consents;
create policy "store push consents visible by organization"
on public.store_push_consents for select
using (
  public.is_platform_admin()
  or public.is_organization_member(organization_id)
);

revoke all on public.store_push_consents from anon;
grant select on public.store_push_consents to authenticated;
