-- Lead-form templates of each company: reusable in any lead-form campaign. Editing keeps the previous versions,
-- removing only archives (data is never deleted).
create table if not exists public.meta_lead_form_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  intro_headline text check (intro_headline is null or char_length(intro_headline) <= 80),
  intro_text text check (intro_text is null or char_length(intro_text) <= 400),
  questions text[] not null default array['FULL_NAME','PHONE']::text[]
    check (cardinality(questions) between 1 and 4 and questions <@ array['FULL_NAME','PHONE','EMAIL','CITY']::text[]),
  custom_questions jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_questions) = 'array' and jsonb_array_length(custom_questions) <= 6),
  higher_intent boolean not null default false,
  after_action text not null default 'whatsapp' check (after_action in ('whatsapp', 'site', 'team')),
  after_url text check (after_url is null or (char_length(after_url) <= 2048 and after_url ~ '^https://')),
  thank_title text check (thank_title is null or char_length(thank_title) <= 60),
  thank_body text check (thank_body is null or char_length(thank_body) <= 300),
  source_template text check (source_template is null or source_template ~ '^[a-z0-9_]{2,40}$'),
  previous_versions jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists meta_lead_form_templates_org on public.meta_lead_form_templates (organization_id, archived_at, updated_at desc);
alter table public.meta_lead_form_templates enable row level security;
revoke all on public.meta_lead_form_templates from public, anon, authenticated;
grant select on public.meta_lead_form_templates to authenticated;
grant select, insert, update on public.meta_lead_form_templates to service_role;
drop policy if exists "form templates visible by organization" on public.meta_lead_form_templates;
create policy "form templates visible by organization" on public.meta_lead_form_templates for select
  using (public.is_platform_admin() or public.is_organization_member(organization_id));
