-- The same person/table can have several services. A room or vehicle can
-- also be shared across different people. Only conflicts within one tenant matter.
alter table public.customer_agenda_resources
 add column if not exists shared_space text check (length(shared_space)<=120),
 add column if not exists owner_key text generated always as (kind || ':' || lower(regexp_replace(trim(name),'[[:space:]]+',' ','g'))) stored,
 add column if not exists space_key text generated always as (nullif(lower(regexp_replace(trim(shared_space),'[[:space:]]+',' ','g')),'')) stored;
create index if not exists agenda_owner_idx on public.customer_agenda_resources(organization_id,owner_key);
create index if not exists agenda_space_idx on public.customer_agenda_resources(organization_id,space_key) where space_key is not null;
alter table public.customer_agenda_settings
 add column if not exists booking_agent_id uuid references public.agent_registry(id) on delete set null,
 add column if not exists whatsapp_enabled boolean not null default true;

-- Serialize checks and writes per company, including blocks. Re-read all
-- siblings after taking the lock, even if an old service is now paused.
create or replace function public.agenda_busy_resources(p_org uuid,p_resource uuid)
returns uuid[] language sql stable set search_path=public as $$
 select array_agg(r.id) from public.customer_agenda_resources r
 join public.customer_agenda_resources target on target.organization_id=r.organization_id
 and (target.owner_key=r.owner_key or target.space_key=r.space_key)
 where target.organization_id=p_org and target.id=p_resource
$$;
revoke all on function public.agenda_busy_resources(uuid,uuid) from public,anon,authenticated;
grant execute on function public.agenda_busy_resources(uuid,uuid) to service_role;

create or replace function public.block_customer_agenda(p_org uuid,p_resource uuid,p_start timestamptz,p_end timestamptz,p_title text,p_key text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare existing public.customer_agenda_blocks; related uuid[];
begin
 perform 1 from public.customer_agenda_settings where organization_id=p_org for update;
 related:=public.agenda_busy_resources(p_org,p_resource);
 perform 1 from public.customer_agenda_resources where organization_id=p_org and id=p_resource for update;
 if not found then raise exception 'AGENDA_UNAVAILABLE';end if;
 if p_start is null or p_end is null or p_end<=p_start or p_end>p_start+interval '366 days' or nullif(trim(p_title),'') is null or length(p_title)>160 or nullif(p_key,'') is null or length(p_key)>180 then raise exception 'INVALID_APPOINTMENT';end if;
 select * into existing from public.customer_agenda_blocks where organization_id=p_org and request_key=p_key;
 if existing.id is not null then
  if existing.resource_id<>p_resource or existing.starts_at<>p_start or existing.ends_at<>p_end or existing.title<>p_title then raise exception 'REQUEST_KEY_CONFLICT';end if;
  return to_jsonb(existing);
 end if;
 if exists(select 1 from public.customer_agenda_bookings where organization_id=p_org and resource_id=any(related) and status='booked' and starts_at<p_end and ends_at>p_start) then raise exception 'SLOT_UNAVAILABLE';end if;
 insert into public.customer_agenda_blocks(organization_id,resource_id,starts_at,ends_at,title,request_key) values(p_org,p_resource,p_start,p_end,p_title,p_key) returning * into existing;
 return to_jsonb(existing);
end $$;
revoke all on function public.block_customer_agenda(uuid,uuid,timestamptz,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.block_customer_agenda(uuid,uuid,timestamptz,timestamptz,text,text) to service_role;

create or replace function public.reserve_customer_appointment(p_org uuid,p_resource uuid,p_lead uuid,p_start timestamptz,p_party integer,p_key text,p_conversation uuid default null,p_agent uuid default null,p_replace uuid default null,p_version integer default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare resource public.customer_agenda_resources; settings public.customer_agenda_settings; booking public.customer_agenda_bookings; previous public.customer_agenda_bookings;
 finish timestamptz; local_start timestamp; local_end timestamp; occupied integer; related uuid[];
begin
 perform 1 from public.leads where id=p_lead and organization_id=p_org for update;
 if not found then raise exception 'LEAD_SCOPE';end if;
 select * into settings from public.customer_agenda_settings where organization_id=p_org for update;
 select * into resource from public.customer_agenda_resources where id=p_resource and organization_id=p_org for update;
 related:=public.agenda_busy_resources(p_org,p_resource);
 if resource.id is null or not resource.enabled or settings.organization_id is null or not settings.enabled then raise exception 'AGENDA_UNAVAILABLE'; end if;
 if not exists(select 1 from public.leads where id=p_lead and organization_id=p_org) then raise exception 'LEAD_SCOPE'; end if;
 if p_conversation is not null and not exists(select 1 from public.conversations where id=p_conversation and organization_id=p_org and lead_id=p_lead) then raise exception 'CONVERSATION_SCOPE';end if;
 if p_agent is not null and not exists(select 1 from public.agent_registry where id=p_agent and organization_id=p_org) then raise exception 'AGENT_SCOPE';end if;
 if p_key is null or length(p_key) not between 1 and 180 then raise exception 'INVALID_REQUEST_KEY';end if;
 select * into booking from public.customer_agenda_bookings where organization_id=p_org and request_key=p_key;
 if booking.id is not null then
   if booking.lead_id<>p_lead or booking.resource_id<>p_resource or booking.starts_at<>p_start or booking.party_size<>p_party then raise exception 'REQUEST_KEY_CONFLICT';end if;
   return to_jsonb(booking);
 end if;
 if p_start is null or p_start<=now() or p_start>now()+interval '1 year' or p_party is null or p_party<1 or p_party>resource.capacity or (resource.kind='service' and p_party<>1) then raise exception 'INVALID_APPOINTMENT';end if;
 finish:=p_start+make_interval(mins=>resource.duration_minutes);
 local_start:=p_start at time zone settings.timezone; local_end:=finish at time zone settings.timezone;
 -- Opening day owns an overnight shift. A day off also closes its after-midnight portion.
 if local_start::date=any(resource.blocked_dates) or (local_end - interval '1 microsecond')::date=any(resource.blocked_dates)
 or not exists(
   select 1 from jsonb_array_elements(resource.weekly_hours) h
   cross join lateral (values (local_start::date),(local_start::date-1)) as d(day)
   where (h->'days') @> to_jsonb(array[extract(isodow from d.day)::integer])
   and not (d.day=any(resource.blocked_dates))
   and local_start >= d.day + (h->>'start')::time
   and local_end <= d.day + (h->>'end')::time +
     case when (h->>'end')::time < (h->>'start')::time then interval '1 day' else interval '0' end
 ) then raise exception 'OUTSIDE_HOURS';end if;
 if p_replace is not null then
   select * into previous from public.customer_agenda_bookings where id=p_replace and organization_id=p_org and lead_id=p_lead for update;
   if previous.id is null or p_version is null or previous.status<>'booked' or previous.version<>p_version or previous.resource_id<>p_resource then raise exception 'STALE_BOOKING';end if;
 end if;
 if p_replace is null and p_conversation is not null then
   select * into booking from public.customer_agenda_bookings where organization_id=p_org and resource_id=p_resource and lead_id=p_lead and conversation_id=p_conversation and starts_at=p_start and party_size=p_party and status='booked';
   if booking.id is not null then return to_jsonb(booking); end if;
 end if;
 if exists(select 1 from public.customer_agenda_blocks where organization_id=p_org and resource_id=any(related) and starts_at<finish and ends_at>p_start) then raise exception 'SLOT_UNAVAILABLE'; end if;
 -- Another service of this owner, or another user of this room, is exclusive.
 if exists(select 1 from public.customer_agenda_bookings where organization_id=p_org and resource_id=any(related)
   and resource_id<>p_resource and status='booked' and starts_at<finish and ends_at>p_start
   and (p_replace is null or id<>p_replace)) then raise exception 'SLOT_UNAVAILABLE'; end if;
 select coalesce(max((select count(*) from public.customer_agenda_bookings b where b.organization_id=p_org and b.resource_id=p_resource and b.status='booked' and b.starts_at<=points.at and b.ends_at>points.at and (p_replace is null or b.id<>p_replace))),0) into occupied
 from (select p_start as at union select starts_at from public.customer_agenda_bookings where organization_id=p_org and resource_id=p_resource and status='booked' and starts_at>=p_start and starts_at<finish and (p_replace is null or id<>p_replace)) points;
 if occupied >= (case when resource.kind='table' then 1 else resource.capacity end) then raise exception 'SLOT_UNAVAILABLE';end if;
 if p_replace is null then
   insert into public.customer_agenda_bookings(organization_id,resource_id,lead_id,conversation_id,agent_id,starts_at,ends_at,party_size,request_key) values(p_org,p_resource,p_lead,p_conversation,p_agent,p_start,finish,p_party,p_key) returning * into booking;
 else
   update public.customer_agenda_bookings set starts_at=p_start,ends_at=finish,party_size=p_party,confirmed_at=null,version=version+1,updated_at=now(),request_key=p_key where id=p_replace returning * into booking;
 end if;
 insert into public.customer_agenda_events(organization_id,booking_id,version,event_type,actor) values(p_org,booking.id,booking.version,case when p_replace is null then 'booked' else 'rescheduled' end,'booking_service');
 return to_jsonb(booking);
end $$;

create or replace function public.reserve_customer_appointment_item(
 p_org uuid,p_resource uuid,p_lead uuid,p_start timestamptz,p_party integer,p_key text,p_item uuid default null,
 p_conversation uuid default null,p_agent uuid default null,p_replace uuid default null,p_version integer default null
) returns jsonb language plpgsql security definer set search_path=public as $$
declare item public.intelligence_memory; resource public.customer_agenda_resources; result jsonb; snapshot jsonb; agent_ids jsonb; instance_ids jsonb;
begin
 perform 1 from public.leads where id=p_lead and organization_id=p_org for update;
 if not found then raise exception 'LEAD_SCOPE'; end if;
 if p_item is not null then
   select * into item from public.intelligence_memory where id=p_item and organization_id=p_org
     and scope='organization' and memory_type='sales_catalog_item' for share;
   if item.id is null or coalesce(item.metadata->>'status','draft')<>'active'
     or item.metadata->>'sales_destination' is distinct from 'appointment' then raise exception 'CATALOG_APPOINTMENT_UNAVAILABLE'; end if;
   perform 1 from public.customer_agenda_settings where organization_id=p_org for update;
   if coalesce(nullif(item.metadata->'fulfillment'->>'agenda_resource_id',''),
     nullif(item.metadata->'fulfillment'->>'agendaResourceId',''),
     (select default_resource_id::text from public.customer_agenda_settings where organization_id=p_org),
     (select min(id::text) from public.customer_agenda_resources
       where organization_id=p_org and enabled and jsonb_array_length(weekly_hours)>0 having count(*)=1)) is distinct from p_resource::text
     then raise exception 'AGENDA_RESOURCE_SCOPE'; end if;
   agent_ids:=coalesce(item.metadata->'assigned_agent_ids',item.metadata->'agent_ids','[]'::jsonb);
   instance_ids:=coalesce(item.metadata->'assigned_whatsapp_instance_ids',item.metadata->'whatsapp_instance_ids','[]'::jsonb);
   if (jsonb_array_length(agent_ids)>0 or jsonb_array_length(instance_ids)>0)
     and not (agent_ids @> jsonb_build_array(p_agent::text))
     and not exists(select 1 from public.whatsapp_instances wi where wi.organization_id=p_org
       and wi.metadata->>'agent_id'=p_agent::text and instance_ids @> jsonb_build_array(wi.id::text))
     then raise exception 'AGENT_SCOPE'; end if;
 end if;
 result:=public.reserve_customer_appointment(p_org,p_resource,p_lead,p_start,p_party,p_key,p_conversation,p_agent,p_replace,p_version);
 if coalesce(result->'appointment_context','{}'::jsonb)<>'{}'::jsonb and p_replace is null then
   if result->'appointment_context'->>'catalog_item_id' is distinct from p_item::text then raise exception 'REQUEST_KEY_CONFLICT'; end if;
   return result;
 end if;
 select * into resource from public.customer_agenda_resources where id=p_resource and organization_id=p_org;
 snapshot:=jsonb_strip_nulls(jsonb_build_object('catalog_item_id',p_item,
   'item_title',case when p_item is not null then coalesce(item.metadata->>'title',item.title) end,
   'service_name',resource.service_name,'resource_name',resource.name,
   'location_address',resource.location_address,'location_url',resource.location_url));
 update public.customer_agenda_bookings set appointment_context=snapshot where id=(result->>'id')::uuid and organization_id=p_org
   returning to_jsonb(customer_agenda_bookings.*) into result;
 return result;
end $$;

-- CREATE OR REPLACE retains the restricted execution grants from 0136/0137.
-- Save the first explicit routing decision and its resource together. A stale
-- onboarding tab must never replace a choice made by another administrator.
create or replace function public.create_initial_agenda_resource(p_org uuid,p_resource jsonb,p_choice text)
returns uuid language plpgsql security invoker set search_path=public as $setup$
declare new_id uuid; selected_agent uuid; r public.customer_agenda_resources;
begin
 perform 1 from public.customer_agenda_settings where organization_id=p_org and enabled
   and booking_agent_id is null and whatsapp_enabled for update;
 if not found or exists(select 1 from public.customer_agenda_resources where organization_id=p_org)
   then raise exception 'STALE_AGENDA_SETUP'; end if;
 if p_choice<>'manual' then
   selected_agent:=p_choice::uuid;
   if not exists(select 1 from public.agent_registry where organization_id=p_org and id=selected_agent)
     then raise exception 'AGENT_SCOPE';end if;
 end if;
 select * into r from jsonb_populate_record(null::public.customer_agenda_resources,p_resource);
 insert into public.customer_agenda_resources(organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours,blocked_dates,return_days,enabled,location_address,location_url,shared_space)
 values(p_org,r.name,r.service_name,r.kind,r.duration_minutes,r.capacity,r.weekly_hours,r.blocked_dates,r.return_days,r.enabled,r.location_address,r.location_url,r.shared_space)
 returning id into new_id;
 update public.customer_agenda_settings set booking_agent_id=selected_agent,whatsapp_enabled=(p_choice<>'manual'),updated_at=now()
 where organization_id=p_org;
 return new_id;
end $setup$;
revoke all on function public.create_initial_agenda_resource(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.create_initial_agenda_resource(uuid,jsonb,text) to service_role;

notify pgrst, 'reload schema';
