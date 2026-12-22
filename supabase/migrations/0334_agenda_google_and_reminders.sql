-- Connections belong to one organization and service. Secrets never go into resource or booking rows.
create table public.customer_agenda_google_states (
 state uuid primary key, organization_id uuid not null, resource_id uuid not null,
 user_id uuid not null, expires_at timestamptz not null,
 foreign key(organization_id,resource_id) references public.customer_agenda_resources(organization_id,id) on delete cascade
);
create table public.customer_agenda_google_connections (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, resource_id uuid not null unique,
 account text not null, refresh_encrypted text not null, meet boolean not null default false,
 invite_email boolean not null default false, connected_by uuid not null, connected_at timestamptz not null default now(),
 foreign key(organization_id,resource_id) references public.customer_agenda_resources(organization_id,id) on delete cascade
);
alter table public.customer_agenda_google_connections enable row level security;
alter table public.customer_agenda_google_states enable row level security;
revoke all on public.customer_agenda_google_connections,public.customer_agenda_google_states from public,anon,authenticated;
grant all on public.customer_agenda_google_connections,public.customer_agenda_google_states to service_role;

alter table public.customer_agenda_resources add column google_connected boolean not null default false,
 add constraint agenda_google_individual check(not google_connected or (kind='service' and capacity=1));
alter table public.customer_agenda_bookings
 add column google_binding uuid, add column google_meet boolean not null default false,
 add column google_invitee text, add column google_meet_url text,
 add column google_sync_status text, add column google_due_at timestamptz,
 add column google_attempts integer not null default 0, add column google_problem text,
 add column scheduled_at timestamptz;
create index agenda_google_due on public.customer_agenda_bookings(google_due_at) where google_due_at is not null;

create function public.agenda_google_binding_changed() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='DELETE' then
   update customer_agenda_resources set google_connected=false where id=old.resource_id and organization_id=old.organization_id;
   update customer_agenda_bookings set google_due_at=null,google_sync_status='disconnected',google_meet_url=null
    where organization_id=old.organization_id and google_binding=old.id and (status='booked' or google_due_at is not null);
 else
   update customer_agenda_resources set google_connected=true where id=new.resource_id and organization_id=new.organization_id;
 end if;
 return null;
end $$;
create trigger agenda_google_binding after insert or delete on public.customer_agenda_google_connections
 for each row execute function public.agenda_google_binding_changed();

create function public.agenda_google_plan() returns trigger language plpgsql security definer set search_path=public as $$
declare link customer_agenda_google_connections; email text;
begin
 if tg_op='INSERT' or new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at then
   new.scheduled_at:=now();
   if new.status='booked' and (tg_op='INSERT' or new.google_binding is null) then
     select * into link from customer_agenda_google_connections where organization_id=new.organization_id and resource_id=new.resource_id;
     if found then
       new.google_binding:=link.id; new.google_meet:=link.meet;
       if link.invite_email then
         select lower(trim(coalesce(metadata->>'email',metadata->>'customer_email',metadata->>'lead_email'))) into email
           from leads where organization_id=new.organization_id and id=new.lead_id
             and status<>'archived' and metadata->>'email_opt_out' is distinct from 'true'
             and metadata#>>'{opt_out,requested_at}' is null;
         if length(email)<=254 and email ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+[.][^[:space:]@<>]+$' and email<>lower(link.account)
           then new.google_invitee:=email; end if;
       end if;
     end if;
   end if;
 elsif new.status is not distinct from old.status then return new;
 end if;
 if new.google_binding is null or new.google_sync_status='disconnected' then return new; end if;
 if new.status in ('booked','cancelled') then
   new.google_due_at:=now(); new.google_attempts:=0; new.google_sync_status:='pending';
   new.google_problem:=null; new.google_meet_url:=null;
 else new.google_due_at:=null;
 end if;
 return new;
end $$;
create trigger agenda_google_plan before insert or update of starts_at,ends_at,status on public.customer_agenda_bookings
 for each row execute function public.agenda_google_plan();

create function public.agenda_notice_transition() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.version<>old.version then
   if new.status='booked' and new.starts_at=old.starts_at and new.confirmed_at is not null then
     -- Confirmation changes the booking version, not the appointment. Preserve sent/uncertain notices too.
     update customer_agenda_notices set booking_version=new.version
     where booking_id=new.id and booking_version=old.version and kind in ('reminder','meet','invite','outcome');
   end if;
   update customer_agenda_notices set status='skipped',reason='booking_changed',updated_at=now()
    where booking_id=new.id and booking_version<>new.version and status in ('pending','processing');
 end if;
 if new.google_meet_url is not null and old.google_meet_url is distinct from new.google_meet_url and new.status='booked' then
   insert into customer_agenda_events(organization_id,booking_id,version,event_type,actor)
    values(new.organization_id,new.id,new.version,'meet_ready','google_calendar');
 end if;
 return null;
end $$;
create trigger agenda_notice_transition after update of version,google_meet_url on public.customer_agenda_bookings
 for each row execute function public.agenda_notice_transition();
revoke all on function public.agenda_notice_transition(),public.agenda_google_plan(),public.agenda_google_binding_changed() from public,anon,authenticated;
