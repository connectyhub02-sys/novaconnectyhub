-- Campaign templates of each company: written by its people or by the AI, reusable in the manual creation. Editing keeps
-- the previous versions and removing only archives (data is never deleted).
create table if not exists public.meta_campaign_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  source text not null default 'manual' check (source in ('manual', 'ai')),
  previous_versions jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists meta_campaign_templates_org on public.meta_campaign_templates (organization_id, archived_at, updated_at desc);
alter table public.meta_campaign_templates enable row level security;
revoke all on public.meta_campaign_templates from public, anon, authenticated;
grant select on public.meta_campaign_templates to authenticated;
grant select, insert, update on public.meta_campaign_templates to service_role;
drop policy if exists "campaign templates visible by organization" on public.meta_campaign_templates;
create policy "campaign templates visible by organization" on public.meta_campaign_templates for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));
