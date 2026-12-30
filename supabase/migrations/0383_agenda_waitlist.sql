-- Waiting list: when a time opens, it is held for the first person in line, then for the next.
begin;
alter table public.customer_agenda_settings
 add column if not exists waitlist_minutes smallint not null default 60 check (waitlist_minutes in (0,30,60,120));

create table public.customer_agenda_waitlist (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 lead_id uuid not null references public.leads(id) on delete cascade,
 conversation_id uuid references public.conversations(id) on delete set null,
 agent_id uuid,
 -- Any of these tables or people serves the customer.
 resource_ids uuid[] not null check (cardinality(resource_ids) between 1 and 300),
 catalog_item_id uuid,
 party_size integer not null default 1 check (party_size between 1 and 100),
 first_day date not null, last_day date not null, from_time time, to_time time,
 -- The booking given up when the new time is taken.
 replace_booking_id uuid references public.customer_agenda_bookings(id) on delete set null,
 status text not null default 'waiting' check (status in ('waiting','offered','booked','left','expired')),
 booking_id uuid references public.customer_agenda_bookings(id) on delete set null,
 offer_token uuid unique, offered_resource uuid, offered_joined uuid[] not null default '{}',
 offered_start timestamptz, offered_end timestamptz, offer_expires_at timestamptz,
 seen_starts timestamptz[] not null default '{}', missed integer not null default 0,
 -- Set when something opened and this entry still has to be compared with the calendar.
 check_due timestamptz default now(), attempts integer not null default 0, problem text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (last_day>=first_day and last_day<=first_day+31),
 check ((from_time is null and to_time is null) or (from_time is not null and to_time is not null and to_time>from_time)),
 check (status<>'offered' or (offer_token is not null and offered_resource is not null and offered_start is not null and offered_end is not null and offer_expires_at is not null))
);
create index agenda_waitlist_line on public.customer_agenda_waitlist(organization_id,created_at) where status in ('waiting','offered');
create index agenda_waitlist_due on public.customer_agenda_waitlist(check_due) where status='waiting' and check_due is not null;
create index agenda_waitlist_held on public.customer_agenda_waitlist(offer_expires_at) where status='offered';
create index agenda_waitlist_lead on public.customer_agenda_waitlist(lead_id);
alter table public.customer_agenda_waitlist enable row level security;
revoke all on public.customer_agenda_waitlist from anon,authenticated;
grant all on public.customer_agenda_waitlist to service_role;

-- How many times held for other customers overlap this period.
create or replace function public.agenda_held_slots(p_org uuid,p_resources uuid[],p_start timestamptz,p_end timestamptz,p_lead uuid) returns integer
language sql stable security definer set search_path=public as $$
 select count(*)::integer from public.customer_agenda_waitlist w join public.customer_agenda_resources r on r.id=w.offered_resource
 where w.organization_id=p_org and w.status='offered' and w.offer_expires_at>now() and w.lead_id<>p_lead
 and (w.offered_resource=any(p_resources) or w.offered_joined && p_resources)
 and w.offered_start<p_end and w.offered_end+make_interval(mins=>r.buffer_minutes)>p_start
$$;

-- Holds the time under the same lock as a reservation.
create or replace function public.offer_agenda_waitlist(p_org uuid,p_entry uuid,p_resource uuid,p_joined uuid[],p_start timestamptz,p_end timestamptz,p_expires timestamptz)
returns jsonb language plpgsql security definer set search_path=public as $$
declare entry public.customer_agenda_waitlist;
begin
 perform 1 from public.customer_agenda_settings where organization_id=p_org and enabled and waitlist_minutes>0 for update;
 if not found then return null; end if;
 update public.customer_agenda_waitlist set status='offered',offer_token=gen_random_uuid(),offered_resource=p_resource,offered_joined=coalesce(p_joined,'{}'),
   offered_start=p_start,offered_end=p_end,offer_expires_at=p_expires,updated_at=now()
 where id=p_entry and organization_id=p_org and status='waiting' and p_resource=any(resource_ids)
   and p_expires>now() and p_expires<p_start returning * into entry;
 return case when entry.id is null then null else to_jsonb(entry) end;
end $$;

-- Gives the held time back. 'passed' and 'missed' are not offered that same time again; 'unsent' never heard about it.
create or replace function public.release_agenda_waitlist(p_org uuid,p_entry uuid,p_token uuid,p_reason text)
returns text language plpgsql security definer set search_path=public as $$
declare entry public.customer_agenda_waitlist; next_status text;
begin
 if p_reason not in ('passed','missed','unsent','left') then raise exception 'INVALID_REASON'; end if;
 select * into entry from public.customer_agenda_waitlist where id=p_entry and organization_id=p_org for update;
 if entry.id is null or entry.status not in ('waiting','offered') then return null; end if;
 if p_reason<>'left' and (entry.status<>'offered' or entry.offer_token is distinct from p_token) then return null; end if;
 next_status:=case when p_reason='left' then 'left' when p_reason='missed' and entry.missed>=2 then 'expired' else 'waiting' end;
 update public.customer_agenda_waitlist set status=next_status,offer_expires_at=null,
   seen_starts=case when p_reason in ('passed','missed') and offered_start is not null then array_append(seen_starts,offered_start) else seen_starts end,
   missed=case p_reason when 'missed' then missed+1 when 'passed' then 0 else missed end,
   attempts=case when p_reason='unsent' then attempts+1 else 0 end,
   check_due=case when next_status<>'waiting' then null when p_reason<>'unsent' then now() when attempts<2 then now()+interval '30 minutes' end,
   updated_at=now() where id=p_entry;
 -- What this person did not take goes to whoever is next.
 if entry.status='offered' then
   update public.customer_agenda_waitlist set check_due=now() where organization_id=p_org and status='waiting' and id<>p_entry;
 end if;
 return next_status;
end $$;

create or replace function public.agenda_waitlist_bookings() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op<>'DELETE' and new.status='booked' and (tg_op='INSERT' or new.starts_at<>old.starts_at) then
   update customer_agenda_waitlist set status='booked',booking_id=new.id,offer_expires_at=null,check_due=null,problem=null,updated_at=now()
   where organization_id=new.organization_id and lead_id=new.lead_id and status in ('waiting','offered') and new.resource_id=any(resource_ids);
   if found then update customer_agenda_waitlist set check_due=now() where organization_id=new.organization_id and status='waiting'; end if;
 end if;
 if tg_op='UPDATE' and new.status<>'booked' and old.status='booked' then
   update customer_agenda_waitlist set replace_booking_id=null where replace_booking_id=new.id and status in ('waiting','offered');
 end if;
 if (tg_op='DELETE' and old.status='booked') or (tg_op='UPDATE' and old.status='booked'
   and (new.status='cancelled' or new.starts_at<>old.starts_at or new.resource_id<>old.resource_id or new.joined_resources<>old.joined_resources)) then
   update customer_agenda_waitlist set check_due=now() where organization_id=old.organization_id and status='waiting';
 end if;
 return null;
end $$;
create trigger agenda_waitlist_bookings after insert or update or delete on public.customer_agenda_bookings
 for each row execute function public.agenda_waitlist_bookings();

-- A removed block, a new shift or a holiday opened also makes room. The new hours of one person can free a shared room.
create or replace function public.agenda_waitlist_openings() returns trigger language plpgsql security definer set search_path=public as $$
begin
 update customer_agenda_waitlist set check_due=now() where organization_id=old.organization_id and status='waiting';
 return null;
end $$;
create trigger agenda_waitlist_blocks after delete on public.customer_agenda_blocks
 for each row execute function public.agenda_waitlist_openings();
create trigger agenda_waitlist_resources after update of weekly_hours,blocked_dates,closed_on_holidays,open_holidays,enabled,capacity,duration_minutes,buffer_minutes,min_notice_minutes on public.customer_agenda_resources
 for each row execute function public.agenda_waitlist_openings();

-- Nobody else, not even the team by accident, takes a time while it is held for someone.
do $patch$
declare src text; exclusive text:='if resource.kind=''service'' then'; shared text:='if occupied>=resource.capacity then';
begin
 src:=pg_get_functiondef('public.reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[])'::regprocedure);
 if position('agenda_held_slots' in src)>0 then return; end if;
 if position(exclusive in src)=0 or position(shared in src)=0 then raise exception 'unexpected reservation body'; end if;
 src:=replace(src,exclusive,'if public.agenda_held_slots(p_org,case when resource.kind=''table'' then related else array_remove(related,p_resource) end,p_start,cleared,p_lead)>0 then raise exception ''SLOT_UNAVAILABLE''; end if;'||E'\n '||exclusive);
 execute replace(src,shared,'occupied:=occupied+public.agenda_held_slots(p_org,array[p_resource],p_start,cleared,p_lead);'||E'\n   '||shared);
end $patch$;

revoke all on function public.agenda_held_slots(uuid,uuid[],timestamptz,timestamptz,uuid),public.offer_agenda_waitlist(uuid,uuid,uuid,uuid[],timestamptz,timestamptz,timestamptz),
 public.release_agenda_waitlist(uuid,uuid,uuid,text),public.agenda_waitlist_bookings(),public.agenda_waitlist_openings() from public,anon,authenticated;
grant execute on function public.agenda_held_slots(uuid,uuid[],timestamptz,timestamptz,uuid),public.offer_agenda_waitlist(uuid,uuid,uuid,uuid[],timestamptz,timestamptz,timestamptz),
 public.release_agenda_waitlist(uuid,uuid,uuid,text) to service_role;
commit;
notify pgrst, 'reload schema';
