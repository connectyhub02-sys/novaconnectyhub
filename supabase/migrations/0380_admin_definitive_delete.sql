begin;
-- An administrator's deletion is definitive: nothing of the company stays, except the receipts written in the audit log.
-- A deletion made by the client only archives the company (status = 'archived') and can still be restored.
create or replace function public.purge_companies(p_actor uuid, orgs uuid[])
returns uuid[] language plpgsql security definer set search_path = public, pg_temp as $$
declare t record; again boolean; last_error text; people uuid[];
begin
  -- The files of a lead are kept under the lead's own id, so the caller needs these to erase them.
  select coalesce(array_agg(id), '{}') into people from leads where organization_id = any(orgs);
  perform 1 from organizations where id = any(orgs) for update;
  if exists (select 1 from organizations where billing_organization_id = any(orgs) and not id = any(orgs)) then
    raise exception 'Este cliente paga por outra empresa. Desvincule antes de excluir.';
  end if;
  if exists (select 1 from billing_pix_authorizations where organization_id = any(orgs) and state in ('preparing', 'dispatching', 'unknown', 'CREATED', 'ACTIVE')) then
    raise exception 'Este cliente tem Pix automático em aberto. Cancele antes de excluir.';
  end if;
  if exists (select 1 from billing_payments where organization_id = any(orgs) and status = 'in_process')
    or exists (select 1 from billing_card_attempts where organization_id = any(orgs) and state in ('processing', 'unknown', 'pending'))
    or exists (select 1 from billing_payments p where p.organization_id = any(orgs) and p.payload->>'pix_creation_pending' = 'true'
      and not exists (select 1 from billing_pix_authorizations a where a.payment_id = p.id)) then
    raise exception 'Este cliente tem uma cobrança em andamento. Aguarde ou cancele antes de excluir.';
  end if;
  -- These providers keep charging on their own, even after the company is gone from here.
  if exists (select 1 from organization_subscriptions where organization_id = any(orgs) and status = 'active' and billing_provider not in ('admin_manual', 'asaas')) then
    raise exception 'Este cliente tem uma assinatura que cobra sozinha. Cancele antes de excluir.';
  end if;
  if exists (select 1 from whatsapp_instances where organization_id = any(orgs) and status = 'connected') then
    raise exception 'Este cliente tem WhatsApp conectado. Desconecte antes de excluir.';
  end if;

  insert into maintenance_audit_logs (actor_id, event_type, target_table, target_id, metadata)
  select p_actor, 'admin.company.purged', 'organizations', o.id, jsonb_build_object('name', o.name, 'payments', coalesce((
    select jsonb_agg(jsonb_build_object('provider', p.provider, 'provider_payment_id', p.provider_payment_id, 'status', p.status, 'amount_brl', p.amount_brl, 'paid_at', p.paid_at))
    from billing_payments p where p.organization_id = o.id and p.status in ('approved', 'refunded')), '[]'))
  from organizations o where o.id = any(orgs);

  -- Rows without a company of their own that hold a row of these companies: receipts of a charge, keys of a project and so on.
  for pass in 1..4 loop
    again := false;
    for t in
      select k.conrelid::regclass::text child, k.confrelid::regclass::text parent, c.attname child_column, r.attname parent_column
      from pg_constraint k join pg_attribute c on c.attrelid = k.conrelid and c.attnum = k.conkey[1] join pg_attribute r on r.attrelid = k.confrelid and r.attnum = k.confkey[1]
      where k.contype = 'f' and k.confdeltype in ('a', 'r') and cardinality(k.conkey) = 1 and k.connamespace = 'public'::regnamespace
        and not exists (select 1 from pg_attribute o where o.attrelid = k.conrelid and o.attname = 'organization_id' and not o.attisdropped)
        and exists (select 1 from pg_attribute o where o.attrelid = k.confrelid and o.attname = 'organization_id' and not o.attisdropped)
    loop
      begin
        execute format('delete from %s where %I in (select %I from %s where organization_id = any($1))', t.child, t.child_column, t.parent_column, t.parent) using orgs;
      exception when foreign_key_violation then again := true; last_error := t.child;
      end;
    end loop;
    exit when not again;
  end loop;
  if again then raise exception 'Não foi possível apagar tudo (%). Nada foi apagado.', last_error; end if;
  delete from billing_pix_authorizations where organization_id = any(orgs);
  -- The charges go before the invoices: invoice items refuse to leave while a charge is marked as opening.
  delete from billing_card_attempts where organization_id = any(orgs);
  delete from billing_payments where organization_id = any(orgs);

  -- Tables that would hold the company back, or keep its rows without an owner. Some depend on others, hence the passes.
  for pass in 1..6 loop
    again := false;
    for t in
      select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name)
      where c.table_schema = 'public' and x.table_type = 'BASE TABLE' and c.column_name = 'organization_id' and c.udt_name = 'uuid'
        and not exists (select 1 from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
          where k.contype = 'f' and k.confdeltype = 'c' and k.confrelid = 'public.organizations'::regclass
            and k.conrelid = format('public.%I', c.table_name)::regclass and a.attname = 'organization_id')
      order by 1
    loop
      begin
        execute format('delete from public.%I where organization_id = any($1)', t.table_name) using orgs;
      exception when foreign_key_violation then again := true; last_error := t.table_name;
      end;
    end loop;
    exit when not again;
  end loop;
  if again then raise exception 'Não foi possível apagar tudo (%). Nada foi apagado.', last_error; end if;
  -- Removing an item touches its order, which must still have its conversation at that moment.
  delete from sales_catalog_order_items where organization_id = any(orgs);
  delete from sales_catalog_orders where organization_id = any(orgs);
  delete from organizations where id = any(orgs);
  return people;
end $$;

create or replace function public.admin_delete_customer(p_actor uuid, p_user uuid, p_companies boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
set statement_timeout = '170s' set lock_timeout = '5s' as $$
declare orgs uuid[]; names text[]; people uuid[] := '{}';
begin
  if not exists (select 1 from profiles where id = p_actor and is_platform_admin) then raise exception 'Acesso administrativo obrigatório.'; end if;
  if p_actor = p_user or exists (select 1 from profiles where id = p_user and is_platform_admin) then
    raise exception 'Usuários administradores da plataforma não podem ser excluídos por este painel.';
  end if;
  -- Platform companies created under a customer's session belong to the platform.
  update organizations set owner_id = p_actor where owner_id = p_user and plan_code = 'internal';

  select coalesce(array_agg(o.id), '{}'), coalesce(array_agg(o.name order by (o.status = 'archived'), o.created_at desc), '{}') into orgs, names
  from organizations o join organization_members m on m.organization_id = o.id
  where p_companies and o.plan_code is distinct from 'internal' and m.user_id = p_user and (m.role = 'owner' or o.owner_id = p_user);

  if p_companies then
    if cardinality(orgs) = 0 then raise exception 'Este usuário não é dono de nenhum cliente/workspace.'; end if;
    if exists (select 1 from organization_members where organization_id = any(orgs) and user_id <> p_user) then
      raise exception 'Este cliente possui outros usuários vinculados. Remova os demais antes de excluir.';
    end if;
    people := purge_companies(p_actor, orgs);
  end if;

  -- What the platform itself recorded about this person: browsing, location and account notices. Other companies keep their own history.
  delete from intelligence_events where payload @> jsonb_build_object('user_id', p_user) and organization_id is null;
  delete from intelligence_events where payload @> jsonb_build_object('customer_user_id', p_user) and source_type = 'platform_customer';
  delete from site_visitors where user_id = p_user and organization_id is null;
  delete from push_subscriptions where user_id = p_user and organization_id is null;
  delete from platform_customer_journey where user_id = p_user;
  delete from platform_customer_identities where user_id = p_user;
  update automation_policies set updated_by = null where updated_by = p_user;
  return jsonb_build_object('companies', cardinality(orgs), 'name', names[1], 'ids', to_jsonb(orgs), 'leads', to_jsonb(people));
end $$;

-- Only what the client had already deleted. The owner keeps the login and the other companies.
create or replace function public.admin_purge_archived_company(p_actor uuid, p_company uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
set statement_timeout = '170s' set lock_timeout = '5s' as $$
begin
  if not exists (select 1 from profiles where id = p_actor and is_platform_admin) then raise exception 'Acesso administrativo obrigatório.'; end if;
  if not exists (select 1 from organizations where id = p_company and status = 'archived' and plan_code is distinct from 'internal') then
    raise exception 'Empresa não encontrada entre as excluídas.';
  end if;
  return jsonb_build_object('leads', to_jsonb(purge_companies(p_actor, array[p_company])));
end $$;

revoke all on function public.purge_companies(uuid, uuid[]) from public, anon, authenticated, service_role;
revoke all on function public.admin_delete_customer(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.admin_purge_archived_company(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_customer(uuid, uuid, boolean), public.admin_purge_archived_company(uuid, uuid) to service_role;
notify pgrst, 'reload schema';
commit;
