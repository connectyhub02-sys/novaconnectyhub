-- Old shifts without bounds repeat weekly. Locking and shared occupancy stay in the reservation RPC.
alter table public.customer_agenda_settings
  drop constraint if exists customer_agenda_settings_store_booking_channel_check;
alter table public.customer_agenda_settings
  add constraint customer_agenda_settings_store_booking_channel_check
  check (store_booking_channel in ('direct','whatsapp','both'));

do $migration$
declare
  definition text;
  anchor text := 'and not (d.day=any(resource.blocked_dates))';
  bounds text := $body$
   and ((not (h ? 'startDate') and not (h ? 'endDate'))
     or d.day between (h->>'startDate')::date and (h->>'endDate')::date)$body$;
begin
  select pg_get_functiondef(oid) into strict definition
  from pg_proc where pronamespace='public'::regnamespace and proname='reserve_customer_appointment';
  if strpos(definition,bounds)=0 then
    if array_length(string_to_array(definition,anchor),1)<>2 then raise exception 'Unexpected agenda availability predicate'; end if;
    execute replace(definition,anchor,anchor||bounds);
  end if;
end $migration$;
