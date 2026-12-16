-- Shared store tables, only for an explicitly accepted private Meta quote.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '12s';
create function public.create_meta_private_order(
  p_org uuid, p_agent uuid, p_lead uuid, p_thread uuid, p_preview uuid,
  p_message uuid, p_channel text, p_method text, p_items jsonb
) returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_item jsonb;
  v_total bigint := 0;
  v_session uuid;
  v_platform boolean;
  v_agent_meta jsonb;
  v_thread text;
  v_quoted jsonb;
begin
  if p_method not in ('pix','card') or p_channel not in ('instagram_direct','facebook_messenger')
     or coalesce(jsonb_array_length(p_items),0) not between 1 and 12 then raise exception 'invalid order'; end if;
  select provider_chat_id into strict v_thread from public.conversations
    where organization_id=p_org and id=p_thread and lead_id=p_lead and provider='meta'
      and channel=p_channel and whatsapp_instance_id is null for update;
  select metadata into strict v_agent_meta from public.agent_runs where id=p_preview
    and organization_id=p_org and agent_id=p_agent and run_status='completed'
    and metadata->>'meta_dispatch_status'='sent' and metadata->>'channel'=p_channel
    and metadata->>'providerChatId'=v_thread and metadata->>'conversationId'=p_thread::text
    and metadata->>'leadId'=p_lead::text and created_at>now()-interval '30 minutes';
  v_quoted:=v_agent_meta->'private_quote';
  if not coalesce((v_quoted->'methods') ? p_method,false)
    or jsonb_array_length(v_quoted->'lines') is distinct from jsonb_array_length(p_items)
    or (select id from public.conversation_messages where conversation_id=p_thread and organization_id=p_org
        order by occurred_at desc, created_at desc limit 1) is distinct from p_message
    or not exists(select from public.conversation_messages where id=p_message and conversation_id=p_thread
        and organization_id=p_org and direction='inbound' and lead_id=p_lead and provider='meta')
    or (select payload->>'agent_run_id' from public.conversation_messages where organization_id=p_org
        and conversation_id=p_thread and direction='outbound' order by occurred_at desc,created_at desc limit 1)
       is distinct from p_preview::text then raise exception 'stale confirmation'; end if;
  if exists(select from public.sales_catalog_orders where organization_id=p_org and conversation_id=p_thread
        and source='meta_private' and status in ('draft','pending_payment') and created_at>now()-interval '30 minutes') then
    raise exception 'pending checkout'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    if not exists(select from jsonb_array_elements(v_quoted->'lines') l where l->>'productId'=v_item->>'productId'
        and l->>'quantity'=v_item->>'quantity' and l->>'cents'=v_item->>'cents' and l->>'title'=v_item->>'title')
      or (v_item->>'quantity')::integer not between 1 and 99 or (v_item->>'cents')::bigint<=0 then raise exception 'changed quote'; end if;
    perform 1 from public.intelligence_memory where id=(v_item->>'productId')::uuid
      and organization_id=p_org and scope='organization' and memory_type='sales_catalog_item'
      and updated_at=(v_item->>'version')::timestamptz and metadata->>'status'='active' for share;
    if not found then raise exception 'catalog changed'; end if;
    v_total:=v_total+(v_item->>'quantity')::integer*(v_item->>'cents')::bigint;
  end loop;
  if v_total is distinct from (v_quoted->>'subtotal')::bigint or v_total<=0 or
    (select count(distinct t->>'productId') from jsonb_array_elements(p_items) t)<>jsonb_array_length(p_items)
    then raise exception 'invalid amount'; end if;
  v_platform:=p_items->0->>'platformProductId' is not null;
  v_session:=gen_random_uuid();
  insert into public.sales_catalog_orders(id,organization_id,conversation_id,lead_id,source,status,payment_status,
    fulfillment_status,subtotal,total,commercial_flow_type,revenue_owner_type,contains_platform_products,commission_eligible,metadata)
  values(p_preview,p_org,p_thread,p_lead,'meta_private','draft','pending','pending',
    round(v_total/100.0,2)::text,round(v_total/100.0,2)::text,
    p_items->0->>'flow',p_items->0->>'owner',v_platform,
    exists(select from jsonb_array_elements(p_items) i where i->>'commission'='true'),
    jsonb_build_object('created_from','meta_private','agent_id',p_agent,'channel',p_channel,
      'private_receipt_id',v_session,'checkout_confirmed_message_id',p_message,'checkout_confirmed_at',now(),
      'checkout_items_ready',true,'cart_total_cents',v_total,'preferred_payment_method',p_method,'currency','BRL'));
  insert into public.sales_catalog_order_items(order_id,organization_id,catalog_item_id,title,tag,sku_id,sku_code,
    quantity,unit_price,total,product_origin_type,commercial_flow_type,revenue_owner_type,commission_eligible,
    platform_product_id,attributes,fulfillment,metadata)
  select p_preview,p_org,(i->>'productId')::uuid,i->>'title',i->>'tag',(i->>'sku')::uuid,i->>'skuCode',
    (i->>'quantity')::integer,round((i->>'cents')::bigint/100.0,2)::text,
    round((i->>'cents')::bigint*(i->>'quantity')::integer/100.0,2)::text,i->>'origin',i->>'flow',i->>'owner',
    (i->>'commission')::boolean,(i->>'platformProductId')::uuid,i->'attributes',i->'fulfillment',i->'metadata'
    from jsonb_array_elements(p_items) i;
  return p_preview;
end $$;

create function public.pending_meta_private_receipts() returns table(order_id uuid, org_id uuid, receipt_id uuid)
language sql stable security invoker set search_path = public, pg_temp as $$
  select o.id,o.organization_id,(o.metadata->>'private_receipt_id')::uuid
    from public.sales_catalog_orders o
    where o.source='meta_private' and o.payment_status='confirmed' and o.status not in ('cancelled','draft')
    and o.updated_at>now()-interval '24 hours' and o.metadata->>'private_receipt_id' is not null
    and not exists(select from public.agent_runs r where r.id=(o.metadata->>'private_receipt_id')::uuid)
    order by o.updated_at desc limit 100
$$;
revoke all on function public.create_meta_private_order(uuid,uuid,uuid,uuid,uuid,uuid,text,text,jsonb), public.pending_meta_private_receipts() from public,anon,authenticated;
grant execute on function public.create_meta_private_order(uuid,uuid,uuid,uuid,uuid,uuid,text,text,jsonb), public.pending_meta_private_receipts() to service_role;
notify pgrst,'reload schema';
commit;
