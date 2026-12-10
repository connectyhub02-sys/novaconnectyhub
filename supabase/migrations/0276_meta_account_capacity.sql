-- Observed usage only: Meta remains authoritative for the shared portfolio limit.
create index if not exists meta_receipts_recent_delivery on public.meta_whatsapp_receipts(occurred_at,phone_number_id,provider_message_id) where status in ('delivered','read');
create function public.meta_account_capacity_usage(p_org uuid,p_phones text[])
returns jsonb language sql security definer set search_path=public stable as $$
 with owned as materialized (
  select phone_number_id from meta_whatsapp_connections where organization_id=p_org and phone_number_id=any(p_phones)
 ), delivered as materialized (
  select m.phone,m.phone_number_id,m.occurred_at,
   coalesce((select min(r.occurred_at) from meta_whatsapp_receipts r where r.phone_number_id=m.phone_number_id and r.provider_message_id=m.provider_message_id and r.status='delivered'),
            (select min(r.occurred_at) from meta_whatsapp_receipts r where r.phone_number_id=m.phone_number_id and r.provider_message_id=m.provider_message_id and r.status='read')) delivery_at
  from meta_whatsapp_messages m where m.organization_id=p_org and m.phone_number_id in (select * from owned)
   and m.direction='outbound' and m.message_type='template' and m.status in ('delivered','read')
   and exists(select 1 from meta_whatsapp_receipts r where r.phone_number_id=m.phone_number_id and r.provider_message_id=m.provider_message_id and r.status in ('delivered','read') and r.occurred_at>now()-interval '24 hours' and r.occurred_at<=now())
   and not exists(select 1 from meta_whatsapp_messages i where i.organization_id=p_org and i.phone_number_id=m.phone_number_id and i.phone=m.phone and i.direction='inbound' and i.occurred_at>m.occurred_at-interval '24 hours' and i.occurred_at<=m.occurred_at)
   and not exists(select 1 from meta_whatsapp_receipts r where r.phone_number_id=m.phone_number_id and r.provider_message_id=m.provider_message_id and r.pricing->>'type' in ('free_customer_service','free_entry_point'))
 ), recipients as materialized (
  select phone,max(delivery_at) delivery_at from delivered where delivery_at>now()-interval '24 hours' and delivery_at<=now() group by phone
 ), pending as (
  select distinct m.phone from meta_whatsapp_messages m where m.organization_id=p_org and m.phone_number_id in (select * from owned)
   and m.direction='outbound' and m.message_type='template' and m.status in ('sending','accepted','sent','uncertain')
   and m.occurred_at>now()-interval '24 hours' and m.occurred_at<=now()
   and not exists(select 1 from recipients r where r.phone=m.phone)
   and not exists(select 1 from meta_whatsapp_messages i where i.organization_id=p_org and i.phone_number_id=m.phone_number_id and i.phone=m.phone and i.direction='inbound' and i.occurred_at>m.occurred_at-interval '24 hours' and i.occurred_at<=m.occurred_at)
 ) select jsonb_build_object('observedRecipients',(select count(*) from recipients),'pendingRecipients',(select count(*) from pending),
  'observedAt',now(),'windowStart',now()-interval '24 hours','nextObservedReleaseAt',(select min(delivery_at)+interval '24 hours' from recipients));
$$;
revoke all on function public.meta_account_capacity_usage(uuid,text[]) from public,anon,authenticated;
grant execute on function public.meta_account_capacity_usage(uuid,text[]) to service_role;
