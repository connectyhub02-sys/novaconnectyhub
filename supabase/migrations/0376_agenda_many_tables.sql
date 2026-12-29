-- Many tables and people behind one service: joined tables, travel time, minimum notice and "anyone free".
begin;
alter table public.customer_agenda_resources
 add column if not exists buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 480),
 add column if not exists min_notice_minutes integer not null default 0 check (min_notice_minutes between 0 and 43200),
 add column if not exists pooled boolean not null default false,
 add column if not exists service_key text generated always as (kind || ':' || lower(regexp_replace(trim(service_name),'[[:space:]]+',' ','g'))) stored;
alter table public.customer_agenda_bookings add column if not exists joined_resources uuid[] not null default '{}';
alter table public.customer_agenda_settings add column if not exists join_tables boolean not null default false;
create index if not exists agenda_joined_idx on public.customer_agenda_bookings using gin (joined_resources) where status='booked' and joined_resources<>'{}';

-- The added argument would leave two candidates for the same call.
drop function if exists public.reserve_customer_appointment_item(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,uuid,integer);
drop function if exists public.reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer);

create function public.reserve_customer_appointment(p_org uuid,p_resource uuid,p_lead uuid,p_start timestamptz,p_party integer,p_key text,p_conversation uuid default null,p_agent uuid default null,p_replace uuid default null,p_version integer default null,p_joined uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path=public as $$
declare resource public.customer_agenda_resources; member public.customer_agenda_resources; settings public.customer_agenda_settings; booking public.customer_agenda_bookings; previous public.customer_agenda_bookings;
 finish timestamptz; cleared timestamptz; local_start timestamp; local_end timestamp; occupied integer; related uuid[]; joined uuid[]:=coalesce(p_joined,'{}'); seats integer;
begin
 perform 1 from public.leads where id=p_lead and organization_id=p_org for update;
 if not found then raise exception 'LEAD_SCOPE';end if;
 select * into settings from public.customer_agenda_settings where organization_id=p_org for update;
 select * into resource from public.customer_agenda_resources where id=p_resource and organization_id=p_org for update;
 if resource.id is null or not resource.enabled or settings.organization_id is null or not settings.enabled then raise exception 'AGENDA_UNAVAILABLE'; end if;
 if p_conversation is not null and not exists(select 1 from public.conversations where id=p_conversation and organization_id=p_org and lead_id=p_lead) then raise exception 'CONVERSATION_SCOPE';end if;
 if p_agent is not null and not exists(select 1 from public.agent_registry where id=p_agent and organization_id=p_org) and not exists(select 1 from public.agenda_internal_channel_agents(p_org) where id=p_agent) then raise exception 'AGENT_SCOPE';end if;
 if p_key is null or length(p_key) not between 1 and 180 then raise exception 'INVALID_REQUEST_KEY';end if;
 select * into booking from public.customer_agenda_bookings where organization_id=p_org and request_key=p_key;
 if booking.id is not null then
   if booking.lead_id<>p_lead or booking.resource_id<>p_resource or booking.starts_at<>p_start or booking.party_size<>p_party then raise exception 'REQUEST_KEY_CONFLICT';end if;
   return to_jsonb(booking);
 end if;
 seats:=resource.capacity;
 if cardinality(joined)>0 then
   if not settings.join_tables or resource.kind<>'table' or cardinality(joined)>5 or p_resource=any(joined)
     or (select count(distinct x) from unnest(joined) x)<>cardinality(joined)
     or (select count(*) from public.customer_agenda_resources r where r.organization_id=p_org and r.id=any(joined) and r.enabled and r.service_key=resource.service_key)<>cardinality(joined)
     then raise exception 'INVALID_APPOINTMENT';end if;
   select seats+sum(r.capacity) into seats from public.customer_agenda_resources r where r.id=any(joined);
 end if;
 if p_start is null or p_start<=now() or p_start>now()+interval '1 year' or p_party is null or p_party<1 or p_party>seats or (resource.kind='service' and p_party<>1) then raise exception 'INVALID_APPOINTMENT';end if;
 finish:=p_start+make_interval(mins=>resource.duration_minutes);
 cleared:=finish+make_interval(mins=>resource.buffer_minutes);
 local_start:=p_start at time zone settings.timezone; local_end:=finish at time zone settings.timezone;
 -- Opening day owns an overnight shift. A day off also closes its after-midnight portion.
 for member in select * from public.customer_agenda_resources where organization_id=p_org and id=any(p_resource||joined) loop
   if local_start::date=any(member.blocked_dates) or (local_end - interval '1 microsecond')::date=any(member.blocked_dates)
   or not exists(
     select 1 from jsonb_array_elements(member.weekly_hours) h
     cross join lateral (values (local_start::date),(local_start::date-1)) as d(day)
     where (h->'days') @> to_jsonb(array[extract(isodow from d.day)::integer])
     and not (d.day=any(member.blocked_dates))
     and ((not (h ? 'startDate') and not (h ? 'endDate'))
       or d.day between (h->>'startDate')::date and (h->>'endDate')::date)
     and local_start >= d.day + (h->>'start')::time
     and local_end <= d.day + (h->>'end')::time +
       case when (h->>'end')::time < (h->>'start')::time then interval '1 day' else interval '0' end
   ) then raise exception 'OUTSIDE_HOURS';end if;
 end loop;
 if p_replace is not null then
   select * into previous from public.customer_agenda_bookings where id=p_replace and organization_id=p_org and lead_id=p_lead for update;
   if previous.id is null or p_version is null or previous.status<>'booked' or previous.version<>p_version then raise exception 'STALE_BOOKING';end if;
   -- Another table of the same service keeps the promise. A person or a Google calendar does not change by itself.
   if previous.resource_id<>p_resource and (resource.kind<>'table' or resource.google_connected or previous.google_binding is not null
     or not exists(select 1 from public.customer_agenda_resources r where r.id=previous.resource_id and r.service_key=resource.service_key))
     then raise exception 'STALE_BOOKING';end if;
 end if;
 if p_replace is null and p_conversation is not null then
   select * into booking from public.customer_agenda_bookings where organization_id=p_org and resource_id=p_resource and lead_id=p_lead and conversation_id=p_conversation and starts_at=p_start and party_size=p_party and status='booked';
   if booking.id is not null then return to_jsonb(booking); end if;
 end if;
 select array_agg(distinct x) into related from unnest(p_resource||joined) m(id), unnest(public.agenda_busy_resources(p_org,m.id)) x;
 if exists(select 1 from public.customer_agenda_blocks where organization_id=p_org and resource_id=any(related) and starts_at<finish and ends_at>p_start) then raise exception 'SLOT_UNAVAILABLE'; end if;
 -- A table, another service of this owner, or another user of this room is exclusive. Each booking keeps its own travel time after it.
 if exists(select 1 from public.customer_agenda_bookings b join public.customer_agenda_resources r on r.id=b.resource_id
   where b.organization_id=p_org and (b.resource_id=any(related) or b.joined_resources && related)
   and (resource.kind='table' or b.resource_id<>p_resource) and b.status='booked'
   and b.starts_at<cleared and b.ends_at+make_interval(mins=>r.buffer_minutes)>p_start
   and (p_replace is null or b.id<>p_replace)) then raise exception 'SLOT_UNAVAILABLE'; end if;
 if resource.kind='service' then
   with own as (select starts_at,ends_at+make_interval(mins=>resource.buffer_minutes) until from public.customer_agenda_bookings
     where organization_id=p_org and resource_id=p_resource and status='booked' and (p_replace is null or id<>p_replace)
     and starts_at<cleared and ends_at+make_interval(mins=>resource.buffer_minutes)>p_start)
   select coalesce(max((select count(*) from own where own.starts_at<=points.at and own.until>points.at)),0) into occupied
   from (select p_start as at union select starts_at from own where starts_at>=p_start) points;
   if occupied>=resource.capacity then raise exception 'SLOT_UNAVAILABLE';end if;
 end if;
 if p_replace is null then
   insert into public.customer_agenda_bookings(organization_id,resource_id,joined_resources,lead_id,conversation_id,agent_id,starts_at,ends_at,party_size,request_key) values(p_org,p_resource,joined,p_lead,p_conversation,p_agent,p_start,finish,p_party,p_key) returning * into booking;
 else
   update public.customer_agenda_bookings set resource_id=p_resource,joined_resources=joined,starts_at=p_start,ends_at=finish,party_size=p_party,confirmed_at=null,version=version+1,updated_at=now(),request_key=p_key where id=p_replace returning * into booking;
 end if;
 insert into public.customer_agenda_events(organization_id,booking_id,version,event_type,actor) values(p_org,booking.id,booking.version,case when p_replace is null then 'booked' else 'rescheduled' end,'booking_service');
 return to_jsonb(booking);
end $$;

-- Calendar an item uses: its link, the company default, or the only service there is.
create or replace function public.agenda_item_allows(p_org uuid,p_linked uuid,p_resource uuid)
returns boolean language sql stable set search_path=public as $$
 select case when p_linked is not null then p_linked=p_resource or exists(
   select 1 from public.customer_agenda_resources a join public.customer_agenda_resources b on b.organization_id=a.organization_id and b.service_key=a.service_key
   where a.organization_id=p_org and a.id=p_linked and b.id=p_resource and (a.kind='table' or (a.pooled and b.pooled)))
 else (select count(distinct r.service_key)=1 and bool_or(r.id=p_resource) from public.customer_agenda_resources r
   where r.organization_id=p_org and r.enabled and jsonb_array_length(r.weekly_hours)>0) end
$$;

create function public.reserve_customer_appointment_item(
 p_org uuid,p_resource uuid,p_lead uuid,p_start timestamptz,p_party integer,p_key text,p_item uuid default null,
 p_conversation uuid default null,p_agent uuid default null,p_replace uuid default null,p_version integer default null,p_joined uuid[] default '{}'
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
   if not coalesce(public.agenda_item_allows(p_org,coalesce(nullif(item.metadata->'fulfillment'->>'agenda_resource_id',''),
     nullif(item.metadata->'fulfillment'->>'agendaResourceId',''),
     (select default_resource_id::text from public.customer_agenda_settings where organization_id=p_org))::uuid,p_resource),false)
     then raise exception 'AGENDA_RESOURCE_SCOPE'; end if;
   agent_ids:=coalesce(item.metadata->'assigned_agent_ids',item.metadata->'agent_ids','[]'::jsonb);
   instance_ids:=coalesce(item.metadata->'assigned_whatsapp_instance_ids',item.metadata->'whatsapp_instance_ids','[]'::jsonb);
   if (jsonb_array_length(agent_ids)>0 or jsonb_array_length(instance_ids)>0)
     and not (agent_ids @> jsonb_build_array(p_agent::text))
     and not exists(select 1 from public.whatsapp_instances wi where wi.organization_id=p_org
       and wi.metadata->>'agent_id'=p_agent::text and instance_ids @> jsonb_build_array(wi.id::text))
     then raise exception 'AGENT_SCOPE'; end if;
 end if;
 result:=public.reserve_customer_appointment(p_org,p_resource,p_lead,p_start,p_party,p_key,p_conversation,p_agent,p_replace,p_version,p_joined);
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
 if exists(select 1 from public.customer_agenda_bookings where organization_id=p_org and (resource_id=any(related) or joined_resources && related) and status='booked' and starts_at<p_end and ends_at>p_start) then raise exception 'SLOT_UNAVAILABLE';end if;
 insert into public.customer_agenda_blocks(organization_id,resource_id,starts_at,ends_at,title,request_key) values(p_org,p_resource,p_start,p_end,p_title,p_key) returning * into existing;
 return to_jsonb(existing);
end $$;

-- Closes everything at once, or nothing: a half-closed house would still take bookings.
create or replace function public.block_whole_agenda(p_org uuid,p_start timestamptz,p_end timestamptz,p_title text,p_key text)
returns integer language plpgsql security definer set search_path=public as $$
declare r record; total integer:=0;
begin
 if nullif(p_key,'') is null or length(p_key)>120 then raise exception 'INVALID_APPOINTMENT';end if;
 for r in select id from public.customer_agenda_resources where organization_id=p_org order by id loop
   perform public.block_customer_agenda(p_org,r.id,p_start,p_end,p_title,'all:'||p_key||':'||r.id); total:=total+1;
 end loop;
 if total=0 then raise exception 'AGENDA_UNAVAILABLE';end if;
 return total;
end $$;

-- Several tables or people saved together, with the first routing choice when the agenda is new.
create or replace function public.create_agenda_resources(p_org uuid,p_rows jsonb,p_choice text default null,p_join boolean default null)
returns integer language plpgsql security invoker set search_path=public as $$
declare selected_agent uuid; total integer;
begin
 perform 1 from public.customer_agenda_settings where organization_id=p_org and enabled for update;
 if not found then raise exception 'AGENDA_UNAVAILABLE';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 200
   or (select count(*) from public.customer_agenda_resources where organization_id=p_org)+jsonb_array_length(p_rows)>300 then raise exception 'AGENDA_LIMIT';end if;
 if p_choice is not null then
   if exists(select 1 from public.customer_agenda_resources where organization_id=p_org)
     or not exists(select 1 from public.customer_agenda_settings where organization_id=p_org and booking_agent_id is null and whatsapp_enabled) then raise exception 'STALE_AGENDA_SETUP';end if;
   if p_choice not in ('manual','auto') then
     selected_agent:=p_choice::uuid;
     if not exists(select 1 from public.agent_registry where organization_id=p_org and id=selected_agent)
       and not exists(select 1 from public.agenda_internal_channel_agents(p_org) where id=selected_agent) then raise exception 'AGENT_SCOPE';end if;
   end if;
 end if;
 if exists(select 1 from jsonb_populate_recordset(null::public.customer_agenda_resources,p_rows) n join public.customer_agenda_resources r
   on r.organization_id=p_org and r.kind=n.kind and lower(trim(r.name))=lower(trim(n.name)) and lower(trim(r.service_name))=lower(trim(n.service_name))) then raise exception 'DUPLICATE_RESOURCE';end if;
 insert into public.customer_agenda_resources(organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours,blocked_dates,return_days,enabled,location_address,location_url,shared_space,buffer_minutes,min_notice_minutes,pooled)
 select p_org,n.name,n.service_name,n.kind,n.duration_minutes,n.capacity,n.weekly_hours,coalesce(n.blocked_dates,'{}'),n.return_days,coalesce(n.enabled,true),n.location_address,n.location_url,n.shared_space,coalesce(n.buffer_minutes,0),coalesce(n.min_notice_minutes,0),coalesce(n.pooled,false)
 from jsonb_populate_recordset(null::public.customer_agenda_resources,p_rows) n;
 get diagnostics total=row_count;
 update public.customer_agenda_settings set join_tables=coalesce(p_join,join_tables),updated_at=now(),
   booking_agent_id=case when p_choice is null then booking_agent_id else selected_agent end,
   whatsapp_enabled=case when p_choice is null then whatsapp_enabled else p_choice<>'manual' end where organization_id=p_org;
 return total;
end $$;

-- An item could not be linked to a table, only to a person. Triggers keep their current text otherwise.
do $fix$
declare fn regprocedure; definition text;
begin
 foreach fn in array array['public.guard_catalog_agenda_activation()'::regprocedure,'public.apply_catalog_activity_profile()'::regprocedure] loop
   definition:=pg_get_functiondef(fn);
   if strpos(definition,'and kind=''service''')>0 then execute replace(definition,'and kind=''service''',''); end if;
 end loop;
end $fix$;

revoke all on function public.reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[]) from public,anon,authenticated;
revoke all on function public.reserve_customer_appointment_item(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,uuid,integer,uuid[]) from public,anon,authenticated;
revoke all on function public.agenda_item_allows(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.block_whole_agenda(uuid,timestamptz,timestamptz,text,text) from public,anon,authenticated;
revoke all on function public.create_agenda_resources(uuid,jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[]) to service_role;
grant execute on function public.reserve_customer_appointment_item(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,uuid,integer,uuid[]) to service_role;
grant execute on function public.agenda_item_allows(uuid,uuid,uuid) to service_role;
grant execute on function public.block_whole_agenda(uuid,timestamptz,timestamptz,text,text) to service_role;
grant execute on function public.create_agenda_resources(uuid,jsonb,text,boolean) to service_role;
commit;
notify pgrst, 'reload schema';
