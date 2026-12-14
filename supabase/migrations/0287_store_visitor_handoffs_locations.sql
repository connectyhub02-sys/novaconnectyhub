-- A store visitor (or a ConnectyHub site/panel visitor) who taps the store's WhatsApp button carries a short code in the message.
-- When that message arrives, the code ties the browsing (pages, push, GPS) to the WhatsApp lead.
create table if not exists public.store_whatsapp_handoffs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null,
  visitor_cookie_id text not null,
  session_cookie_id text,
  page_path text,
  product_id text,
  -- Signed-in ConnectyHub user who tapped the button (our own clients are also our leads).
  user_id uuid,
  lead_id uuid references public.leads(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, code)
);

create index if not exists idx_store_whatsapp_handoffs_visitor
  on public.store_whatsapp_handoffs (organization_id, visitor_cookie_id);

alter table public.store_whatsapp_handoffs enable row level security;
drop policy if exists "store whatsapp handoffs visible by organization" on public.store_whatsapp_handoffs;
create policy "store whatsapp handoffs visible by organization"
on public.store_whatsapp_handoffs for select
using (public.is_platform_admin() or public.is_organization_member(organization_id));
revoke all on public.store_whatsapp_handoffs from anon;
grant select on public.store_whatsapp_handoffs to authenticated;

-- Exact location shared by a store visitor (browser GPS), kept per store and per browser.
create table if not exists public.store_visitor_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  visitor_cookie_id text not null,
  lead_id uuid references public.leads(id) on delete set null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m double precision,
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, visitor_cookie_id)
);

create index if not exists idx_store_visitor_locations_lead
  on public.store_visitor_locations (organization_id, lead_id) where lead_id is not null;

drop trigger if exists trg_store_visitor_locations_updated_at on public.store_visitor_locations;
create trigger trg_store_visitor_locations_updated_at
before update on public.store_visitor_locations
for each row execute function public.touch_updated_at();

alter table public.store_visitor_locations enable row level security;
drop policy if exists "store visitor locations visible by organization" on public.store_visitor_locations;
create policy "store visitor locations visible by organization"
on public.store_visitor_locations for select
using (public.is_platform_admin() or public.is_organization_member(organization_id));
revoke all on public.store_visitor_locations from anon;
grant select on public.store_visitor_locations to authenticated;
