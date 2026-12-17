-- Requires a populated test database and migrations 0309/0310. This test rolls back every change.
begin;
-- Exercise inside a rollback transaction only, after phase 2.
do $test$
declare
  seed public.agent_registry%rowtype;
  company uuid;
  v_before int;
  rejected text;
begin
  if exists (select 1 from public.agent_registry where agent_code='agente-whatsapp-global'
      or metadata->>'controls_all_whatsapp_agents'='true') then
    raise exception 'controller still present';
  end if;
  select * into strict seed from public.agent_registry where created_by is not null
    and scope='organization' and metadata->>'client_created'='true' limit 1;
  seed.id := gen_random_uuid();
  seed.scope := 'platform';
  seed.organization_id := null;
  seed.agent_code := 'settings-test-' || seed.id::text;
  seed.metadata := '{}'::jsonb;
  seed.persona_name := 'Teste de cadastro';
  seed.name := 'Teste de cadastro';
  insert into public.agent_registry select (seed).*;
  seed.id := gen_random_uuid();
  seed.agent_code := 'agente-whatsapp-global';
  begin
    insert into public.agent_registry select (seed).*;
    raise exception 'controller insert unexpectedly accepted';
  exception when check_violation then
    get stacked diagnostics rejected = constraint_name;
    if rejected <> 'agent_registry_no_whatsapp_controller' then raise; end if;
  end;
  seed.agent_code := 'settings-test-' || seed.id::text;
  seed.created_by := null;
  begin
    insert into public.agent_registry select (seed).*;
    raise exception 'insert without author unexpectedly accepted';
  exception when check_violation then
    if sqlerrm not like 'Agent creation requires%' then raise; end if;
  end;
  select organization_id into strict company from public.whatsapp_behavior_settings
    where organization_id is not null limit 1;
  select count(*) into v_before from public.whatsapp_behavior_versions where organization_id=company;
  update public.whatsapp_behavior_settings set prompt=prompt||' [rollback]' where organization_id=company;
  if (select count(*) from public.whatsapp_behavior_versions where organization_id=company) <> v_before+1
    then raise exception 'missing settings history'; end if;
  raise notice 'Creator, reserved codes, history: OK';
end $test$;
set local role anon;
do $$ begin
  if has_table_privilege('anon','public.whatsapp_behavior_settings','select') then
    raise exception 'Unexpected anonymous access';
  end if;
end $$;
reset role;
set local role authenticated;
do $$ begin
  if exists(select 1 from public.whatsapp_behavior_settings) then
    raise exception 'Unscoped user sees company data';
  end if;
end $$;
reset role;
rollback;
