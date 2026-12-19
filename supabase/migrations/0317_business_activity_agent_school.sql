-- The business activity belongs to the company: its whole team is trained for it.
alter table public.organizations
  add column if not exists business_activity text check (business_activity is null or business_activity ~ '^[a-z_]{2,60}$'),
  add column if not exists business_activity_set_at timestamptz;

-- Agent school: one formation per office role and business activity. Formations start empty
-- and are trained one by one by the ConnectyHub team.
create table if not exists public.agent_school_formations (
  id uuid primary key default gen_random_uuid(),
  role_id text not null check (role_id ~ '^[a-z_]{2,40}$'),
  activity_id text not null check (activity_id ~ '^[a-z_]{2,60}$'),
  status text not null default 'empty' check (status in ('empty','training','trained')),
  version integer not null default 0 check (version >= 0),
  skills jsonb not null default '[]'::jsonb check (jsonb_typeof(skills) = 'array'),
  knowledge text not null default '' check (char_length(knowledge) <= 20000),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (role_id, activity_id)
);
alter table public.agent_school_formations enable row level security;
revoke all on public.agent_school_formations from public, anon, authenticated;
grant select, insert, update on public.agent_school_formations to service_role;

-- Companies whose active agents agree on one activity take it as the company's activity.
update public.organizations o
set business_activity = x.activity, business_activity_set_at = now()
from (
  select organization_id, min(metadata->'prompt_builder_config'->>'templateId') as activity
  from public.agent_registry
  where scope = 'organization' and status <> 'archived'
    and metadata->'prompt_builder_config'->>'templateId' ~ '^[a-z_]{2,60}$'
  group by organization_id
  having count(distinct metadata->'prompt_builder_config'->>'templateId') = 1
) x
where o.id = x.organization_id and o.business_activity is null;
