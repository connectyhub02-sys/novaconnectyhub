-- Phase 1. Copy the defaults before deploying the readers. No agent changes.
create table public.whatsapp_behavior_settings (
  organization_id uuid unique references public.organizations(id) on delete cascade,
  prompt text not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create unique index whatsapp_behavior_one_template on public.whatsapp_behavior_settings ((true))
  where organization_id is null;

create table public.whatsapp_behavior_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  prompt text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null
);
create index whatsapp_behavior_versions_company on public.whatsapp_behavior_versions(organization_id,changed_at desc);
alter table public.whatsapp_behavior_settings enable row level security;
alter table public.whatsapp_behavior_versions enable row level security;
revoke all on public.whatsapp_behavior_settings, public.whatsapp_behavior_versions from public, anon, authenticated;
grant select,insert,update on public.whatsapp_behavior_settings to authenticated,service_role;
grant select on public.whatsapp_behavior_versions to service_role;
create policy read_whatsapp_settings on public.whatsapp_behavior_settings for select to authenticated
using (public.is_platform_admin() or (organization_id is not null and public.is_organization_member(organization_id)
  and public.can_operate_organization(organization_id)));
create policy write_whatsapp_settings on public.whatsapp_behavior_settings for all to authenticated
using (public.is_platform_admin() or (organization_id is not null and public.is_organization_admin(organization_id)
  and public.can_operate_organization(organization_id)))
with check (public.is_platform_admin() or (organization_id is not null and public.is_organization_admin(organization_id)
  and public.can_operate_organization(organization_id)));

-- No persona, avatar, agent id, execution flags or controller privileges are inherited.
insert into public.whatsapp_behavior_settings(organization_id,prompt,metadata,updated_at,updated_by)
select organization_id,prompt,metadata - 'manager' - 'controls_all_whatsapp_agents' - 'client_operational',
       updated_at,created_by
from public.agent_registry where agent_code='agente-whatsapp-global';

create function public.version_whatsapp_behavior_settings() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.organization_id is distinct from new.organization_id then
    raise exception 'Cannot move company settings';
  end if;
  new.updated_at := clock_timestamp();
  if tg_op='INSERT' or old.prompt is distinct from new.prompt then
    if auth.uid() is not null then new.updated_by := auth.uid(); end if;
    insert into public.whatsapp_behavior_versions(organization_id,prompt,changed_at,changed_by)
    values(new.organization_id,new.prompt,new.updated_at,new.updated_by);
  end if;
  return new;
end $$;
revoke all on function public.version_whatsapp_behavior_settings() from public,anon,authenticated;
create trigger whatsapp_behavior_history before insert or update on public.whatsapp_behavior_settings
for each row execute function public.version_whatsapp_behavior_settings();
notify pgrst, 'reload schema';
