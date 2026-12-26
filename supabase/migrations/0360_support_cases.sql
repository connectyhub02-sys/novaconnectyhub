-- Suporte: o que a clone Eliane não resolve vira um caso para o Max, com a conversa e as provas.
begin;
create table public.support_cases(
 id uuid primary key default gen_random_uuid(),
 run_id uuid,
 lead_id uuid references public.leads(id) on delete set null,
 conversation_id uuid references public.conversations(id) on delete set null,
 organization_id uuid references public.organizations(id) on delete set null,
 subject text not null check(subject in('creditos','acesso','produtos','agente','pagamento','outro')),
 summary text not null check(char_length(summary) between 5 and 1200),
 tried text check(char_length(tried)<=800),
 evidence jsonb not null default '{}' check(jsonb_typeof(evidence)='object'),
 state text not null default 'open' check(state in('open','working','owner','resolved')),
 resolution text check(char_length(resolution)<=1500),
 lesson text check(char_length(lesson)<=1500),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 resolved_at timestamptz
);
create unique index support_cases_open on public.support_cases(conversation_id,subject) where state<>'resolved';
create index support_cases_recent on public.support_cases(state,created_at desc);
-- Toda consulta de conta e todo link de senha ficam registrados, sem o conteúdo e sem o link.
create table public.support_actions(
 id uuid primary key default gen_random_uuid(),
 profile_id uuid references public.profiles(id) on delete set null,
 organization_id uuid references public.organizations(id) on delete set null,
 lead_id uuid references public.leads(id) on delete set null,
 action text not null check(char_length(action)<=40),
 result text not null check(char_length(result)<=300),
 created_at timestamptz not null default now()
);
create index support_actions_recent on public.support_actions(profile_id,action,created_at desc);
alter table public.support_cases enable row level security;
alter table public.support_actions enable row level security;
revoke all on public.support_cases,public.support_actions from public,anon,authenticated;
grant select,insert,update on public.support_cases,public.support_actions to service_role;
notify pgrst,'reload schema';
commit;
