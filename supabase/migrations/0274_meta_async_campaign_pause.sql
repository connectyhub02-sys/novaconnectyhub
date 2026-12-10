-- Pause only the campaign owning a newly failed outbound message. No replay or retry.
create function public.pause_meta_campaign_on_restriction() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.direction='outbound' and new.status='failed' and new.error_code='131048'
 and (old.status is distinct from new.status or old.error_code is distinct from new.error_code) then
  update meta_whatsapp_campaigns c set status='paused',auto_resume=false,retry_after=null,
   pause_code='131048',pause_reason='A Meta informou uma restrição de envio. Confira o limite e a qualidade em Meus números antes de retomar. Contatos pendentes preservados.',
   pause_details=new.error_details,paused_at=now(),updated_at=now()
  where c.organization_id=new.organization_id and c.phone_number_id=new.phone_number_id and c.status='running'
   and exists(select 1 from meta_whatsapp_campaign_recipients r where r.campaign_id=c.id and r.organization_id=c.organization_id and r.request_key=new.request_key);
 end if;
 return new;
end $$;
revoke all on function public.pause_meta_campaign_on_restriction() from public,anon,authenticated;
create trigger meta_campaign_async_restriction after update of status,error_code on public.meta_whatsapp_messages
for each row execute function public.pause_meta_campaign_on_restriction();
