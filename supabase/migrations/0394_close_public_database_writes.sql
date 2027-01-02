-- The browser key only reads. Every write goes through the server (service_role) or a platform administrator.
-- Found on 2027-01-01: default privileges had reopened functions that earlier migrations closed, and the row rules
-- let any signed-up user join another company as owner or change its own plan through the public API.
do $$
declare
  f record;
  t record;
  -- Used by row rules, or by the signed-in panel itself; each one checks auth.uid().
  read_helpers text[] := array['is_platform_admin','is_organization_member','is_organization_admin','can_operate_organization'];
  signed_in text[] := array['my_workspace_contract_access','my_social_publishing_service','my_intelligence_service',
    'get_organization_storage_entitlement','get_social_storage_entitlement'];
begin
  for f in select p.oid::regprocedure as signature, p.proname::text as name from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prokind = 'f'
  loop
    if f.name = any(read_helpers) then continue; end if;
    execute format('revoke execute on function %s from public, anon', f.signature);
    if not f.name = any(signed_in) then execute format('revoke execute on function %s from authenticated', f.signature); end if;
  end loop;

  for t in select c.relname::text as name from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') loop
    execute format('revoke insert, update, delete, truncate on table public.%I from anon', t.name);
    execute format('revoke truncate on table public.%I from authenticated', t.name);
  end loop;

  -- Restrictive: added to the existing rules, never a new permission.
  for t in select distinct tablename::text as name from pg_policies
    where schemaname = 'public' and permissive = 'PERMISSIVE' and cmd <> 'SELECT'
      and coalesce(with_check, qual) is distinct from 'is_platform_admin()'
  loop
    execute format('drop policy if exists "insert only by platform admin" on public.%I', t.name);
    execute format('drop policy if exists "update only by platform admin" on public.%I', t.name);
    execute format('drop policy if exists "delete only by platform admin" on public.%I', t.name);
    execute format('create policy "insert only by platform admin" on public.%I as restrictive for insert to anon, authenticated with check (public.is_platform_admin())', t.name);
    execute format('create policy "update only by platform admin" on public.%I as restrictive for update to anon, authenticated using (public.is_platform_admin()) with check (public.is_platform_admin())', t.name);
    execute format('create policy "delete only by platform admin" on public.%I as restrictive for delete to anon, authenticated using (public.is_platform_admin())', t.name);
  end loop;
end $$;

-- New functions are born closed; the server keeps access.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public grant execute on functions to service_role;
alter default privileges for role postgres in schema public revoke insert, update, delete, truncate on tables from anon;
