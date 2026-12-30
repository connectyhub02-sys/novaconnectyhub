-- National holidays close by themselves, and the customer is asked beforehand whether they are coming.
begin;
alter table public.customer_agenda_resources
 add column if not exists closed_on_holidays boolean not null default false,
 add column if not exists open_holidays date[] not null default '{}';
alter table public.customer_agenda_settings
 add column if not exists presence_hours smallint not null default 24 check (presence_hours in (0,3,24,48));
-- Tables usually open on holidays; a service by appointment usually does not. Each one can change it.
update public.customer_agenda_resources set closed_on_holidays=true where kind='service';

create or replace function public.is_national_holiday(p_day date) returns boolean language plpgsql immutable set search_path=public as $$
declare y integer:=extract(year from p_day)::integer; a integer; b integer; c integer; h integer; l integer; m integer; n integer;
begin
 if to_char(p_day,'MM-DD') in ('01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25') then return true; end if;
 -- Good Friday, two days before Easter (Gregorian computus).
 a:=y%19; b:=y/100; c:=y%100;
 h:=(19*a+b-b/4-(b-(b+8)/25+1)/3+15)%30;
 l:=(32+2*(b%4)+2*(c/4)-h-c%4)%7;
 m:=(a+11*h+22*l)/451; n:=h+l-7*m+114;
 return p_day=make_date(y,n/31,n%31+1)-2;
end $$;

-- Days off around one day: the ones written by the company plus the holidays it did not open.
create or replace function public.agenda_closed_dates(p_blocked date[],p_holidays boolean,p_open date[],p_day date) returns date[]
language sql immutable set search_path=public as $$
 select coalesce(p_blocked,'{}') || case when p_holidays then array(
   select d::date from generate_series(p_day-1,p_day+1,interval '1 day') d
   where public.is_national_holiday(d::date) and not (d::date=any(coalesce(p_open,'{}')))) else '{}' end
$$;

do $patch$
declare src text; needle text; swap text;
begin
 src:=pg_get_functiondef('public.reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[])'::regprocedure);
 needle:='where organization_id=p_org and id=any(p_resource||joined) loop';
 if position('agenda_closed_dates' in src)=0 then
   if position(needle in src)=0 then raise exception 'unexpected reservation body'; end if;
   execute replace(src,needle,needle||E'\n   member.blocked_dates:=public.agenda_closed_dates(member.blocked_dates,member.closed_on_holidays,member.open_holidays,local_start::date);');
 end if;

 src:=pg_get_functiondef('public.create_agenda_resources(uuid,jsonb,text,boolean)'::regprocedure);
 if position('closed_on_holidays' in src)=0 then
   needle:='min_notice_minutes,pooled)'; swap:='coalesce(n.pooled,false)';
   if position(needle in src)=0 or position(swap in src)=0 then raise exception 'unexpected creation body'; end if;
   src:=replace(src,needle,'min_notice_minutes,pooled,closed_on_holidays,open_holidays)');
   execute replace(src,swap,swap||',coalesce(n.closed_on_holidays,n.kind=''service''),coalesce(n.open_holidays,''{}'')');
 end if;

 src:=pg_get_functiondef('public.create_initial_agenda_resource(uuid,jsonb,text)'::regprocedure);
 if position('closed_on_holidays' in src)=0 then
   needle:='location_url,shared_space)'; swap:='r.location_url,r.shared_space)';
   if position(needle in src)=0 or position(swap in src)=0 then raise exception 'unexpected initial body'; end if;
   src:=replace(src,swap,'r.location_url,r.shared_space,coalesce(r.closed_on_holidays,r.kind=''service''),coalesce(r.open_holidays,''{}''))');
   execute replace(src,',location_url,shared_space)',',location_url,shared_space,closed_on_holidays,open_holidays)');
 end if;
end $patch$;

revoke all on function public.is_national_holiday(date) from public,anon,authenticated;
revoke all on function public.agenda_closed_dates(date[],boolean,date[],date) from public,anon,authenticated;
grant execute on function public.is_national_holiday(date) to service_role;
grant execute on function public.agenda_closed_dates(date[],boolean,date[],date) to service_role;
commit;
notify pgrst, 'reload schema';
