-- No existing campaign is activated and no recipient is requeued by this migration.
alter table public.meta_whatsapp_campaign_recipients add column recovery_source_id uuid references public.meta_whatsapp_campaign_recipients(id);
create unique index meta_campaign_recovery_once on public.meta_whatsapp_campaign_recipients(recovery_source_id) where recovery_source_id is not null;

create or replace function public.resume_due_meta_campaigns() returns integer
language plpgsql security definer set search_path=public as $$
declare due record; resumed integer:=0;
begin
 for due in select c.id,c.organization_id,c.auto_retry_attempts from meta_whatsapp_campaigns c
 where c.status='paused' and c.auto_resume and c.pause_code in ('80008','template_refresh_pending','meta_capacity_wait','meta_capacity_check')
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

-- Confirmed temporary failures only. Uncertain/accepted/delivered messages are excluded.
create function public.meta_campaign_recovery_candidates(p_org uuid,p_campaign uuid)
returns setof public.meta_whatsapp_campaign_recipients language sql security definer set search_path=public stable as $$
 select r.* from meta_whatsapp_campaign_recipients r
 join meta_whatsapp_campaigns c on c.id=r.campaign_id and c.organization_id=r.organization_id
 join meta_whatsapp_messages m on m.id=r.message_id and m.organization_id=r.organization_id
 where r.organization_id=p_org and c.id=p_campaign and c.status in ('completed','paused')
 and r.status in ('sent','failed') and m.status='failed' and m.direction='outbound'
 and (m.error_code='131048' or (m.error_code='131049' and m.updated_at<=now()-interval '24 hours'))
 and r.recovery_source_id is null
 and not exists(select 1 from meta_whatsapp_campaign_recipients child where child.recovery_source_id=r.id)
 and not exists(select 1 from meta_whatsapp_receipts receipt where receipt.phone_number_id=m.phone_number_id and receipt.provider_message_id=m.provider_message_id and receipt.status in ('delivered','read'));
$$;
create function public.meta_campaign_recovery_preview(p_org uuid,p_campaign uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare n integer; total integer;
begin
 if not exists(select 1 from meta_whatsapp_campaigns where organization_id=p_org and id=p_campaign) then raise exception 'CAMPAIGN_NOT_FOUND'; end if;
 select count(*) into n from meta_campaign_recovery_candidates(p_org,p_campaign);
 select count(*) into total from meta_whatsapp_campaign_recipients r join meta_whatsapp_messages m on m.id=r.message_id and m.organization_id=r.organization_id where r.organization_id=p_org and r.campaign_id=p_campaign and m.status='failed';
 return jsonb_build_object('eligible',n,'excluded',greatest(0,total-n));
end $$;
create function public.create_meta_campaign_recovery(p_org uuid,p_campaign uuid,p_actor uuid,p_key uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare source meta_whatsapp_campaigns; draft uuid; fingerprint text; existing text;
begin
 select * into source from meta_whatsapp_campaigns where organization_id=p_org and id=p_campaign for update;
 if not found then raise exception 'CAMPAIGN_NOT_FOUND'; end if;
 fingerprint:='recovery:'||p_campaign::text;
 select id,request_fingerprint into draft,existing from meta_whatsapp_campaigns where organization_id=p_org and request_key=p_key;
 if draft is not null then
  if existing<>fingerprint then raise exception 'CAMPAIGN_KEY_CONFLICT'; end if;
  return draft;
 end if;
 if not exists(select 1 from meta_campaign_recovery_candidates(p_org,p_campaign)) then raise exception 'NO_ELIGIBLE_FAILURES'; end if;
 insert into meta_whatsapp_campaigns(organization_id,phone_number_id,name,template_name,language,template_snapshot,parameters,consent_note,created_by,request_key,request_fingerprint)
 values(p_org,source.phone_number_id,left('Recuperação · '||source.name,120),source.template_name,source.language,source.template_snapshot,source.parameters,source.consent_note,p_actor,p_key,fingerprint) returning id into draft;
 insert into meta_whatsapp_campaign_recipients(campaign_id,organization_id,phone,recipient_name,recovery_source_id)
 select draft,p_org,r.phone,r.recipient_name,r.id from meta_campaign_recovery_candidates(p_org,p_campaign) r;
 insert into maintenance_audit_logs(event_type,target_table,target_id,metadata)
 values('meta.campaign.recovery_draft','meta_whatsapp_campaigns',draft,jsonb_build_object('organization_id',p_org,'source_campaign',p_campaign,'actor',p_actor,'status','draft'));
 return draft;
end $$;
revoke all on function public.meta_campaign_recovery_candidates(uuid,uuid),public.meta_campaign_recovery_preview(uuid,uuid),public.create_meta_campaign_recovery(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.meta_campaign_recovery_candidates(uuid,uuid),public.meta_campaign_recovery_preview(uuid,uuid),public.create_meta_campaign_recovery(uuid,uuid,uuid,uuid) to service_role;
