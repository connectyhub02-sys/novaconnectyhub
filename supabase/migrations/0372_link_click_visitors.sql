-- Every tap on a link sent by WhatsApp opens (or finds) the visitor's file, so the group or channel it came from,
-- a later return and the day it becomes a contact are all known.
begin;
alter table public.whatsapp_link_clicks add column site_visitor_id uuid references public.site_visitors(id) on delete set null;
create index whatsapp_link_clicks_visitor on public.whatsapp_link_clicks(site_visitor_id,at desc) where site_visitor_id is not null;
alter table public.whatsapp_post_stats add column returned integer, add column identified integer;

create function public.record_whatsapp_link_click(p_link uuid,p_visitor text,p_device text,p_file jsonb) returns text
language plpgsql security definer set search_path=public as $$
declare v_url text; v_link whatsapp_outbound_links; v_sent whatsapp_outbound_deliveries; v_known site_visitors; v_place text; v_site uuid; v_lead uuid;
begin
 v_url:=record_whatsapp_outbound_click(p_link);
 if v_url is null then return null; end if;
 select * into v_link from whatsapp_outbound_links where id=p_link;
 v_lead:=v_link.lead_id;
 if nullif(p_file->>'visitor_cookie_id','') is not null then
  -- The file never holds the person back: if it fails, the link opens all the same.
  begin
   select * into v_sent from whatsapp_outbound_deliveries where id=v_link.delivery_id;
   select * into v_known from site_visitors where organization_id=v_link.organization_id and visitor_cookie_id=p_file->>'visitor_cookie_id';
   if v_sent.target like '%@g.us' or v_sent.target like '%@newsletter' then
    select display_name into v_place from whatsapp_channel_targets where whatsapp_instance_id=v_sent.whatsapp_instance_id and provider_jid=v_sent.target limit 1;
    v_place:=concat_ws(' ',case when v_sent.target like '%@g.us' then 'Grupo' else 'Canal' end,v_place);
   end if;
   perform touch_site_visitor((p_file-'organization_id'-'lead_id')||jsonb_build_object('organization_id',v_link.organization_id,'event_type','whatsapp_link.clicked','page_view',false,
    -- Whoever already has a file of a contact keeps it: a forwarded link does not change who the person is.
    'lead_id',case when v_known.lead_id is null then v_link.lead_id end)
    ||case when v_known.id is null then jsonb_build_object('utm_source','whatsapp','utm_medium',left(coalesce(v_place,'conversa'),200),
     'utm_campaign',case when v_place is not null then left(nullif(v_sent.text_content,''),200) end) else '{}' end);
   select s.id,coalesce(s.lead_id,v_lead) into v_site,v_lead from site_visitors s where s.organization_id=v_link.organization_id and s.visitor_cookie_id=p_file->>'visitor_cookie_id';
  exception when others then v_site:=null;
  end;
 end if;
 insert into whatsapp_link_clicks(link_id,organization_id,visitor,lead_id,device,site_visitor_id) values(p_link,v_link.organization_id,p_visitor,v_lead,left(p_device,20),v_site);
 return v_url;
end $$;

-- Of who tapped, how many came back at another time (four hours or more later) and how many are contacts by now.
create function public.refresh_whatsapp_returns(p_days integer default 400) returns integer language plpgsql security definer set search_path=public as $$
declare v_count integer;
begin
 with taps as (
  select o.whatsapp_instance_id,o.target,substring(o.payload->>'track_id' from '^((?:social_[0-9a-f-]{36}_[0-9a-f-]{36})|(?:(?:campaign|carousel|poll)_[0-9a-f-]{36}))') k,
   c.site_visitor_id v,min(c.at) at,(array_agg(coalesce(s.lead_id,c.lead_id)) filter (where coalesce(s.lead_id,c.lead_id) is not null))[1] lead_id,max(s.last_seen_at) seen
  from whatsapp_link_clicks c join whatsapp_outbound_links l on l.id=c.link_id join whatsapp_outbound_deliveries o on o.id=l.delivery_id join site_visitors s on s.id=c.site_visitor_id
  where c.at>now()-make_interval(days=>p_days) and (o.target like '%@g.us' or o.target like '%@newsletter') group by 1,2,3,4
 ), counted as (
  select whatsapp_instance_id,target,k,count(*) filter (where seen>=at+interval '4 hours')::integer returned,count(distinct lead_id)::integer identified from taps where k is not null group by 1,2,3
 )
 update whatsapp_post_stats s set returned=c.returned,identified=c.identified from counted c
 where s.whatsapp_instance_id=c.whatsapp_instance_id and s.target_jid=c.target and s.key=c.k and row(s.returned,s.identified) is distinct from row(c.returned,c.identified);
 get diagnostics v_count=row_count;
 return v_count;
end $$;
revoke all on function public.record_whatsapp_link_click(uuid,text,text,jsonb),public.refresh_whatsapp_returns(integer) from public,anon,authenticated;
grant execute on function public.record_whatsapp_link_click(uuid,text,text,jsonb),public.refresh_whatsapp_returns(integer) to service_role;

-- The taps already counted find their file. A browser known only in another company of the panel gets its own here.
insert into public.site_visitors(organization_id,visitor_cookie_id,first_seen_at,last_seen_at,device_type,browser,os,ip_address,city,region,country,network_org,events_count,utm_source,utm_medium,utm_campaign)
select distinct on (c.organization_id,s.visitor_cookie_id) c.organization_id,s.visitor_cookie_id,c.at,c.at,s.device_type,s.browser,s.os,s.ip_address,s.city,s.region,s.country,s.network_org,1,'whatsapp',
 case when o.target like '%@g.us' then concat_ws(' ','Grupo',t.display_name) when o.target like '%@newsletter' then concat_ws(' ','Canal',t.display_name) else 'conversa' end,case when o.target like '%@g.us' or o.target like '%@newsletter' then left(o.text_content,200) end
from public.whatsapp_link_clicks c join public.site_visitors s on encode(sha256(convert_to('link:'||s.visitor_cookie_id,'UTF8')),'hex')=c.visitor and not s.is_bot and s.os is not null
 join public.whatsapp_outbound_links l on l.id=c.link_id left join public.whatsapp_outbound_deliveries o on o.id=l.delivery_id
 left join public.whatsapp_channel_targets t on t.whatsapp_instance_id=o.whatsapp_instance_id and t.provider_jid=o.target
order by c.organization_id,s.visitor_cookie_id,c.at,s.last_seen_at desc
on conflict (organization_id,visitor_cookie_id) do nothing;
update public.whatsapp_link_clicks c set site_visitor_id=s.id,lead_id=coalesce(c.lead_id,s.lead_id) from public.site_visitors s
where s.organization_id=c.organization_id and encode(sha256(convert_to('link:'||s.visitor_cookie_id,'UTF8')),'hex')=c.visitor and c.site_visitor_id is null;
select public.refresh_whatsapp_returns(400);
commit;
