-- What each store's own customers buy, combine and look at (recomputed every 6 hours from the
-- store's paid orders and visits). Read by that store's agents only; never crosses companies.

create table if not exists public.store_market_insights (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  insights jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_store_market_insights_updated_at on public.store_market_insights;
create trigger trg_store_market_insights_updated_at
before update on public.store_market_insights
for each row execute function public.touch_updated_at();

alter table public.store_market_insights enable row level security;

drop policy if exists "store market insights visible by organization" on public.store_market_insights;
create policy "store market insights visible by organization"
on public.store_market_insights for select
using (
  public.is_platform_admin()
  or public.is_organization_member(organization_id)
);

revoke all on public.store_market_insights from anon;
grant select on public.store_market_insights to authenticated;
