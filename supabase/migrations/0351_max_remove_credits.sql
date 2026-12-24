-- Max can remove AI credits: signed preview and confirmation, same rules as the admin panel.
alter table public.max_operation_receipts drop constraint max_operation_receipts_action_check,
 add constraint max_operation_receipts_action_check check(action in ('grant','edit_rule','edit_prompt','edit_price','block_access','unblock_access','agent_power','remove_credits'));

create function public.max_internal_credit_removal(p_device uuid,p_stamp bigint,p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $rem$
declare
 actor_ uuid;
 op text:=p_input->>'action';
 entry public.max_operation_receipts%rowtype;
 org public.organizations%rowtype;
 w public.credit_wallets%rowtype;
 all_ boolean:=coalesce(p_input->'removeAll'='true'::jsonb,false);
 amount_ numeric;
 available_ numeric;
 reason_ text;
 label_ text;
 output_ jsonb;
begin
 select d.actor_id into actor_ from public.max_internal_identity d
 join public.profiles p on p.id=d.actor_id and p.is_platform_admin
 where d.id=p_device and d.operations_enabled and d.last_stamp=p_stamp and d.revoked_at is null
 and d.expires_at>now() and abs(extract(epoch from clock_timestamp())*1000-p_stamp)<60000
 for update of d;
 if not found then raise exception 'invalid binding'; end if;
 if op in ('confirm','receipt') then
   select * into entry from public.max_operation_receipts where id=(p_input->>'receiptId')::uuid
    and device=p_device and actor=actor_ and action='remove_credits' for update;
   if not found then return jsonb_build_object('error','Pedido desconhecido.'); end if;
   if entry.result is not null then return entry.result; end if;
   if entry.created_at<clock_timestamp()-interval '2 minutes' then return jsonb_build_object('error','Pedido expirado.'); end if;
   if op='receipt' then return jsonb_build_object('pending',true); end if;
   begin
     output_:=public.admin_remove_credits(entry.target,actor_,
       case when entry.proposal->'removeAll'='true'::jsonb then null else (entry.proposal->>'creditsRemoved')::numeric end,
       entry.id,entry.proposal->>'reason');
   exception when raise_exception then
     return jsonb_build_object('error',case sqlerrm
       when 'NO_CREDITS' then 'Este cliente não tem créditos disponíveis para retirar.'
       when 'INSUFFICIENT_CREDITS' then 'A quantidade é maior que o saldo disponível.'
       when 'AUTOMATIC_TOPUP_ACTIVE' then 'Este cliente tem recarga automática ativa e a retirada geraria cobrança no cartão dele. Desative a recarga antes.'
       else 'Retirada recusada. O saldo não foi alterado.' end);
   end;
   output_:=jsonb_build_object('transactionId',output_->'transactionId','removed',output_->'amountCredits','balance',output_->'balanceAfterCredits',
     'applied',true,'receiptId',entry.id,'label',entry.label,'action',entry.action);
   update public.max_operation_receipts set result=output_,applied_at=now() where id=entry.id;
   return output_;
 elsif op is distinct from 'remove_credits' then raise exception 'unsupported action';
 end if;
 reason_:=trim(coalesce(p_input->>'reason',''));
 if length(reason_) not between 3 and 240 then return jsonb_build_object('error','Informe um motivo de 3 a 240 caracteres.'); end if;
 select * into org from public.organizations where id=(p_input->>'organizationId')::uuid and status<>'archived';
 if not found then return jsonb_build_object('error','Empresa indisponível.'); end if;
 select * into w from public.credit_wallets where organization_id=coalesce(org.billing_organization_id,org.id);
 available_:=greatest(coalesce(w.balance_credits,0)-coalesce(w.reserved_credits,0),0);
 if available_<=0 then return jsonb_build_object('error','Este cliente não tem créditos disponíveis para retirar.'); end if;
 if all_ then amount_:=available_;
 else
   if jsonb_typeof(p_input->'amount') is distinct from 'number' then return jsonb_build_object('error','Informe a quantidade ou peça para retirar todo o saldo.'); end if;
   amount_:=(p_input->>'amount')::numeric;
   if amount_<=0 or scale(amount_)>6 then return jsonb_build_object('error','Informe uma quantidade positiva.'); end if;
   if amount_>available_ then return jsonb_build_object('error','A quantidade é maior que o saldo disponível de '||trim_scale(available_)||'.'); end if;
 end if;
 select concat_ws(' / ',org.name,(select full_name from public.profiles where id=org.owner_id)) into label_;
 insert into public.max_operation_receipts(device,actor,action,target,label,proposal)
   values(p_device,actor_,'remove_credits',org.id,label_,jsonb_build_object('creditsRemoved',amount_,'removeAll',all_,'previous',w.balance_credits,'next',w.balance_credits-amount_,'reason',reason_))
   returning * into entry;
 return jsonb_build_object('preview',true,'id',entry.id,'label',label_,'target',org.id,'change',entry.proposal);
end $rem$;
revoke all on function public.max_internal_credit_removal(uuid,bigint,jsonb) from public,anon,authenticated,service_role;

create or replace function public.max_internal_operation(p_device uuid,p_stamp bigint,p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $wrap$
begin
 if p_input->>'action'='remove_credits' or (p_input->>'action' in ('confirm','receipt') and exists(
   select 1 from public.max_operation_receipts where device=p_device and id=(p_input->>'receiptId')::uuid and action='remove_credits'
 )) then return public.max_internal_credit_removal(p_device,p_stamp,p_input); end if;
 if p_input->>'action' in ('confirm','receipt') and not exists(
   select 1 from public.max_operation_receipts where device=p_device and id=(p_input->>'receiptId')::uuid
   and action in ('grant','edit_rule','edit_prompt')
 ) then return jsonb_build_object('error','Pedido desconhecido.'); end if;
 return public.max_internal_operation_v2(p_device,p_stamp,p_input);
end $wrap$;
revoke all on function public.max_internal_operation(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.max_internal_operation(uuid,bigint,jsonb) to service_role;
notify pgrst,'reload schema';
