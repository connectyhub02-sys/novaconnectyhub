-- Phase 2. Run after the new readers are active and the previous slot has drained.
-- Only legacy controller rows and the untouched platform seed qualify. Never delete by display name.
set local lock_timeout = '3s';
lock table public.agent_registry in share row exclusive mode;
lock table public.whatsapp_behavior_settings in share row exclusive mode;
do $cleanup$
declare
  targets uuid[];
  fk record;
  referenced boolean;
  removed integer;
begin
  select array_agg(id) into targets from public.agent_registry
  where (agent_code='agente-whatsapp-global' and metadata @> '{"controls_all_whatsapp_agents":true}'
         and not (metadata @> '{"client_created":true}')
         and ((scope='platform' and organization_id is null and created_by is null)
           or (scope='organization' and organization_id is not null and metadata->>'created_from'='client_dashboard')))
     or (scope='platform' and organization_id is null and agent_code='gerente-atendimento'
         and persona_name='Rafael Nunes' and created_by is null and status='needs_review'
         and metadata @> '{"manager":true,"persona_seeded":true}');
  if exists (select 1 from public.agent_registry a
    where (a.agent_code='agente-whatsapp-global' or a.metadata @> '{"controls_all_whatsapp_agents":true}')
      and not coalesce(a.id=any(targets), false)) then
    raise exception 'Unrecognized global controller. Review first.';
  end if;
  if exists (select 1 from public.agent_registry a
      where a.agent_code='agente-whatsapp-global' and not exists (
        select 1 from public.whatsapp_behavior_settings s
        where s.organization_id is not distinct from a.organization_id
          and s.prompt=a.prompt
          and s.metadata=a.metadata - 'manager' - 'controls_all_whatsapp_agents' - 'client_operational'
      )) then
    raise exception 'Settings changed or missing. Reconcile before removing legacy rows.';
  end if;
  -- Refuse cascades, lost history and even SET NULL side effects.
  for fk in select c.conrelid::regclass as relation, a.attname as col
    from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
    where c.confrelid='public.agent_registry'::regclass
  loop
    execute format('select exists(select 1 from %s where %I=any($1))',fk.relation,fk.col)
      into referenced using targets;
    if referenced then raise exception 'Legacy references remain in %',fk.relation; end if;
  end loop;
  delete from public.agent_registry where id=any(targets);
  get diagnostics removed=row_count;
  if removed<>coalesce(cardinality(targets),0) then raise exception 'Unexpected deletion count'; end if;
  raise notice 'Retired % synthetic agent records',removed;
end $cleanup$;

alter table public.agent_registry add constraint agent_registry_no_whatsapp_controller
  check (agent_code is distinct from 'agente-whatsapp-global'
    and (metadata->>'controls_all_whatsapp_agents') is distinct from 'true'
    and not (scope='platform' and agent_code='gerente-atendimento' and metadata @> '{"persona_seeded":true}'));

-- Inserts only. Removing a user may still set created_by to NULL on historical rows.
create function public.require_agent_creator() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.created_by is null or (auth.uid() is not null and new.created_by is distinct from auth.uid()) then
    raise exception 'Agent creation requires an identified creator' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function public.require_agent_creator() from public,anon,authenticated;
create trigger require_agent_creator before insert on public.agent_registry
for each row execute function public.require_agent_creator();
