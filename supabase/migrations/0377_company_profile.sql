begin;
-- What each company answered about how it works. The agent, the agenda and the admin panel read from here.
create table public.company_profiles(
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 answers jsonb not null default '{}'::jsonb check(jsonb_typeof(answers)='object'),
 step text not null default 'empresa' check(step in('empresa','atendimento','entrega','agente','canais','final')),
 skipped text[] not null default '{}',
 setup jsonb not null default '{}'::jsonb check(jsonb_typeof(setup)='object'),
 finished_at timestamptz,
 dismissed_at timestamptz,
 tour_state text not null default 'waiting' check(tour_state in('waiting','skipped','done')),
 started_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 updated_by uuid references public.profiles(id) on delete set null
);
create index company_profiles_recent on public.company_profiles(updated_at desc);
create table public.company_profile_changes(
 id bigint generated always as identity primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 question text not null,
 value jsonb,
 changed_by uuid references public.profiles(id) on delete set null,
 changed_at timestamptz not null default now()
);
create index company_profile_changes_company on public.company_profile_changes(organization_id,changed_at desc);
alter table public.company_profiles enable row level security;
alter table public.company_profile_changes enable row level security;
revoke all on public.company_profiles,public.company_profile_changes from public,anon,authenticated;
grant select,insert,update on public.company_profiles to service_role;
grant select,insert on public.company_profile_changes to service_role;

-- Two screens open at once merge their answers instead of erasing each other's. A null removes the answer.
create function public.save_company_profile(p_org uuid,p_user uuid,p_answers jsonb,p_step text default null,p_skip text default null)
returns public.company_profiles language plpgsql security invoker set search_path=public as $$
declare saved public.company_profiles; item record;
begin
 if jsonb_typeof(p_answers) is distinct from 'object' then raise exception 'INVALID_ANSWERS';end if;
 insert into public.company_profiles(organization_id,updated_by) values(p_org,p_user) on conflict(organization_id) do nothing;
 select * into saved from public.company_profiles where organization_id=p_org for update;
 for item in select key,value from jsonb_each(p_answers) loop
  if saved.answers->item.key is distinct from nullif(item.value,'null'::jsonb) then
   insert into public.company_profile_changes(organization_id,question,value,changed_by) values(p_org,item.key,nullif(item.value,'null'::jsonb),p_user);
  end if;
 end loop;
 update public.company_profiles set answers=jsonb_strip_nulls(saved.answers||p_answers),step=coalesce(p_step,step),
  skipped=case when p_skip is null then skipped when p_skip=any(skipped) then skipped else skipped||p_skip end,
  updated_at=now(),updated_by=p_user where organization_id=p_org returning * into saved;
 return saved;
end $$;
revoke all on function public.save_company_profile(uuid,uuid,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.save_company_profile(uuid,uuid,jsonb,text,text) to service_role;
notify pgrst,'reload schema';
commit;
