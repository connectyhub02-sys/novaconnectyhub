-- Signed desktop controls. Separate preview/confirmation, same semantics as customer-control.
alter table public.max_operation_receipts drop constraint max_operation_receipts_action_check,
 add constraint max_operation_receipts_action_check check(action in ('grant','edit_rule','edit_prompt','edit_price','block_access','unblock_access','agent_power'));

-- Do not let another receipt family fall through the v2 rule handler.
alter function public.max_internal_operation(uuid,bigint,jsonb) rename to max_internal_operation_v2;
revoke all on function public.max_internal_operation_v2(uuid,bigint,jsonb) from public,anon,authenticated,service_role;
create function public.max_internal_operation(p_device uuid,p_stamp bigint,p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $wrap$
begin
 if p_input->>'action' in ('confirm','receipt') and not exists(
   select 1 from public.max_operation_receipts where device=p_device and id=(p_input->>'receiptId')::uuid
   and action in ('grant','edit_rule','edit_prompt')
 ) then return jsonb_build_object('error','Pedido desconhecido.'); end if;
 return public.max_internal_operation_v2(p_device,p_stamp,p_input);
end $wrap$;
revoke all on function public.max_internal_operation(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.max_internal_operation(uuid,bigint,jsonb) to service_role;

create function public.max_internal_control(p_device uuid,p_stamp bigint,p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public set timezone='UTC' as $ctl$
declare
 actor_ uuid;
 op text:=p_input->>'action';
 confirm_ boolean:=op='confirm_control';
 args jsonb:=p_input;
 entry public.max_operation_receipts%rowtype;
 org_ uuid;
 org public.organizations%rowtype;
 ag public.agent_registry%rowtype;
 snapshot_ jsonb;
 label_ text;
 target_ uuid;
 enabled_ boolean;
 before_ boolean;
 next_ text;
 reason_ text;
 proposal_ jsonb;
 output_ jsonb;
begin
 select d.actor_id into actor_ from public.max_internal_identity d
 join public.profiles p on p.id=d.actor_id and p.is_platform_admin
 where d.id=p_device and d.operations_enabled and d.last_stamp=p_stamp and d.revoked_at is null
 and d.expires_at>now() and abs(extract(epoch from clock_timestamp())*1000-p_stamp)<60000
 for update of d;
 if not found then raise exception 'invalid binding'; end if;
 if op in ('confirm_control','control_receipt') then
   select * into entry from public.max_operation_receipts where id=(p_input->>'receiptId')::uuid
    and device=p_device and actor=actor_ and action in ('agent_power','block_access','unblock_access') for update;
   if not found then return jsonb_build_object('error','Pedido desconhecido.'); end if;
   if entry.result is not null then return entry.result; end if;
   if entry.created_at<clock_timestamp()-interval '2 minutes' then return jsonb_build_object('error','Pedido expirado.'); end if;
   if op='control_receipt' then return jsonb_build_object('pending',true); end if;
   args:=entry.proposal;
   op:=entry.action;
 elsif op is null or op not in ('customer_state','agent_power','block_access','unblock_access') then raise exception 'unsupported action';
 end if;
 org_:=(args->>'organizationId')::uuid;
 if org_ is not null or op<>'agent_power' then
   select * into org from public.organizations where id=org_ and status<>'archived'
     and plan_code is distinct from 'internal' and slug is distinct from 'connectyhub-internal' for update;
   if not found then return jsonb_build_object('error','Empresa indisponível.'); end if;
 end if;
 reason_:=trim(coalesce(args->>'reason',''));
 if op<>'customer_state' and length(reason_) not between 3 and 240 then
   return jsonb_build_object('error','Informe um motivo de 3 a 240 caracteres.');
 end if;
 if op='agent_power' then
   enabled_:=(args->>'enabled')::boolean;
   if jsonb_typeof(args->'enabled') is distinct from 'boolean' then return jsonb_build_object('error','Informe se deseja ligar ou desligar.'); end if;
   select * into ag from public.agent_registry where id=(args->>'agentId')::uuid and status<>'archived'
      and ((org_ is null and organization_id is null and scope='platform') or
           (org_ is not null and organization_id=org_ and scope='organization')) for update;
   if not found or ag.agent_code='agente-whatsapp-global'
      or jsonb_typeof(ag.metadata->'whatsapp_behavior_config') is distinct from 'object'
      or jsonb_typeof(ag.metadata->'whatsapp_behavior_config'->'agentEnabled') is distinct from 'boolean' then
     return jsonb_build_object('error','Agente de atendimento não identificado neste escopo.');
   end if;
   before_:=(ag.metadata->'whatsapp_behavior_config'->>'agentEnabled')::boolean;
   if enabled_ and org.status in ('blocked','suspended','inactive') then return jsonb_build_object('error','Empresa suspensa ou inativa.'); end if;
   target_:=ag.id;
   label_:=concat_ws(' / ',coalesce(org.name,'ConnectyHub'),ag.name);
   if before_=enabled_ and not confirm_ then
     return jsonb_build_object('unchanged',true,'enabled',before_,'label',label_,'agentId',target_); end if;
   proposal_:=jsonb_build_object('organizationId',org_,'agentId',ag.id,'previous',before_,'enabled',enabled_,
     'version',md5(to_jsonb(ag)::text),'reason',reason_);
 else
   perform 1 from public.organization_subscriptions where organization_id=org_ order by id for update;
   perform 1 from public.credit_wallets where organization_id=org_ for update;
   snapshot_:=jsonb_build_object('organizationId',org_,'company',org.name,'status',org.status,'plan',org.plan_code,
     'billingOrganizationId',coalesce(org.billing_organization_id,org_),
     'wallet',(select status from public.credit_wallets where organization_id=org_),
     'subscriptions',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',subscription_kind,'status',status) order by id),'[]')
        from public.organization_subscriptions where organization_id=org_));
   if op='customer_state' then
     return snapshot_||jsonb_build_object('agents',(select coalesce(jsonb_agg(jsonb_build_object('agentId',id,'name',name,
      'enabled',metadata->'whatsapp_behavior_config'->'agentEnabled','version',updated_at) order by name,id),'[]')
      from public.agent_registry where organization_id=org_ and scope='organization' and status<>'archived'
       and agent_code is distinct from 'agente-whatsapp-global'
       and jsonb_typeof(metadata->'whatsapp_behavior_config'->'agentEnabled')='boolean'));
   end if;
   if org.owner_id=actor_ or exists(select 1 from public.profiles where id=org.owner_id and is_platform_admin) then
     return jsonb_build_object('error','Não altere a própria conta ou uma organização administrativa.');
   end if;
   if org.billing_organization_id is not null and org.billing_organization_id<>org_ then
     return jsonb_build_object('error','A empresa usa outra conta pagadora. Confirme o alcance com o titular.');
   end if;
   if op='unblock_access' and org.status not in ('suspended','blocked') then
     return jsonb_build_object('error','A empresa não está bloqueada.'); end if;
   if op='block_access' and org.status in ('blocked','suspended') then
     return jsonb_build_object('unchanged',true,'status',org.status,'company',org.name); end if;
   target_:=org_;
   label_:=org.name;
   next_:=case when op='block_access' then 'suspended' when org.plan_code='trial' then 'trial' else 'active' end;
   proposal_:=jsonb_build_object('organizationId',org_,'reason',reason_,'previous',org.status,'next',next_,
     'version',md5(snapshot_::text||to_jsonb(org)::text),'loginRemainsAvailable',true,
     'wallet',case when op='block_access' then 'blocked' else 'active' end,
     'subscriptionsAffected',(select count(*) from public.organization_subscriptions where organization_id=org_
      and ((op='block_access' and subscription_kind='plan' and status in ('pending','active','past_due','incomplete'))
       or (op='unblock_access' and status in ('paused','past_due','incomplete')))),
     'linkedCompanies',(select count(*) from public.organizations where billing_organization_id=org_ and id<>org_ and status<>'archived'));
 end if;
 if not confirm_ then
   insert into public.max_operation_receipts(device,actor,action,target,label,proposal)
    values(p_device,actor_,op,target_,label_,proposal_) returning * into entry;
   return jsonb_build_object('preview',true,'id',entry.id,'label',label_,'target',target_,'change',proposal_);
 end if;
 if proposal_ is distinct from entry.proposal or label_ is distinct from entry.label or target_ is distinct from entry.target then
   return jsonb_build_object('error','Dados alterados. Consulte novamente.');
 end if;
 if op='agent_power' then
   update public.agent_registry set metadata=jsonb_set(metadata,'{whatsapp_behavior_config,agentEnabled}',to_jsonb(enabled_),false),
     updated_at=clock_timestamp() where id=target_ returning * into ag;
   if ag.metadata->'whatsapp_behavior_config'->'agentEnabled' is distinct from to_jsonb(enabled_) then raise exception 'control mismatch'; end if;
   output_:=jsonb_build_object('enabled',enabled_,'agentId',target_,'organizationId',org_);
 else
   update public.organizations set status=next_,updated_at=clock_timestamp() where id=org_;
   if op='block_access' then
     update public.organization_subscriptions set status='paused' where organization_id=org_ and subscription_kind='plan' and status in ('pending','active','past_due','incomplete');
     update public.credit_wallets set status='blocked' where organization_id=org_;
   else
     update public.organization_subscriptions set status='active' where organization_id=org_ and status in ('paused','past_due','incomplete');
     update public.credit_wallets set status='active' where organization_id=org_;
   end if;
   output_:=jsonb_build_object('organizationId',org_,'status',next_,'loginRemainsAvailable',true,
     'wallet',(select status from public.credit_wallets where organization_id=org_));
 end if;
 insert into public.maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata) values
   (actor_,case when op='agent_power' then 'agent.whatsapp_power_updated' else 'billing.customer_control.'||op end,
    case when op='agent_power' then 'agent_registry' else 'organizations' end,target_,
    proposal_||jsonb_build_object('receipt',entry.id,'source','max_internal'));
 output_:=output_||jsonb_build_object('applied',true,'receiptId',entry.id,'action',op,'label',entry.label);
 update public.max_operation_receipts set result=output_,applied_at=clock_timestamp() where id=entry.id;
 return output_;
end $ctl$;
revoke all on function public.max_internal_control(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.max_internal_control(uuid,bigint,jsonb) to service_role;
notify pgrst,'reload schema';
