-- Customer offices are virtual floors. The original 0..30 map stays intact.
create table public.office_skill_pauses (
  skill text primary key, version text not null,
  paused_by uuid references auth.users(id) on delete set null,
  paused_at timestamptz not null default now()
);
alter table public.office_skill_pauses enable row level security;
revoke all on public.office_skill_pauses from public,anon,authenticated;
grant select,insert,delete on public.office_skill_pauses to service_role;
create table public.office_image_keys (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  key_id uuid unique not null references public.ai_api_keys(id) on delete cascade,
  configured_by uuid not null references auth.users(id) on delete cascade,
  configured_at timestamptz not null default now()
);
alter table public.office_image_keys enable row level security;
revoke all on public.office_image_keys from public,anon,authenticated;
grant select,insert,delete on public.office_image_keys to service_role;
create table public.office_floors (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  floor bigint generated always as identity (start with 31) unique not null
);
create table public.office_work (
  id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  origin text not null check (origin in ('client','admin','max')),
  skill text not null, version text not null,
  brief text not null check (char_length(brief) between 3 and 900),
  status text not null default 'prepared' check(status in ('prepared','reviewed','cancelled')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index office_work_recent on public.office_work(organization_id,created_at desc);
create function public.check_office_work() returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  if exists (select 1 from public.office_skill_pauses where skill=new.skill) then
    raise exception 'skill paused';
  end if;
  return new;
end $$;
revoke all on function public.check_office_work() from public,anon,authenticated;
create trigger check_office_work before insert on public.office_work
for each row execute function public.check_office_work();
alter table public.office_floors enable row level security;
alter table public.office_work enable row level security;
revoke all on public.office_floors, public.office_work from anon,authenticated,public;
grant select,insert on public.office_floors to service_role;
grant select,insert,update on public.office_work to service_role;
insert into public.office_floors(organization_id)
 select id from public.organizations where plan_code is distinct from 'internal' order by created_at,id;
create function public.assign_office_floor() returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  if new.plan_code is distinct from 'internal' then
    insert into public.office_floors(organization_id) values(new.id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function public.assign_office_floor() from public,anon,authenticated;
create trigger assign_office_floor after insert or update of plan_code on public.organizations
for each row execute function public.assign_office_floor();
