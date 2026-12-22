-- Meta Ads: reusable audience setups (age, places, interests, placements) kept by the panel, because Meta's API
-- only reads its own saved audiences. New table only. Presets are archived, never deleted.
create table if not exists public.meta_audience_presets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 40000),
  created_by uuid,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meta_audience_presets_org on public.meta_audience_presets (organization_id, created_at desc) where archived_at is null;
alter table public.meta_audience_presets enable row level security;
revoke all on public.meta_audience_presets from public, anon, authenticated;
grant select on public.meta_audience_presets to authenticated;
grant select, insert, update on public.meta_audience_presets to service_role;
drop policy if exists "audience presets visible by organization" on public.meta_audience_presets;
create policy "audience presets visible by organization" on public.meta_audience_presets for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));
