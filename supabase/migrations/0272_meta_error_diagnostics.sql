alter table public.meta_whatsapp_messages add column error_details jsonb;
alter table public.meta_whatsapp_receipts add column error_details jsonb;
alter table public.meta_whatsapp_campaigns add column pause_details jsonb;
comment on column public.meta_whatsapp_messages.error_details is 'Sanitized provider diagnostics. Never store tokens, headers, OTP codes or request bodies.';
comment on column public.meta_whatsapp_receipts.error_details is 'Sanitized asynchronous Meta errors, retained even if webhook precedes send acknowledgement.';

create or replace function public.reconcile_meta_whatsapp_receipt(p_phone text,p_message text) returns void
language plpgsql security definer set search_path=public as $$
declare best text;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_phone||':'||p_message,0));
 select status into best from meta_whatsapp_receipts where phone_number_id=p_phone and provider_message_id=p_message
 order by case status when 'read' then 5 when 'delivered' then 4 when 'failed' then 3 when 'sent' then 2 else 0 end desc limit 1;
 if best is null then return; end if;
 update meta_whatsapp_messages set status=best,updated_at=now(),
 error_code=(select error_code from meta_whatsapp_receipts where phone_number_id=p_phone and provider_message_id=p_message and status=best),
 error_details=coalesce((select error_details from meta_whatsapp_receipts where phone_number_id=p_phone and provider_message_id=p_message and status='failed'),error_details)
 where phone_number_id=p_phone and provider_message_id=p_message and direction='outbound'
 and (case best when 'read' then 5 when 'delivered' then 4 when 'failed' then 3 when 'sent' then 2 else 0 end) >=
 (case status when 'read' then 5 when 'delivered' then 4 when 'failed' then 3 when 'sent' then 2 else 0 end);
end $$;
revoke all on function public.reconcile_meta_whatsapp_receipt(text,text) from public,anon,authenticated;
grant execute on function public.reconcile_meta_whatsapp_receipt(text,text) to service_role;
