-- Confirming presence changes the booking version, not the appointment. The buttons already
-- delivered to the customer and to the responsible must keep working after it.
create or replace function public.agenda_notice_transition() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.version<>old.version then
   if new.status='booked' and new.starts_at=old.starts_at and new.confirmed_at is not null then
     -- Confirmation changes the booking version, not the appointment. Preserve sent/uncertain notices too.
     update customer_agenda_notices set booking_version=new.version
     where booking_id=new.id and booking_version=old.version and kind in ('reminder','meet','invite','outcome');
     update customer_agenda_actions set booking_version=new.version
     where booking_id=new.id and booking_version=old.version and consumed_at is null;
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
revoke all on function public.agenda_notice_transition() from public,anon,authenticated;
