-- Shared memory of a company's team: each agent writes what it did and the others read it.
create table if not exists public.company_agent_journal (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role_id text not null check (role_id ~ '^[a-z_]{2,40}$'),
  kind text not null check (kind ~ '^[a-z_]{2,40}$'),
  summary text not null check (char_length(summary) between 3 and 500),
  ref jsonb not null default '{}'::jsonb,
  dedupe_key text,
  created_at timestamptz not null default now(),
  unique (organization_id, dedupe_key)
);
create index if not exists company_agent_journal_org_created on public.company_agent_journal (organization_id, created_at desc);
alter table public.company_agent_journal enable row level security;
revoke all on public.company_agent_journal from public, anon, authenticated;
grant select, insert on public.company_agent_journal to service_role;
