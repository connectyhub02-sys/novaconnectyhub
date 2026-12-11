-- Draft editing never starts a campaign or changes recipients after processing.
create function meta_campaign_edit_snapshot(p_org uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare c meta_whatsapp_campaigns; contacts jsonb;
begin
 select * into c from meta_whatsapp_campaigns where organization_id=p_org and id=p_id for share;
 if not found or not (c.status='draft' and c.queue_entered_at is null or c.status='running' and c.scheduled_at>clock_timestamp() and c.queue_started_at is null) or c.recovery_parent_id is not null then raise exception 'NOT_EDITABLE';end if;
 if exists(select 1 from meta_whatsapp_campaign_recipients r where r.campaign_id=c.id and (r.status<>'pending' or r.message_id is not null or exists(select 1 from meta_whatsapp_messages m where m.organization_id=p_org and m.request_key=r.request_key))) then raise exception 'NOT_EDITABLE';end if;
 select coalesce(jsonb_agg(jsonb_build_object('phone',phone,'name',coalesce(recipient_name,'')) order by id),'[]') into contacts from meta_whatsapp_campaign_recipients where campaign_id=c.id and organization_id=p_org;
 return jsonb_build_object('id',c.id,'status',c.status,'updatedAt',c.updated_at,'name',c.name,'sender',c.phone_number_id,'template',c.template_snapshot,'parameters',c.parameters,'consentNote',c.consent_note,'scheduledAt',c.scheduled_at,'contacts',contacts,'listName',c.contact_list_name);
end $$;

create function update_meta_campaign_draft(p_org uuid,p_id uuid,p_expected timestamptz,p_key uuid,p_sender text,p_name text,p_template jsonb,p_parameters jsonb,p_consent text,p_contacts jsonb,p_keep boolean,p_list uuid,p_revision integer,p_scheduled timestamptz) returns uuid
language plpgsql security definer set search_path=public as $$
declare c meta_whatsapp_campaigns; audience meta_whatsapp_contact_lists; fingerprint text;
begin
 -- Same lock order as enqueue/worker; a concurrent confirmation cannot race this edit.
 perform pg_advisory_xact_lock(hashtextextended('meta-campaign-queue',0));
 select * into c from meta_whatsapp_campaigns where organization_id=p_org and id=p_id for update;
 if not found or not (c.status='draft' and c.queue_entered_at is null or c.status='running' and c.scheduled_at>clock_timestamp() and c.queue_started_at is null) or c.recovery_parent_id is not null then raise exception 'NOT_EDITABLE';end if;
 fingerprint:='edit:'||md5(jsonb_build_array(p_key,p_sender,p_name,p_template,p_parameters,p_consent,p_contacts,p_keep,p_list,p_revision,p_scheduled)::text);
 if c.request_fingerprint=fingerprint then return c.id;end if;
 if p_expected is null or c.updated_at<>p_expected then raise exception 'CAMPAIGN_CHANGED';end if;
 perform meta_campaign_edit_snapshot(p_org,p_id);
 if p_key is null or p_name is null or length(btrim(p_name)) not between 1 and 120 or p_consent is null or length(btrim(p_consent)) not between 5 and 500 or p_keep is null then raise exception 'INVALID_DRAFT';end if;
 if p_template is null or p_template->>'status' is distinct from 'APPROVED' or nullif(p_template->>'name','') is null or nullif(p_template->>'language','') is null or jsonb_typeof(p_parameters) is distinct from 'array' then raise exception 'INVALID_TEMPLATE';end if;
 if not exists(select 1 from meta_whatsapp_connections where organization_id=p_org and phone_number_id=p_sender and status='connected' and webhook_subscribed) then raise exception 'INVALID_SENDER';end if;
 if p_scheduled is not null and (p_scheduled<=now() or p_scheduled>now()+interval '365 days') then raise exception 'INVALID_SCHEDULE';end if;
 if not p_keep then
  if p_list is not null then
   select * into audience from meta_whatsapp_contact_lists where id=p_list and organization_id=p_org and archived_at is null for share;
   if not found or p_revision is null or audience.revision<>p_revision then raise exception 'LIST_CHANGED';end if;
   if p_contacts is distinct from audience.contacts then raise exception 'LIST_CHANGED';end if;
  end if;
  if p_contacts is null or jsonb_typeof(p_contacts)<>'array' or jsonb_array_length(p_contacts) not between 1 and 10000 then raise exception 'INVALID_AUDIENCE';end if;
  if exists(select 1 from jsonb_array_elements(p_contacts) v where jsonb_typeof(v)<>'object' or coalesce(v->>'phone','') !~ '^[1-9][0-9]{7,14}$' or jsonb_typeof(v->'name') is distinct from 'string' or length(v->>'name')>120 or v->>'name' ~ '[[:cntrl:]]') then raise exception 'INVALID_CONTACT';end if;
  delete from meta_whatsapp_campaign_recipients where campaign_id=p_id and organization_id=p_org;
  insert into meta_whatsapp_campaign_recipients(campaign_id,organization_id,phone,recipient_name)
  select p_id,p_org,coalesce((select a.input_phone from meta_whatsapp_recipient_aliases a where a.organization_id=p_org and a.phone_number_id=p_sender and a.wa_id=v->>'phone' and a.input_phone<>a.wa_id order by confirmed_at desc limit 1),v->>'phone'),nullif(btrim(v->>'name'),'') from jsonb_array_elements(p_contacts) v on conflict(campaign_id,phone) do nothing;
 end if;
 update meta_whatsapp_campaigns set status='draft',queue_entered_at=null,queue_started_at=null,auto_resume=false,name=btrim(p_name),phone_number_id=p_sender,template_name=p_template->>'name',language=p_template->>'language',template_snapshot=p_template,parameters=p_parameters,consent_note=btrim(p_consent),scheduled_at=coalesce(p_scheduled,now()),
  contact_list_id=case when p_keep then c.contact_list_id else p_list end,contact_list_revision=case when p_keep then c.contact_list_revision else audience.revision end,contact_list_name=case when p_keep then c.contact_list_name else audience.name end,
  queue_account_key=case when p_sender=c.phone_number_id then c.queue_account_key else null end,request_fingerprint=fingerprint,updated_at=clock_timestamp() where id=p_id;
 return p_id;
end $$;

-- Validate the version that passed server-side billing/template checks under the queue lock.
create function enqueue_meta_campaign_reviewed(p_org uuid,p_id uuid,p_expected text,p_version timestamptz,p_account text,p_can_send boolean,p_allow_queue boolean) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('meta-campaign-queue',0));
 perform 1 from meta_whatsapp_campaigns where organization_id=p_org and id=p_id and updated_at=p_version for update;
 if not found then raise exception 'CAMPAIGN_CHANGED';end if;
 return enqueue_meta_campaign(p_org,p_id,p_expected,p_account,p_can_send,p_allow_queue);
end $$;
revoke all on function meta_campaign_edit_snapshot(uuid,uuid),update_meta_campaign_draft(uuid,uuid,timestamptz,uuid,text,text,jsonb,jsonb,text,jsonb,boolean,uuid,integer,timestamptz),enqueue_meta_campaign_reviewed(uuid,uuid,text,timestamptz,text,boolean,boolean) from public,anon,authenticated;
grant execute on function meta_campaign_edit_snapshot(uuid,uuid),update_meta_campaign_draft(uuid,uuid,timestamptz,uuid,text,text,jsonb,jsonb,text,jsonb,boolean,uuid,integer,timestamptz),enqueue_meta_campaign_reviewed(uuid,uuid,text,timestamptz,text,boolean,boolean) to service_role;
