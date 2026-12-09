alter table public.meta_whatsapp_campaigns
 add column auto_resume boolean not null default false,
 add column auto_retry_attempts integer not null default 0 check(auto_retry_attempts>=0);

-- Only the worker arms this flag after an already-confirmed campaign hits a
-- pre-send transient lookup failure. Manual pauses and drafts never opt in.
create function public.resume_due_meta_campaigns() returns integer
language plpgsql security definer set search_path=public as $$
declare due record; resumed integer:=0;
begin
 for due in select c.id,c.organization_id,c.auto_retry_attempts from meta_whatsapp_campaigns c
 where c.status='paused' and c.auto_resume and c.pause_code in ('80008','template_refresh_pending')
 and c.retry_after<=now() and c.scheduled_at<=now()
 and exists(select 1 from meta_whatsapp_campaign_recipients r where r.campaign_id=c.id and r.organization_id=c.organization_id and r.status='pending')
 and not exists(select 1 from meta_whatsapp_campaign_recipients r where r.campaign_id=c.id and r.organization_id=c.organization_id and r.status='processing')
 order by c.retry_after,c.id limit 20 for update of c skip locked
 loop
  update meta_whatsapp_campaigns set status='running',auto_resume=false,updated_at=now() where id=due.id and organization_id=due.organization_id;
  insert into maintenance_audit_logs(event_type,target_table,target_id,metadata)
  values('meta.campaign.auto_resumed','meta_whatsapp_campaigns',due.id,jsonb_build_object('organization_id',due.organization_id,'attempt',due.auto_retry_attempts,'recipients_unchanged',true));
  resumed:=resumed+1;
 end loop;
 return resumed;
end $$;
revoke all on function public.resume_due_meta_campaigns() from public,anon,authenticated;
grant execute on function public.resume_due_meta_campaigns() to service_role;
