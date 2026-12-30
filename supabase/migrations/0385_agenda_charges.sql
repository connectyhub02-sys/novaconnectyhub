-- Paid bookings: a deposit, the whole price or a reservation fee, by Pix, straight to the company's own account.
-- Everything starts free, and a company only sees the option after charges_allowed is turned on for it.
begin;
alter table public.customer_agenda_settings
 add column if not exists charges_allowed boolean not null default false,
 add column if not exists charge_hold_minutes smallint not null default 30 check (charge_hold_minutes in (15,30,60,120));
alter table public.customer_agenda_resources
 add column if not exists charge_mode text not null default 'free' check (charge_mode in ('free','deposit','full','fee')),
 add column if not exists charge_amount numeric(10,2) check (charge_amount between 5 and 50000),
 add column if not exists charge_per_person boolean not null default false,
 add column if not exists charge_audience text not null default 'all' check (charge_audience in ('all','new_or_missed','missed')),
 add column if not exists charge_refund_hours smallint not null default 24 check (charge_refund_hours between 0 and 720),
 add constraint agenda_charge_amount check (charge_mode='free' or charge_amount is not null);

create table public.customer_agenda_charges (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 lead_id uuid not null references public.leads(id) on delete cascade,
 conversation_id uuid references public.conversations(id) on delete set null,
 agent_id uuid,
 resource_id uuid not null references public.customer_agenda_resources(id) on delete cascade,
 joined_resources uuid[] not null default '{}',
 party_size integer not null check (party_size between 1 and 100),
 catalog_item_id uuid,
 starts_at timestamptz not null, ends_at timestamptz not null,
 -- The price and the rule the customer accepted. Later changes in the service never touch them.
 mode text not null check (mode in ('deposit','full','fee')),
 amount numeric(10,2) not null check (amount>0), refund_hours smallint not null,
 status text not null default 'waiting' check (status in ('waiting','paid','expired','cancelled')),
 expires_at timestamptz not null,
 provider_payment_id text, provider_mode text, pix_code text, paid_at timestamptz,
 booking_id uuid references public.customer_agenda_bookings(id) on delete set null,
 -- Where the money is. 'credit': paid, but the time was gone. 'refund_due': the company has to give it back.
 money text not null default 'none' check (money in ('none','held','used','kept','credit','refund_due','refunding','refunded')),
 refund_reason text check (refund_reason in ('in_time','company','late','team')),
 refunded_at timestamptz, refunded_by text, problem text,
 -- What the customer still has to be told, written once.
 tell text check (tell in ('pix','expired','late','refunded')), tell_after timestamptz, tell_tries smallint not null default 0,
 -- A closed charge is checked at the provider until it is certain that nobody can pay it.
 verify_due timestamptz default now(), verify_tries integer not null default 0,
 request_key text not null check (length(request_key) between 1 and 180),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique (organization_id,request_key),
 check ((status='paid')=(money<>'none'))
);
create unique index agenda_charge_one_waiting on public.customer_agenda_charges(organization_id,lead_id) where status='waiting';
create unique index agenda_charge_booking on public.customer_agenda_charges(booking_id) where money='held';
create index agenda_charge_held on public.customer_agenda_charges(organization_id,starts_at) where status='waiting';
create index agenda_charge_verify on public.customer_agenda_charges(verify_due) where verify_due is not null;
create index agenda_charge_tell on public.customer_agenda_charges(tell_after) where tell is not null;
create index agenda_charge_list on public.customer_agenda_charges(organization_id,created_at desc);
create index agenda_charge_lead on public.customer_agenda_charges(lead_id);
create index agenda_charge_resource on public.customer_agenda_charges(resource_id);
create unique index agenda_charge_payment on public.customer_agenda_charges(provider_payment_id) where provider_payment_id is not null;
alter table public.customer_agenda_charges enable row level security;
revoke all on public.customer_agenda_charges from anon,authenticated;
grant all on public.customer_agenda_charges to service_role;

-- A new table or person of a service is charged like the others.
create or replace function public.agenda_charge_inherit() returns trigger language plpgsql security definer set search_path=public as $$
declare other public.customer_agenda_resources;
begin
 if new.charge_mode<>'free' then return new; end if;
 select * into other from customer_agenda_resources where organization_id=new.organization_id and kind=new.kind
   and service_key=new.kind||':'||lower(regexp_replace(trim(new.service_name),'[[:space:]]+',' ','g')) order by created_at limit 1;
 if other.id is not null then
   new.charge_mode:=other.charge_mode; new.charge_amount:=other.charge_amount; new.charge_per_person:=other.charge_per_person;
   new.charge_audience:=other.charge_audience; new.charge_refund_hours:=other.charge_refund_hours;
 end if;
 return new;
end $$;
create trigger agenda_charge_inherit before insert on public.customer_agenda_resources for each row execute function public.agenda_charge_inherit();

-- A time waiting for its payment is kept like a waiting list offer. The five minutes after the deadline are for cancelling the Pix.
create or replace function public.agenda_held_slots(p_org uuid,p_resources uuid[],p_start timestamptz,p_end timestamptz,p_lead uuid) returns integer
language sql stable security definer set search_path=public as $$
 select (select count(*) from public.customer_agenda_waitlist w join public.customer_agenda_resources r on r.id=w.offered_resource
 where w.organization_id=p_org and w.status='offered' and w.offer_expires_at>now() and w.lead_id<>p_lead
 and (w.offered_resource=any(p_resources) or w.offered_joined && p_resources)
 and w.offered_start<p_end and w.offered_end+make_interval(mins=>r.buffer_minutes)>p_start)::integer
 +(select count(*) from public.customer_agenda_charges c join public.customer_agenda_resources r on r.id=c.resource_id
 where c.organization_id=p_org and c.status='waiting' and c.expires_at+interval '5 minutes'>now() and c.lead_id<>p_lead
 and (c.resource_id=any(p_resources) or c.joined_resources && p_resources)
 and c.starts_at<p_end and c.ends_at+make_interval(mins=>r.buffer_minutes)>p_start)::integer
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

-- Keeps the time while the customer pays. The booking itself is tried and undone, so every rule of a reservation applies.
create or replace function public.hold_agenda_charge(p_org uuid,p_resource uuid,p_joined uuid[],p_lead uuid,p_start timestamptz,p_party integer,p_item uuid,
 p_conversation uuid,p_agent uuid,p_key text,p_mode text,p_amount numeric,p_refund_hours integer) returns jsonb
language plpgsql security definer set search_path=public as $$
declare charge public.customer_agenda_charges; settings public.customer_agenda_settings; resource public.customer_agenda_resources;
begin
 perform 1 from public.leads where id=p_lead and organization_id=p_org for update;
 if not found then raise exception 'LEAD_SCOPE'; end if;
 select * into settings from public.customer_agenda_settings where organization_id=p_org and enabled and charges_allowed for update;
 if settings.organization_id is null then raise exception 'AGENDA_UNAVAILABLE'; end if;
 select * into charge from public.customer_agenda_charges where organization_id=p_org and request_key=p_key;
 if charge.id is not null then return to_jsonb(charge); end if;
 if exists(select 1 from public.customer_agenda_charges where organization_id=p_org and lead_id=p_lead and status='waiting') then raise exception 'CHARGE_WAITING'; end if;
 -- Holding without ever paying would keep the calendar closed for free.
 if (select count(*) from public.customer_agenda_charges where organization_id=p_org and lead_id=p_lead and status='expired' and created_at>now()-interval '24 hours')>=3 then raise exception 'CHARGE_LIMIT'; end if;
 select * into resource from public.customer_agenda_resources where id=p_resource and organization_id=p_org;
 begin
   perform public.reserve_customer_appointment_item(p_org,p_resource,p_lead,p_start,p_party,left('try:'||p_key,180),p_item,p_conversation,p_agent,null,null,p_joined);
   raise exception 'CHARGE_PREVIEW';
 exception when others then
   if sqlerrm<>'CHARGE_PREVIEW' then raise; end if;
 end;
 insert into public.customer_agenda_charges(organization_id,lead_id,conversation_id,agent_id,resource_id,joined_resources,party_size,catalog_item_id,starts_at,ends_at,
   mode,amount,refund_hours,expires_at,verify_due,request_key)
 values(p_org,p_lead,p_conversation,p_agent,p_resource,coalesce(p_joined,'{}'),p_party,p_item,p_start,p_start+make_interval(mins=>resource.duration_minutes),
   p_mode,p_amount,p_refund_hours,least(now()+make_interval(mins=>settings.charge_hold_minutes),p_start),now()+interval '3 minutes',p_key) returning * into charge;
 return to_jsonb(charge);
end $$;

-- Turns the money into the booking. Paid late still works when the time is free; otherwise the customer keeps a credit.
create or replace function public.settle_agenda_charge(p_charge uuid,p_payment text,p_paid_at timestamptz) returns jsonb
language plpgsql security definer set search_path=public as $$
declare charge public.customer_agenda_charges; saved jsonb;
begin
 select * into charge from public.customer_agenda_charges where id=p_charge;
 if charge.id is null then return null; end if;
 perform 1 from public.leads where id=charge.lead_id for update;
 perform 1 from public.customer_agenda_settings where organization_id=charge.organization_id for update;
 select * into charge from public.customer_agenda_charges where id=p_charge for update;
 if charge.status='paid' then return to_jsonb(charge)||'{"settled":false}'; end if;
 begin
   saved:=public.reserve_customer_appointment_item(charge.organization_id,charge.resource_id,charge.lead_id,charge.starts_at,charge.party_size,'charge:'||charge.id,
     charge.catalog_item_id,charge.conversation_id,charge.agent_id,null,null,charge.joined_resources);
   -- The same customer already had this time paid by another charge.
   if exists(select 1 from public.customer_agenda_charges where booking_id=(saved->>'id')::uuid and money='held') then saved:=null; end if;
 exception when others then
   if sqlerrm !~ 'SLOT_UNAVAILABLE|OUTSIDE_HOURS|INVALID_APPOINTMENT|AGENDA_|AGENT_SCOPE|CONVERSATION_SCOPE|REQUEST_KEY_CONFLICT' then raise; end if;
   saved:=null;
 end;
 update public.customer_agenda_charges set status='paid',provider_payment_id=coalesce(p_payment,provider_payment_id),paid_at=coalesce(p_paid_at,now()),problem=null,pix_code=null,
   booking_id=(saved->>'id')::uuid,money=case when saved is null then 'credit' else 'held' end,
   tell=case when saved is null then 'late' end,tell_after=case when saved is null then now() end,verify_due=null,updated_at=now()
 where id=p_charge returning * into charge;
 return to_jsonb(charge)||'{"settled":true}';
end $$;

-- Gives the time back. The provider keeps being checked while someone could still pay the old code.
create or replace function public.close_agenda_charge(p_charge uuid,p_status text,p_verify boolean,p_tell boolean default false) returns boolean
language plpgsql security definer set search_path=public as $$
declare org uuid;
begin
 if p_status not in ('expired','cancelled') then raise exception 'INVALID_ACTION'; end if;
 update public.customer_agenda_charges set status=p_status,verify_due=case when p_verify then now()+interval '2 minutes' end,verify_tries=0,pix_code=null,
   tell=case when p_tell then 'expired' end,tell_after=case when p_tell then now() end,updated_at=now()
 where id=p_charge and status='waiting' returning organization_id into org;
 if org is null then return false; end if;
 update public.customer_agenda_waitlist set check_due=now() where organization_id=org and status='waiting';
 return true;
end $$;

-- A credit from a late payment pays for another time of the same service.
create or replace function public.use_agenda_credit(p_org uuid,p_charge uuid,p_resource uuid,p_joined uuid[],p_start timestamptz) returns jsonb
language plpgsql security definer set search_path=public as $$
declare charge public.customer_agenda_charges; saved jsonb;
begin
 select * into charge from public.customer_agenda_charges where id=p_charge and organization_id=p_org;
 if charge.id is null then raise exception 'CREDIT_UNAVAILABLE'; end if;
 perform 1 from public.leads where id=charge.lead_id for update;
 perform 1 from public.customer_agenda_settings where organization_id=p_org for update;
 select * into charge from public.customer_agenda_charges where id=p_charge for update;
 if charge.money<>'credit' then raise exception 'CREDIT_UNAVAILABLE'; end if;
 if not exists(select 1 from public.customer_agenda_resources a join public.customer_agenda_resources b on b.id=charge.resource_id
   where a.id=p_resource and a.organization_id=p_org and a.service_key=b.service_key) then raise exception 'CREDIT_UNAVAILABLE'; end if;
 saved:=public.reserve_customer_appointment_item(p_org,p_resource,charge.lead_id,p_start,charge.party_size,'credit:'||charge.id||':'||extract(epoch from p_start)::bigint,
   charge.catalog_item_id,charge.conversation_id,charge.agent_id,null,null,p_joined);
 update public.customer_agenda_charges set booking_id=(saved->>'id')::uuid,resource_id=p_resource,joined_resources=coalesce(p_joined,'{}'),starts_at=(saved->>'starts_at')::timestamptz,
   ends_at=(saved->>'ends_at')::timestamptz,money='held',tell=null,updated_at=now() where id=p_charge;
 return saved;
end $$;

-- Where the money goes when the booking ends. One place for every path: agent, buttons, panel and fixed rules.
create or replace function public.agenda_charge_outcome() returns trigger language plpgsql security definer set search_path=public as $$
declare booking public.customer_agenda_bookings; customer boolean; in_time boolean;
begin
 if new.event_type not in ('cancel','complete','no_show') then return null; end if;
 select * into booking from customer_agenda_bookings where id=new.booking_id;
 -- A button carries only the phone; the message it came in says whether that phone was the customer's.
 customer:=new.actor like 'lead:%' or exists(select 1 from customer_agenda_notices n where n.booking_id=new.booking_id and n.audience='lead' and n.recipient_phone=new.actor);
 update customer_agenda_charges c set
   money=case when new.event_type='complete' then 'used' when new.event_type='no_show' then 'kept'
     when not customer or now()<=booking.starts_at-make_interval(hours=>c.refund_hours) then 'refund_due' else 'kept' end,
   refund_reason=case when new.event_type<>'cancel' then null when not customer then 'company'
     when now()<=booking.starts_at-make_interval(hours=>c.refund_hours) then 'in_time' end,
   updated_at=now()
 where c.booking_id=new.booking_id and c.money='held';
 return null;
end $$;
create trigger agenda_charge_outcome after insert on public.customer_agenda_events for each row execute function public.agenda_charge_outcome();

revoke all on function public.agenda_held_slots(uuid,uuid[],timestamptz,timestamptz,uuid),public.agenda_charge_inherit(),public.agenda_charge_outcome(),
 public.hold_agenda_charge(uuid,uuid,uuid[],uuid,timestamptz,integer,uuid,uuid,uuid,text,text,numeric,integer),public.settle_agenda_charge(uuid,text,timestamptz),
 public.close_agenda_charge(uuid,text,boolean,boolean),public.use_agenda_credit(uuid,uuid,uuid,uuid[],timestamptz) from public,anon,authenticated;
grant execute on function public.agenda_held_slots(uuid,uuid[],timestamptz,timestamptz,uuid),
 public.hold_agenda_charge(uuid,uuid,uuid[],uuid,timestamptz,integer,uuid,uuid,uuid,text,text,numeric,integer),public.settle_agenda_charge(uuid,text,timestamptz),
 public.close_agenda_charge(uuid,text,boolean,boolean),public.use_agenda_credit(uuid,uuid,uuid,uuid[],timestamptz) to service_role;
commit;
notify pgrst, 'reload schema';
