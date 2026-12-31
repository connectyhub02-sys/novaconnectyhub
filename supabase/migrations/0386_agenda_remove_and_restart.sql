-- Removing a service, table or person, and starting the agenda over.
-- A removed calendar stops existing for everyone but keeps its row: past bookings and payments still point to it, and it can be recovered.
begin;
alter table public.customer_agenda_resources add column if not exists removed_at timestamptz;
alter table public.customer_agenda_resources add constraint agenda_removed_rests check (removed_at is null or not enabled);
-- What happened before a fresh start leaves the calendar.
alter table public.customer_agenda_settings add column if not exists restarted_at timestamptz;

-- Refuses while someone is counting on one of these calendars. A reservation takes the same lock first, so neither can slip past the other.
create function public.remove_agenda_resources(p_org uuid,p_ids uuid[]) returns integer
language plpgsql security definer set search_path=public as $$
declare gone uuid[]; total integer; pending integer;
begin
 select array_agg(r.id) into gone from (select id from customer_agenda_resources where organization_id=p_org and id=any(p_ids) and removed_at is null order by id for update) r;
 if gone is null or cardinality(gone)<>(select count(distinct x) from unnest(p_ids) x) then raise exception 'STALE_AGENDA_SETUP';end if;
 perform 1 from customer_agenda_settings where organization_id=p_org for update;
 select (select count(*) from customer_agenda_bookings where organization_id=p_org and status='booked' and ends_at>now() and (resource_id=any(gone) or joined_resources && gone))
  +(select count(*) from customer_agenda_series where organization_id=p_org and status='active' and (resource_id=any(gone) or joined_resources && gone))
  +(select count(*) from customer_agenda_charges where organization_id=p_org and status='waiting' and (resource_id=any(gone) or joined_resources && gone))
  +(select count(*) from customer_agenda_waitlist where organization_id=p_org and status='offered' and offer_expires_at>now() and (offered_resource=any(gone) or offered_joined && gone)) into pending;
 if pending>0 then raise exception 'AGENDA_IN_USE:%',pending;end if;

 -- Catalog items move to a colleague of the same service, or back to the company default.
 update intelligence_memory m set metadata=jsonb_set(m.metadata,'{fulfillment}',(m.metadata->'fulfillment')-'agendaResourceId'-'agenda_resource_id'
   ||coalesce((select jsonb_build_object('agenda_resource_id',s.id) from customer_agenda_resources g join customer_agenda_resources s on s.organization_id=g.organization_id and s.service_key=g.service_key and s.enabled and s.kind='service'
     where g.id::text=coalesce(nullif(m.metadata->'fulfillment'->>'agenda_resource_id',''),m.metadata->'fulfillment'->>'agendaResourceId') and s.id<>all(gone) order by s.created_at,s.id limit 1),'{}'::jsonb))
  where m.organization_id=p_org and m.scope='organization' and m.memory_type='sales_catalog_item'
   and coalesce(nullif(m.metadata->'fulfillment'->>'agenda_resource_id',''),m.metadata->'fulfillment'->>'agendaResourceId')=any(gone::text[]);
 update sales_catalog_import_items i set fulfillment=i.fulfillment-'agendaResourceId'-'agenda_resource_id'
  where i.organization_id=p_org and coalesce(nullif(i.fulfillment->>'agenda_resource_id',''),i.fulfillment->>'agendaResourceId')=any(gone::text[]);
 update customer_agenda_settings t set updated_at=now(),default_resource_id=(select s.id from customer_agenda_resources g join customer_agenda_resources s on s.organization_id=g.organization_id and s.service_key=g.service_key and s.enabled
   where g.id=t.default_resource_id and s.id<>all(gone) order by s.created_at,s.id limit 1)
  where t.organization_id=p_org and t.default_resource_id=any(gone);

 delete from customer_agenda_offers where organization_id=p_org and resource_id=any(gone);
 delete from customer_agenda_blocks where organization_id=p_org and resource_id=any(gone);
 delete from customer_agenda_google_connections where organization_id=p_org and resource_id=any(gone);
 -- Whoever waited only for what left is no longer waiting. An array cannot be left empty.
 update customer_agenda_waitlist set status='left',updated_at=now() where organization_id=p_org and status in ('waiting','offered') and resource_ids <@ gone;
 update customer_agenda_waitlist set resource_ids=array(select x from unnest(resource_ids) x where x<>all(gone)),updated_at=now()
  where organization_id=p_org and status in ('waiting','offered') and resource_ids && gone;

 update customer_agenda_resources set enabled=false,removed_at=now() where id=any(gone);
 get diagnostics total=row_count;
 update customer_agenda_settings set store_table_button=false where organization_id=p_org and store_table_button
  and not exists(select 1 from customer_agenda_resources where organization_id=p_org and kind='table' and enabled);
 return total;
end $$;

-- Everything goes at once or nothing does. Time zone and the release of paid reservations are not part of the setup and stay.
create function public.restart_agenda(p_org uuid) returns integer
language plpgsql security definer set search_path=public as $$
declare ids uuid[]; total integer:=0;
begin
 select array_agg(id) into ids from customer_agenda_resources where organization_id=p_org and removed_at is null;
 -- Links with the catalog can only change while the agenda is on; nobody else sees it before the end.
 if ids is not null then
   perform 1 from customer_agenda_resources where id=any(ids) order by id for update;
   update customer_agenda_settings set enabled=true where organization_id=p_org and not enabled;
   total:=remove_agenda_resources(p_org,ids);
 end if;
 update customer_agenda_settings set enabled=false,default_resource_id=null,booking_agent_id=null,whatsapp_enabled=default,store_booking_channel=default,store_table_button=default,
  join_tables=default,presence_hours=default,waitlist_minutes=default,series_by_agent=default,charge_hold_minutes=default,restarted_at=now(),updated_at=now() where organization_id=p_org;
 return total;
end $$;
revoke all on function public.remove_agenda_resources(uuid,uuid[]) from public,anon,authenticated;
revoke all on function public.restart_agenda(uuid) from public,anon,authenticated;
grant execute on function public.remove_agenda_resources(uuid,uuid[]) to service_role;
grant execute on function public.restart_agenda(uuid) to service_role;

-- The functions in place, with whatever later versions added to them, become blind to what was removed. Any surprise stops the migration.
do $patch$
declare step record; src text; fixed text;
begin
 for step in select * from (values
  -- The first setup is filled in before the agenda is switched on.
  ('public.create_agenda_resources(uuid,jsonb,text,boolean)','where organization_id=p_org and enabled for update','where organization_id=p_org for update',1),
  ('public.create_agenda_resources(uuid,jsonb,text,boolean)','from public.customer_agenda_resources where organization_id=p_org)','from public.customer_agenda_resources where organization_id=p_org and removed_at is null)',2),
  ('public.create_agenda_resources(uuid,jsonb,text,boolean)','on r.organization_id=p_org and r.kind=n.kind','on r.organization_id=p_org and r.removed_at is null and r.kind=n.kind',1),
  ('public.create_initial_agenda_resource(uuid,jsonb,text)','from public.customer_agenda_resources where organization_id=p_org)','from public.customer_agenda_resources where organization_id=p_org and removed_at is null)',1),
  ('public.block_whole_agenda(uuid,timestamptz,timestamptz,text,text)','where organization_id=p_org order by id loop','where organization_id=p_org and removed_at is null order by id loop',1),
  ('public.agenda_charge_inherit()','where organization_id=new.organization_id and kind=new.kind','where organization_id=new.organization_id and removed_at is null and kind=new.kind',1)
 ) x(fn,old_text,new_text,times) loop
  src:=pg_get_functiondef(step.fn::regprocedure);
  fixed:=replace(src,step.old_text,step.new_text);
  if (length(src)-length(replace(src,step.old_text,'')))/length(step.old_text)<>step.times then raise exception 'AGENDA_PATCH: %',step.fn;end if;
  execute fixed;
 end loop;
end $patch$;
commit;
notify pgrst, 'reload schema';
