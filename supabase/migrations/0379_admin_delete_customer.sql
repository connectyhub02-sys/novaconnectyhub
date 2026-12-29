begin;
-- Removes every company of one customer, or none. The login is removed afterwards by the server.
create or replace function public.admin_delete_customer(p_actor uuid, p_user uuid, p_companies boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
set statement_timeout = '90s' set lock_timeout = '5s' as $$
declare orgs uuid[]; names text[];
begin
  if not exists (select 1 from profiles where id = p_actor and is_platform_admin) then raise exception 'Acesso administrativo obrigatório.'; end if;
  if p_actor = p_user or exists (select 1 from profiles where id = p_user and is_platform_admin) then
    raise exception 'Usuários administradores da plataforma não podem ser excluídos por este painel.';
  end if;

  select coalesce(array_agg(o.id), '{}'), coalesce(array_agg(o.name order by (o.status = 'archived'), o.created_at desc), '{}') into orgs, names
  from organizations o join organization_members m on m.organization_id = o.id
  where p_companies and m.user_id = p_user and (m.role = 'owner' or o.owner_id = p_user);

  if p_companies then
    if cardinality(orgs) = 0 then raise exception 'Este usuário não é dono de nenhum cliente/workspace.'; end if;
    perform 1 from organizations where id = any(orgs) for update;
    if exists (select 1 from organization_members where organization_id = any(orgs) and user_id <> p_user) then
      raise exception 'Este cliente possui outros usuários vinculados. Remova os demais antes de excluir.';
    end if;
    if exists (select 1 from organizations where billing_organization_id = any(orgs) and not id = any(orgs)) then
      raise exception 'Este cliente paga por outra empresa. Desvincule antes de excluir.';
    end if;
    if exists (select 1 from billing_payments where organization_id = any(orgs) and status in ('approved', 'refunded', 'in_process')) then
      raise exception 'Este cliente já fez pagamentos. Bloqueie a conta em Controle para manter o histórico financeiro.';
    end if;
    if exists (select 1 from billing_pix_authorizations where organization_id = any(orgs) and state in ('preparing', 'dispatching', 'unknown', 'CREATED', 'ACTIVE')) then
      raise exception 'Este cliente tem Pix automático em aberto. Cancele antes de excluir.';
    end if;
    if exists (select 1 from billing_card_attempts where organization_id = any(orgs) and state in ('processing', 'unknown', 'pending'))
      or exists (select 1 from billing_payments p where p.organization_id = any(orgs) and p.payload->>'pix_creation_pending' = 'true'
        and not exists (select 1 from billing_pix_authorizations a where a.payment_id = p.id)) then
      raise exception 'Este cliente tem uma cobrança em andamento. Aguarde ou cancele antes de excluir.';
    end if;
    if exists (select 1 from organization_subscriptions where organization_id = any(orgs) and status = 'active' and (current_period_end is null or current_period_end > now())) then
      raise exception 'Este cliente tem plano ativo. Cancele o plano antes de excluir.';
    end if;
    if exists (select 1 from whatsapp_instances where organization_id = any(orgs) and status = 'connected') then
      raise exception 'Este cliente tem WhatsApp conectado. Desconecte antes de excluir.';
    end if;

    -- Rows that would hold the company back and mean nothing without it.
    delete from sales_catalog_checkout_capabilities where organization_id = any(orgs);
    delete from wallet_alert_queue where organization_id = any(orgs);
    delete from wallet_alert_state where organization_id = any(orgs);
    delete from customer_agenda_requests where organization_id = any(orgs);
    delete from lead_reset_jobs where organization_id = any(orgs);
    delete from lead_commerce_offer_states where organization_id = any(orgs);
    delete from billing_pix_events where authorization_id in (select id from billing_pix_authorizations where organization_id = any(orgs));
    delete from billing_pix_payments where authorization_id in (select id from billing_pix_authorizations where organization_id = any(orgs));
    delete from billing_pix_authorizations where organization_id = any(orgs);
    -- The unpaid charges go first: invoice items refuse to leave while a charge is marked as opening.
    delete from account_billing_notice_outbox where organization_id = any(orgs);
    delete from billing_card_attempts where organization_id = any(orgs);
    delete from billing_payments where organization_id = any(orgs);
    delete from organizations where id = any(orgs);
  end if;

  delete from platform_customer_journey where user_id = p_user;
  delete from platform_customer_identities where user_id = p_user;
  update automation_policies set updated_by = null where updated_by = p_user;
  return jsonb_build_object('companies', cardinality(orgs), 'name', names[1]);
end $$;
revoke all on function public.admin_delete_customer(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_delete_customer(uuid, uuid, boolean) to service_role;
notify pgrst, 'reload schema';
commit;
