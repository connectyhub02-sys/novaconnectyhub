begin;
create table public.social_uploads (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 billing_organization_id uuid not null references public.organizations(id), created_by uuid not null,
 file_name text not null, size_bytes bigint not null check(size_bytes between 12 and 2147483648),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'), hashes jsonb not null,
 object_key text not null unique, upload_id text, parts jsonb not null default '[]',
 status text not null default 'initializing' check(status in ('initializing','uploading','processing','ready','failed','cancelled')),
 lease_id uuid, lease_until timestamptz, capacity_released boolean not null default false,
 error_message text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '48 hours',
 check(jsonb_typeof(hashes)='array' and jsonb_array_length(hashes)=ceil(size_bytes::numeric/8388608)),
 check(jsonb_typeof(parts)='array' and jsonb_array_length(parts)<=jsonb_array_length(hashes))
);
create index social_uploads_work on public.social_uploads(status,updated_at) where not capacity_released;
create unique index social_uploads_active_file on public.social_uploads(organization_id,fingerprint) where not capacity_released and status<>'ready';
alter table public.social_uploads enable row level security;
revoke all on public.social_uploads from public,anon,authenticated;
grant all on public.social_uploads to service_role;

create function public.start_social_upload(p_org uuid,p_user uuid,p_name text,p_size bigint,p_hashes jsonb,p_fingerprint text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare e record; u public.social_uploads; used bigint; files bigint; item uuid:=gen_random_uuid();
begin
 select * into e from public.get_organization_storage_entitlement(p_org);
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
 if e.total_storage_limit_bytes is null or e.total_storage_limit_bytes<=0 or e.storage_video_max_bytes is null or p_size>e.storage_video_max_bytes
 or used+p_size>e.total_storage_limit_bytes or (e.total_storage_file_limit>0 and files+1>e.total_storage_file_limit) then raise exception 'social_storage_limit'; end if;
 if (select count(*) from public.social_uploads where billing_organization_id=e.organization_id and not capacity_released and status<>'ready')>=3 then raise exception 'social_upload_limit'; end if;
 insert into public.social_uploads(id,organization_id,billing_organization_id,created_by,file_name,size_bytes,fingerprint,hashes,object_key)
 values(item,p_org,e.organization_id,p_user,p_name,p_size,p_fingerprint,p_hashes,'meta/organic/'||p_org||'/'||item||'.mp4') returning * into u;
 -- Attribute usage to the media owner, matching the existing media removal/accounting flow.
 perform public.record_organization_storage_usage(p_org,p_size,1,'other',jsonb_build_object('social_upload_id',item,'reserved',true));
 return to_jsonb(u);
end $$;

create function public.claim_social_upload(p_org uuid,p_id uuid,p_action text,p_part integer default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare u public.social_uploads;
begin
 -- Preserve the global CPU bound even if the queue loses the HTTP connection
 -- while an earlier worker is still decoding. The lease also survives restarts.
 if p_action='inspect' then
  perform pg_advisory_xact_lock(hashtextextended('connectyhub-social-upload-inspection',0));
  if exists(select 1 from public.social_uploads where status='processing' and lease_until>now()) then return null; end if;
 end if;
 select * into u from public.social_uploads where id=p_id and organization_id=p_org for update;
 if u.id is null or u.capacity_released or u.status='ready' or u.lease_until>now() then return null; end if;
 if p_action='cleanup' then
  if u.status not in ('failed','cancelled') and u.expires_at>now() then return null; end if;
 elsif u.expires_at<=now() then return null;
 elsif p_action='initialize' then if u.status<>'initializing' then return null; end if;
 elsif p_action='part' then if u.status<>'uploading' or p_part is null or p_part<>jsonb_array_length(u.parts)+1 or p_part>jsonb_array_length(u.hashes) then return null; end if;
 elsif p_action='complete' then if u.status<>'uploading' or jsonb_array_length(u.parts)<>jsonb_array_length(u.hashes) then return null; end if;
 elsif p_action='inspect' then if u.status<>'processing' then return null; end if;
 else raise exception 'invalid_upload_action'; end if;
 -- Inspection: 3 min download + 20 s probe + 15 min decode + RPC/cleanup margin.
 -- Other transitions retain their short lease. Fencing still rejects late workers.
 update public.social_uploads set lease_id=gen_random_uuid(),lease_until=now()+case when p_action='inspect' then interval '25 minutes' else interval '5 minutes' end,updated_at=now() where id=u.id returning * into u;
 return to_jsonb(u);
end $$;

create function public.finish_social_upload(p_org uuid,p_id uuid,p_lease uuid,p_action text,p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=public as $$
declare u public.social_uploads; m jsonb;
begin
 select * into u from public.social_uploads where id=p_id and organization_id=p_org;
 if u.id is null then raise exception 'upload_missing'; end if;
 -- Match creation's lock order to avoid deadlocks with cleanup/reservations.
 perform 1 from public.organization_storage_usage where organization_id=u.billing_organization_id for update;
 select * into u from public.social_uploads where id=p_id and organization_id=p_org for update;
 if u.status='ready' and p_action='ready' then return to_jsonb(u); end if;
 if p_lease is null or u.lease_id is distinct from p_lease or u.lease_until<=now() then raise exception 'upload_lease_lost'; end if;
 if p_action='initialized' and u.status='initializing' and length(p_payload->>'uploadId') between 1 and 2048 then
  update public.social_uploads set upload_id=p_payload->>'uploadId',status='uploading' where id=u.id;
 elsif p_action='part' and u.status='uploading' and (p_payload->>'part')::integer=jsonb_array_length(u.parts)+1 and p_payload->>'etag' ~ '^[a-f0-9]{32}$' then
  update public.social_uploads set parts=parts||jsonb_build_array(p_payload->>'etag') where id=u.id;
 elsif p_action='completed' and u.status='uploading' and jsonb_array_length(u.parts)=jsonb_array_length(u.hashes) then
  update public.social_uploads set status='processing',error_message=null where id=u.id;
 elsif p_action='ready' and u.status='processing' then
  m:=p_payload->'metadata';
  if m->>'storage_key' is distinct from u.object_key or (m->>'size')::bigint is distinct from u.size_bytes
   or m->'social_video_check'->>'version' is distinct from '2' or coalesce(m->'social_video_check'->>'sha256','') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_upload_media'; end if;
  insert into public.content_pipeline_items(id,scope,organization_id,content_type,status,title,summary,body,published_at,tags,metadata)
  values(u.id,'organization',u.organization_id,'meta_organic_media','published',u.file_name,'Vídeo validado para publicação social',m->>'storage_url',now(),array['meta','organic','media'],m);
  update public.social_uploads set status='ready',error_message=null where id=u.id;
 elsif p_action='failed' and u.status<>'ready' then
  update public.social_uploads set status='failed',error_message=left(p_payload->>'error',300) where id=u.id;
 elsif p_action='cleaned' and u.status<>'ready' and (u.status in ('failed','cancelled') or u.expires_at<=now()) then
  if not u.capacity_released then perform public.release_organization_storage_usage(u.organization_id,u.size_bytes,1,'other',jsonb_build_object('social_upload_id',u.id)); end if;
  update public.social_uploads set capacity_released=true,status=case when status='failed' then 'failed' else 'cancelled' end where id=u.id;
 elsif p_action<>'release' then raise exception 'invalid_upload_transition'; end if;
 update public.social_uploads set lease_id=null,lease_until=null,updated_at=now() where id=u.id returning * into u;
 return to_jsonb(u);
end $$;
revoke all on function public.start_social_upload(uuid,uuid,text,bigint,jsonb,text),public.claim_social_upload(uuid,uuid,text,integer),public.finish_social_upload(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.start_social_upload(uuid,uuid,text,bigint,jsonb,text),public.claim_social_upload(uuid,uuid,text,integer),public.finish_social_upload(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
