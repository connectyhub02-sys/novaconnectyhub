-- Internal, signed pricing operations. Only the latest active version can be edited.
alter table public.max_operation_receipts drop constraint max_operation_receipts_action_check,
 add constraint max_operation_receipts_action_check check(action in ('grant','edit_rule','edit_prompt','edit_price'));

create function public.max_internal_prices(p_device uuid,p_stamp bigint,p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public set timezone='UTC' as $prices$
declare
 actor_ uuid;
 op text:=p_input->>'action';
 args jsonb:=p_input;
 entry public.max_operation_receipts%rowtype;
 kind_ text;
 target_ uuid;
 field_ text;
 amount_ numeric;
 rows_ jsonb;
 item jsonb;
 proposal_ jsonb;
 output_ jsonb;
 saved uuid;
begin
 select d.actor_id into actor_ from public.max_internal_identity d
 join public.profiles p on p.id=d.actor_id and p.is_platform_admin
 where d.id=p_device and d.operations_enabled and d.last_stamp=p_stamp and d.revoked_at is null
 and d.expires_at>now() and abs(extract(epoch from clock_timestamp())*1000-p_stamp)<60000
 for update of d;
 if not found or p_input?'organizationId' then raise exception 'invalid binding'; end if;
 if op in ('confirm_price','price_receipt') then
   select * into entry from public.max_operation_receipts where id=(args->>'receiptId')::uuid
    and device=p_device and actor=actor_ and action='edit_price' for update;
   if not found then return jsonb_build_object('error','Pedido desconhecido.'); end if;
   if entry.result is not null then return entry.result; end if;
   if entry.created_at<clock_timestamp()-interval '2 minutes' then return jsonb_build_object('error','Pedido expirado.'); end if;
   if op='price_receipt' then return jsonb_build_object('pending',true); end if;
   args:=entry.proposal;
 elsif op is null or op not in ('pricing','edit_price') then raise exception 'unsupported action';
 end if;
 kind_:=coalesce(args->>'kind','rate');
 target_:=(args->>'rateId')::uuid;
 if kind_ not in ('rate','ai','fixed') then raise exception 'invalid kind'; end if;
 if op<>'pricing' then
   if target_ is null then return jsonb_build_object('error','Selecione uma tarifa.'); end if;
   if kind_='ai' then
     -- Serialize version creation, including concurrent inserts by the panel.
     lock table public.ai_operation_rates in share row exclusive mode;
   elsif kind_='rate' then perform 1 from public.billing_rates where id=target_ for update;
   else perform 1 from public.platform_fixed_costs where id=target_ for update;
   end if;
 end if;
 with latest as (
   select distinct on (model_id,meter,plan_code) * from public.ai_operation_rates
    where kind_='ai' and active and effective_from<=now() and (effective_to is null or effective_to>now())
    order by model_id,meter,plan_code,effective_from desc,id
 ), prices as (
   select a.id,md5(to_jsonb(a)::text) as version,concat_ws(' / ',a.model_id,a.meter,coalesce(a.plan_code,'geral')) as label,
      jsonb_build_object('provider_cost',a.provider_cost,'credit_price',a.credit_price) as fields,
      null::text as source from latest a
   union all
   select r.id,md5(to_jsonb(r)::text),concat_ws(' / ',f.feature_code,f.name,m.provider_model_id,r.unit,coalesce(r.plan_code,'geral'),r.currency),
      jsonb_build_object('connecty_price_per_unit',r.connecty_price_per_unit) ||
      case when r.metadata->>'provider_cost_source_rate_id' is null then jsonb_build_object('provider_cost_per_unit',r.provider_cost_per_unit) else '{}'::jsonb end,
      r.metadata->>'provider_cost_source_rate_id'
    from public.billing_rates r left join public.provider_models m on m.id=r.model_id left join public.provider_features f on f.id=r.feature_id
    where kind_='rate' and r.active and r.effective_from<=now() and (r.effective_to is null or r.effective_to>now())
   union all
   select c.id,md5(to_jsonb(c)::text),concat_ws(' / ',c.name,c.provider,c.currency,'mensal'),
      jsonb_build_object('monthly_amount',c.monthly_amount),null from public.platform_fixed_costs c where kind_='fixed' and c.active
 ) select coalesce(jsonb_agg(x),'[]'::jsonb) into rows_ from (
    select id as "rateId",kind_ as kind,version,label,fields,source as "providerCostSourceRateId" from prices
     where (target_ is null or id=target_) and (op<>'pricing' or strpos(lower(label),lower(coalesce(args->>'query','')))>0)
     order by label,id limit 20 offset case when op='pricing' then greatest(0,least(100000,coalesce((args->>'offset')::int,0))) else 0 end
 ) x;
 if op='pricing' then return jsonb_build_object('items',rows_,'kind',kind_); end if;
 item:=rows_->0;
 if item is null or (args->>'version') is distinct from (item->>'version') then
   return jsonb_build_object('error','Tarifa indisponível ou alterada. Consulte novamente.');
 end if;
 field_:=args->>'field';
 amount_:=(args->>'amount')::numeric;
 if field_ is null or not ((item->'fields')?field_) or amount_ is null or amount_<0 or amount_>1000000
    or (amount_=0 and field_ in ('credit_price','connecty_price_per_unit'))
    or amount_<>round(amount_,case kind_ when 'ai' then 12 when 'fixed' then 2 else 8 end)
    or length(trim(coalesce(args->>'reason',''))) not between 3 and 240 then
    return jsonb_build_object('error','Confira campo, motivo, valor e precisão da tarifa.');
 end if;
 proposal_:=jsonb_build_object('kind',kind_,'rateId',target_,'version',item->>'version','field',field_,
     'previous',item->'fields'->field_,'amount',amount_,'reason',args->>'reason');
 if op='edit_price' then
    insert into public.max_operation_receipts(device,actor,action,target,label,proposal)
      values(p_device,actor_,op,target_,item->>'label',proposal_) returning * into entry;
    return jsonb_build_object('preview',true,'id',entry.id,'label',entry.label,'target',target_,'change',proposal_);
 end if;
 if proposal_ is distinct from entry.proposal or entry.label is distinct from (item->>'label') then
    return jsonb_build_object('error','Proposta alterada.');
 end if;
 if kind_='ai' then
   insert into public.ai_operation_rates(model_id,meter,plan_code,provider_cost,credit_price,effective_from,effective_to,metadata)
    select model_id,meter,plan_code,case when field_='provider_cost' then amount_ else provider_cost end,
      case when field_='credit_price' then amount_ else credit_price end,clock_timestamp(),effective_to,
      jsonb_build_object('configured_by',actor_,'source','max_internal','receipt',entry.id)
    from public.ai_operation_rates where id=target_ returning id into saved;
 elsif kind_='rate' then
   update public.billing_rates set provider_cost_per_unit=case when field_='provider_cost_per_unit' then amount_ else provider_cost_per_unit end,
     connecty_price_per_unit=case when field_='connecty_price_per_unit' then amount_ else connecty_price_per_unit end,
     updated_at=clock_timestamp() where id=target_ returning id into saved;
 else
   update public.platform_fixed_costs set monthly_amount=amount_,updated_by=actor_,updated_at=clock_timestamp()
    where id=target_ returning id into saved;
 end if;
 if saved is null then raise exception 'rate unavailable'; end if;
 insert into public.maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata) values
    (actor_,'billing.max.rate.updated',case kind_ when 'ai' then 'ai_operation_rates' when 'rate' then 'billing_rates' else 'platform_fixed_costs' end,
     saved,proposal_||jsonb_build_object('receipt',entry.id,'source','max_internal'));
 output_:=jsonb_build_object('applied',true,'receiptId',entry.id,'label',entry.label,'action',entry.action,'savedId',saved,'change',proposal_);
 update public.max_operation_receipts set result=output_,applied_at=clock_timestamp() where id=entry.id;
 return output_;
end
$prices$;
revoke all on function public.max_internal_prices(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.max_internal_prices(uuid,bigint,jsonb) to service_role;
notify pgrst,'reload schema';
