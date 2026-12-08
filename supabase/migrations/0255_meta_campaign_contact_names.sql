-- Optional imported name belongs to this campaign audience; no CRM overwrite or implicit personalization.
alter table public.meta_whatsapp_campaign_recipients add column recipient_name text check(length(recipient_name)<=120);
create function public.create_meta_whatsapp_campaign_with_contacts(p_org uuid,p_actor uuid,p_key uuid,p_sender text,p_name text,p_template jsonb,p_parameters jsonb,p_consent text,p_phones jsonb,p_scheduled timestamptz) returns uuid
language plpgsql security definer set search_path=public as $$
declare campaign uuid; fingerprint text; existing_fingerprint text;
begin
 if jsonb_typeof(p_phones)<>'array' or jsonb_array_length(p_phones) not between 1 and 10000 then raise exception 'INVALID_AUDIENCE'; end if;
 if exists(select 1 from jsonb_array_elements(p_phones) v where jsonb_typeof(v)<>'object' or coalesce(v->>'phone','') !~ '^[1-9][0-9]{7,14}$' or length(coalesce(v->>'name',''))>120) then raise exception 'INVALID_CONTACT'; end if;
 if not exists(select 1 from meta_whatsapp_connections where organization_id=p_org and phone_number_id=p_sender and status='connected' and webhook_subscribed) then raise exception 'INVALID_SENDER'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||p_key::text,0));
 fingerprint:=md5(jsonb_build_array(p_sender,p_name,p_template,p_parameters,p_consent,p_phones,p_scheduled)::text);
 select id,request_fingerprint into campaign,existing_fingerprint from meta_whatsapp_campaigns where organization_id=p_org and request_key=p_key;
 if campaign is not null then
 if existing_fingerprint<>fingerprint then raise exception 'CAMPAIGN_KEY_CONFLICT'; end if;
 return campaign; end if;
 insert into meta_whatsapp_campaigns(organization_id,phone_number_id,name,template_name,language,template_snapshot,parameters,consent_note,scheduled_at,created_by,request_key,request_fingerprint)
 values(p_org,p_sender,p_name,p_template->>'name',p_template->>'language',p_template,p_parameters,p_consent,coalesce(p_scheduled,now()),p_actor,p_key,fingerprint) returning id into campaign;
 insert into meta_whatsapp_campaign_recipients(campaign_id,organization_id,phone,recipient_name)
 select campaign,p_org,coalesce((select a.input_phone from meta_whatsapp_recipient_aliases a where a.organization_id=p_org and a.phone_number_id=p_sender and a.wa_id=v->>'phone' and a.input_phone<>a.wa_id order by confirmed_at desc limit 1),v->>'phone'),nullif(btrim(v->>'name'),'')
 from jsonb_array_elements(p_phones) v on conflict(campaign_id,phone) do nothing;
 return campaign;
end $$;
revoke all on function public.create_meta_whatsapp_campaign_with_contacts(uuid,uuid,uuid,text,text,jsonb,jsonb,text,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.create_meta_whatsapp_campaign_with_contacts(uuid,uuid,uuid,text,text,jsonb,jsonb,text,jsonb,timestamptz) to service_role;
