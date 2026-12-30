-- Fixed time: the same customer, on the same weekday and hour, every one to four weeks.
begin;
alter table public.customer_agenda_settings add column if not exists series_by_agent boolean not null default true;

create table public.customer_agenda_series (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 lead_id uuid not null references public.leads(id) on delete cascade,
 conversation_id uuid references public.conversations(id) on delete set null,
 agent_id uuid,
 resource_id uuid not null references public.customer_agenda_resources(id) on delete cascade,
 joined_resources uuid[] not null default '{}',
 party_size integer not null default 1 check (party_size between 1 and 100),
 catalog_item_id uuid,
 first_day date not null, start_time time not null,
 every_weeks smallint not null default 1 check (every_weeks between 1 and 4),
 last_day date check (last_day is null or last_day>=first_day),
 -- Days up to here were already turned into bookings; later ones are only kept free.
 made_until date not null,
 skipped jsonb not null default '[]',
 status text not null default 'active' check (status in ('active','ended')),
 request_key text not null check (length(request_key) between 1 and 180),
 created_at timestamptz not null default now(), ended_at timestamptz,
 unique (organization_id,request_key)
);
create index agenda_series_active on public.customer_agenda_series(organization_id,made_until) where status='active';
create index agenda_series_lead on public.customer_agenda_series(lead_id);
create index agenda_series_resource on public.customer_agenda_series(resource_id);
alter table public.customer_agenda_series enable row level security;
revoke all on public.customer_agenda_series from anon,authenticated;
grant all on public.customer_agenda_series to service_role;
alter table public.customer_agenda_bookings add column if not exists series_id uuid references public.customer_agenda_series(id) on delete set null;
create index if not exists agenda_booking_series on public.customer_agenda_bookings(series_id,starts_at) where series_id is not null;

-- Besides the waiting list offers, the days of a fixed time that are not bookings yet are also kept.
create or replace function public.agenda_held_slots(p_org uuid,p_resources uuid[],p_start timestamptz,p_end timestamptz,p_lead uuid) returns integer
language sql stable security definer set search_path=public as $$
 select (select count(*) from public.customer_agenda_waitlist w join public.customer_agenda_resources r on r.id=w.offered_resource
 where w.organization_id=p_org and w.status='offered' and w.offer_expires_at>now() and w.lead_id<>p_lead
 and (w.offered_resource=any(p_resources) or w.offered_joined && p_resources)
 and w.offered_start<p_end and w.offered_end+make_interval(mins=>r.buffer_minutes)>p_start)::integer
 +(select count(*) from public.customer_agenda_series s join public.customer_agenda_resources r on r.id=s.resource_id
 join public.customer_agenda_settings c on c.organization_id=s.organization_id
 cross join lateral (select g::date as on_day from generate_series(((p_start at time zone c.timezone)::date-1)::timestamp,((p_end at time zone c.timezone)::date)::timestamp,interval '1 day') g) d
 cross join lateral (select (d.on_day+s.start_time) at time zone c.timezone as starts) t
 where s.organization_id=p_org and s.status='active' and s.lead_id<>p_lead
 and (s.resource_id=any(p_resources) or s.joined_resources && p_resources)
 and d.on_day>s.made_until and d.on_day>=s.first_day and (s.last_day is null or d.on_day<=s.last_day)
 and (d.on_day-s.first_day)%(7*s.every_weeks)=0
 and t.starts<p_end and t.starts+make_interval(mins=>r.duration_minutes+r.buffer_minutes)>p_start)::integer
$$;

-- Turns the next days into bookings, each one under the same rules as any other. A day that does not fit is skipped and explained.
create or replace function public.extend_agenda_series(p_series uuid,p_until date) returns jsonb
language plpgsql security definer set search_path=public as $$
declare s public.customer_agenda_series; settings public.customer_agenda_settings; resource public.customer_agenda_resources; booking public.customer_agenda_bookings;
 saved jsonb; day date; starts timestamptz; reason text; made jsonb:='[]'; left_out jsonb:='[]'; told boolean;
begin
 select * into s from public.customer_agenda_series where id=p_series;
 if s.id is null then return null; end if;
 -- Same order of locks as a reservation.
 perform 1 from public.leads where id=s.lead_id for update;
 select * into settings from public.customer_agenda_settings where organization_id=s.organization_id for update;
 select * into s from public.customer_agenda_series where id=p_series and status='active' for update;
 if s.id is null then return null; end if;
 select * into resource from public.customer_agenda_resources where id=s.resource_id;
 -- Paused calendar: nothing is lost, the days are made when it comes back.
 if settings.organization_id is null or not settings.enabled or not resource.enabled then raise exception 'AGENDA_UNAVAILABLE'; end if;
 told:=exists(select 1 from public.customer_agenda_bookings where series_id=s.id);
 day:=s.first_day;
 while day<=least(p_until,coalesce(s.last_day,p_until)) loop
   if day>s.made_until then
     starts:=(day+s.start_time) at time zone settings.timezone; reason:=null; booking:=null;
     if starts<=now() then reason:='past';
     else
       select * into booking from public.customer_agenda_bookings where organization_id=s.organization_id and lead_id=s.lead_id
         and resource_id=s.resource_id and starts_at=starts and status='booked' and series_id is null for update;
       if booking.id is not null then update public.customer_agenda_bookings set series_id=s.id where id=booking.id;
       else begin
         saved:=public.reserve_customer_appointment_item(s.organization_id,s.resource_id,s.lead_id,starts,s.party_size,'series:'||s.id||':'||day,
           s.catalog_item_id,s.conversation_id,s.agent_id,null,null,s.joined_resources);
         update public.customer_agenda_bookings set series_id=s.id where id=(saved->>'id')::uuid;
         -- One message when the fixed time is created, not one for each day.
         if told then update public.customer_agenda_events set actor='series' where booking_id=(saved->>'id')::uuid and event_type='booked'; end if;
         told:=true;
       exception when others then
         if sqlerrm like '%SLOT_UNAVAILABLE%' then reason:='busy';
         elsif sqlerrm like '%OUTSIDE_HOURS%' then
           reason:=case when resource.closed_on_holidays and public.is_national_holiday(day) and not day=any(coalesce(resource.open_holidays,'{}')) then 'holiday' else 'closed' end;
         else raise; end if;
       end; end if;
     end if;
     if reason is null then made:=made||to_jsonb(day::text); else left_out:=left_out||jsonb_build_object('day',day::text,'reason',reason); end if;
   end if;
   day:=day+7*s.every_weeks;
 end loop;
 update public.customer_agenda_series set made_until=greatest(made_until,p_until),
   skipped=(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(customer_agenda_series.skipped) x where (x->>'day')::date>=current_date-1)||left_out
 where id=s.id;
 return jsonb_build_object('made',made,'skipped',left_out);
end $$;

-- Ends the fixed time and frees every coming day, including a day moved to another hour.
create or replace function public.end_agenda_series(p_org uuid,p_series uuid,p_actor text,p_silent boolean default false) returns integer
language plpgsql security definer set search_path=public as $$
declare s public.customer_agenda_series; booking public.customer_agenda_bookings; freed integer:=0;
begin
 select * into s from public.customer_agenda_series where id=p_series and organization_id=p_org;
 if s.id is null then return null; end if;
 perform 1 from public.leads where id=s.lead_id for update;
 perform 1 from public.customer_agenda_settings where organization_id=p_org for update;
 update public.customer_agenda_series set status='ended',ended_at=now() where id=p_series and status='active';
 if not found then return null; end if;
 for booking in select * from public.customer_agenda_bookings where series_id=p_series and status='booked' and starts_at>now() order by starts_at for update loop
   perform public.update_customer_appointment(p_org,booking.id,booking.version,'cancel',p_actor);
   update public.customer_agenda_events set actor=case when freed=0 and not p_silent then 'series_end' else 'series' end
     where booking_id=booking.id and version=booking.version+1;
   freed:=freed+1;
 end loop;
 update public.customer_agenda_waitlist set check_due=now() where organization_id=p_org and status='waiting';
 return freed;
end $$;

-- p_dry answers which days would work and leaves nothing behind.
create or replace function public.create_agenda_series(p_org uuid,p_lead uuid,p_resource uuid,p_joined uuid[],p_party integer,p_first date,p_time time,p_weeks integer,p_last date,
 p_item uuid,p_conversation uuid,p_agent uuid,p_key text,p_until date,p_replace uuid default null,p_dry boolean default false) returns jsonb
language plpgsql security definer set search_path=public as $$
declare s public.customer_agenda_series; result jsonb; dates jsonb;
begin
 perform 1 from public.leads where id=p_lead and organization_id=p_org for update;
 if not found then raise exception 'LEAD_SCOPE'; end if;
 perform 1 from public.customer_agenda_settings where organization_id=p_org and enabled for update;
 if not found then raise exception 'AGENDA_UNAVAILABLE'; end if;
 select * into s from public.customer_agenda_series where organization_id=p_org and request_key=p_key;
 if s.id is not null then
   if s.lead_id<>p_lead or s.first_day<>p_first or s.start_time<>p_time then raise exception 'REQUEST_KEY_CONFLICT'; end if;
   return jsonb_build_object('id',s.id,'resource_id',s.resource_id,'skipped',s.skipped,'made',
     (select coalesce(jsonb_agg((b.starts_at at time zone c.timezone)::date::text order by b.starts_at),'[]') from public.customer_agenda_bookings b join public.customer_agenda_settings c on c.organization_id=b.organization_id where b.series_id=s.id and b.status='booked'));
 end if;
 perform 1 from public.customer_agenda_resources where id=p_resource and organization_id=p_org and enabled and not google_connected;
 if not found then raise exception 'SERIES_RESOURCE'; end if;
 if p_first is null or p_time is null or p_until is null or p_first<current_date-1 or p_first>current_date+180 or p_until>current_date+350 or p_weeks not between 1 and 4 or p_last<p_first then raise exception 'INVALID_APPOINTMENT'; end if;
 begin
   if p_replace is not null then
     perform 1 from public.customer_agenda_series where id=p_replace and organization_id=p_org and lead_id=p_lead and status='active';
     if not found then raise exception 'STALE_SERIES'; end if;
     perform public.end_agenda_series(p_org,p_replace,'series',true);
   end if;
   if (select count(*) from public.customer_agenda_series where organization_id=p_org and lead_id=p_lead and status='active')>=5 then raise exception 'SERIES_LIMIT'; end if;
   insert into public.customer_agenda_series(organization_id,lead_id,conversation_id,agent_id,resource_id,joined_resources,party_size,catalog_item_id,first_day,start_time,every_weeks,last_day,made_until,request_key)
    values(p_org,p_lead,p_conversation,p_agent,p_resource,coalesce(p_joined,'{}'),p_party,p_item,p_first,p_time,p_weeks,p_last,p_first-1,p_key) returning * into s;
   dates:=public.extend_agenda_series(s.id,p_until);
   result:=dates||jsonb_build_object('id',s.id,'resource_id',p_resource);
   if jsonb_array_length(dates->'made')=0 and not p_dry then raise exception 'SLOT_UNAVAILABLE'; end if;
   if p_dry then raise exception 'SERIES_PREVIEW'; end if;
 exception when others then
   if sqlerrm<>'SERIES_PREVIEW' then raise; end if;
 end;
 return result;
end $$;

revoke all on function public.agenda_held_slots(uuid,uuid[],timestamptz,timestamptz,uuid),public.extend_agenda_series(uuid,date),public.end_agenda_series(uuid,uuid,text,boolean),
 public.create_agenda_series(uuid,uuid,uuid,uuid[],integer,date,time,integer,date,uuid,uuid,uuid,text,date,uuid,boolean) from public,anon,authenticated;
grant execute on function public.agenda_held_slots(uuid,uuid[],timestamptz,timestamptz,uuid),public.extend_agenda_series(uuid,date),public.end_agenda_series(uuid,uuid,text,boolean),
 public.create_agenda_series(uuid,uuid,uuid,uuid[],integer,date,time,integer,date,uuid,uuid,uuid,text,date,uuid,boolean) to service_role;
commit;
notify pgrst, 'reload schema';
