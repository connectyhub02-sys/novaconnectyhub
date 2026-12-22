-- The internal WhatsApp agent has no customer organization. Only its actual connected
-- head-office channel and sector may reference it. Keep tenant agent checks unchanged.
create function public.agenda_internal_channel_agents(p_org uuid)
returns setof public.agent_registry language sql stable security invoker set search_path=public as $$
 select a.* from public.agent_registry a
 where a.organization_id is null and a.scope='platform' and a.status<>'archived'
   and a.metadata @> '{"admin_whatsapp":true,"agent_kind":"whatsapp"}'
   and exists(select 1 from public.whatsapp_instances w join public.organizations o on o.id=w.organization_id
    where o.id=p_org and o.slug='connectyhub-platform-whatsapp' and o.plan_code='internal'
    and w.status='connected' and w.metadata @> '{"admin_whatsapp":true}'
    and w.metadata->>'agent_id'=a.id::text and w.metadata->>'sector_id'=a.metadata->>'sector_id')
$$;
revoke all on function public.agenda_internal_channel_agents(uuid) from public,anon,authenticated;
grant execute on function public.agenda_internal_channel_agents(uuid) to service_role;

-- Retain the installed concurrency, capacity and duration checks verbatim. Abort on drift.
do $patch$
declare src text; needle text;
begin
 src:=pg_get_functiondef('public.reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer)'::regprocedure);
 needle:='not exists(select 1 from public.agent_registry where id=p_agent and organization_id=p_org)';
 if position(needle in src)=0 then raise exception 'unexpected reservation guard'; end if;
 execute replace(src,needle,needle || ' and not exists(select 1 from public.agenda_internal_channel_agents(p_org) where id=p_agent)');
 src:=pg_get_functiondef('public.create_initial_agenda_resource(uuid,jsonb,text)'::regprocedure);
 needle:='not exists(select 1 from public.agent_registry where organization_id=p_org and id=selected_agent)';
 if position(needle in src)=0 then raise exception 'unexpected initial resource guard'; end if;
 execute replace(src,needle,needle || ' and not exists(select 1 from public.agenda_internal_channel_agents(p_org) where id=selected_agent)');
end $patch$;
