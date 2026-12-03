begin;
-- Storage applies only to the social upload engine; it cannot grant SaaS resources.
create function public.get_social_storage_entitlement(p_organization_id uuid)
returns table(organization_id uuid,plan_code text,plan_name text,plan_storage_limit_bytes bigint,plan_storage_file_limit integer,storage_image_max_bytes bigint,storage_video_max_bytes bigint,storage_file_max_bytes bigint,addon_storage_bytes bigint,addon_file_limit integer,total_storage_limit_bytes bigint,total_storage_file_limit integer)
language plpgsql stable security definer set search_path=public as $$
declare e record;
begin
 if auth.uid() is not null and not public.is_platform_admin() and not public.is_organization_member(p_organization_id) then return;end if;
 select * into e from public.get_organization_storage_entitlement(p_organization_id);
 if public.has_social_publishing_service(p_organization_id) and coalesce(e.total_storage_limit_bytes,0)<2147483648 then
  return query select p_organization_id,'social_publishing'::text,'Publicação nas redes'::text,2147483648::bigint,100,20971520::bigint,2147483648::bigint,20971520::bigint,0::bigint,0,2147483648::bigint,100;
 else
  return query select e.organization_id,e.plan_code,e.plan_name,e.plan_storage_limit_bytes,e.plan_storage_file_limit,e.storage_image_max_bytes,e.storage_video_max_bytes,e.storage_file_max_bytes,e.addon_storage_bytes,e.addon_file_limit,e.total_storage_limit_bytes,e.total_storage_file_limit;
 end if;
end $$;
revoke all on function public.get_social_storage_entitlement(uuid) from public,anon;
grant execute on function public.get_social_storage_entitlement(uuid) to service_role,authenticated;
create or replace function public.start_social_upload(
 p_org uuid,
 p_user uuid,
 p_name text,
 p_size bigint,
 p_hashes jsonb,
 p_fingerprint text,
 p_retention_choice text default 'keep'
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
 e record;
 u public.social_uploads;
 used bigint;
 files bigint;
 item uuid:=gen_random_uuid();
 retention text:=case when p_retention_choice='delete_after_publish' then 'delete_after_publish' else 'keep' end;
 max_temporary_total bigint:=4294967296; -- 4 GiB cap across up to 3 concurrent temporary uploads
begin
 select * into e from public.get_social_storage_entitlement(p_org);
 if e.organization_id is null then raise exception 'storage_plan_missing'; end if;
 -- Lock the billing account, then receipts. Include sibling organizations in the account's quota.
 perform public.record_organization_storage_usage(e.organization_id,0,0,'other','{}');
 perform 1 from public.organization_storage_usage where organization_id=e.organization_id for update;
 select s.* into u from public.social_uploads s where s.organization_id=p_org and s.fingerprint=p_fingerprint and not s.capacity_released
 and (s.status<>'ready' or exists(select 1 from public.content_pipeline_items m where m.id=s.id and m.organization_id=p_org)) order by s.created_at desc limit 1;
 if u.id is not null then return to_jsonb(u); end if;
 if p_size is null or p_size<12 or p_size>2147483648 or p_fingerprint is null or p_fingerprint!~'^[a-f0-9]{64}$'
 or p_name is null or length(p_name) not between 1 and 200 or jsonb_typeof(p_hashes) is distinct from 'array'
 then raise exception 'invalid_upload'; end if;
 if jsonb_array_length(p_hashes)<>ceil(p_size::numeric/8388608) or exists(select 1 from jsonb_array_elements_text(p_hashes) h where h!~'^[a-f0-9]{64}$') then raise exception 'invalid_upload'; end if;
 select coalesce(sum(s.used_bytes),0),coalesce(sum(s.billable_file_count),0) into used,files
 from public.organization_storage_usage s join public.organizations o on o.id=s.organization_id
 where o.id=e.organization_id or o.billing_organization_id=e.organization_id;

 if e.total_storage_limit_bytes is null or e.total_storage_limit_bytes<=0 then raise exception 'social_storage_limit'; end if;
 if retention='delete_after_publish' then
  -- Temporary publishing files follow the 2 GiB platform engine limit and a bounded transient cap,
  -- while still requiring an active storage plan and at most 3 concurrent in-flight uploads.
  if used+p_size>greatest(e.total_storage_limit_bytes,max_temporary_total) then raise exception 'social_storage_limit'; end if;
 else
  if e.storage_video_max_bytes is null or p_size>e.storage_video_max_bytes
  or used+p_size>e.total_storage_limit_bytes or (e.total_storage_file_limit>0 and files+1>e.total_storage_file_limit) then raise exception 'social_storage_limit'; end if;
 end if;

 if (select count(*) from public.social_uploads where billing_organization_id=e.organization_id and not capacity_released and status<>'ready')>=3 then raise exception 'social_upload_limit'; end if;
 insert into public.social_uploads(id,organization_id,billing_organization_id,created_by,file_name,size_bytes,fingerprint,hashes,object_key,retention_choice)
 values(item,p_org,e.organization_id,p_user,p_name,p_size,p_fingerprint,p_hashes,'meta/organic/'||p_org||'/'||item||'.mp4',retention) returning * into u;
 -- Attribute usage to the media owner, matching the existing media removal/accounting flow.
 perform public.record_organization_storage_usage(p_org,p_size,1,'other',jsonb_build_object('social_upload_id',item,'reserved',true,'retention',retention));
 return to_jsonb(u);
end $$;

-- Guard switching a large temporary file into permanent 'keep' storage so plan limits cannot be bypassed.
create or replace function public.set_social_media_retention(p_org uuid,p_id uuid,p_keep boolean) returns void language plpgsql security definer set search_path=public as $$
declare
 r social_media_retention;
 e record;
 used bigint;
begin
 select * into r from social_media_retention where organization_id=p_org and media_id=p_id for update;
 if r.media_id is null or r.state<>'available' then raise exception 'media_not_available'; end if;
 if p_keep and r.mode<>'keep' then
  select * into e from public.get_social_storage_entitlement(p_org);
  select coalesce(sum(s.used_bytes),0) into used
  from public.organization_storage_usage s join public.organizations o on o.id=s.organization_id
  where o.id=e.organization_id or o.billing_organization_id=e.organization_id;
  if e.organization_id is null or e.storage_video_max_bytes is null or r.bytes>e.storage_video_max_bytes
  or e.total_storage_limit_bytes is null or used>e.total_storage_limit_bytes then
   raise exception 'social_storage_limit';
  end if;
 end if;
 update social_media_retention set mode=case when p_keep then 'keep' else 'delete_after_publish' end,
 selected_at=now(),due_at=null,last_error=null where media_id=p_id;
end $$;


commit;
