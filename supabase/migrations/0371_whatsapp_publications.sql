begin;
-- One publication may go to the Status, groups and channels of several numbers: each number is a delivery of its own,
-- so one that fails neither blocks nor repeats the others.
alter table public.social_deliveries drop constraint social_deliveries_post_id_target_key;
alter table public.social_deliveries add constraint social_deliveries_place unique(post_id,target,account_id);

create or replace function public.approve_social_post(p_org uuid,p_id uuid,p_revision integer,p_actor uuid,p_deliveries jsonb,p_when timestamptz)
returns void language plpgsql security definer set search_path=public as $$
declare p public.social_posts;
begin
  select * into p from public.social_posts where id=p_id and organization_id=p_org for update;
  if p.id is null or p.state<>'draft' or p.revision<>p_revision then raise exception 'Publication changed; reload'; end if;
  if jsonb_typeof(p_deliveries)<>'array' or jsonb_array_length(p_deliveries) not between 1 and 90 then raise exception 'Invalid deliveries'; end if;
  update public.social_posts set state='approved',approved_at=now(),approved_by=p_actor,scheduled_for=p_when,updated_at=now() where id=p_id;
  insert into public.social_deliveries(post_id,organization_id,target,account_id,connection_id,next_attempt_at)
  select p_id,p_org,e->>'target',e->>'accountId',nullif(e->>'connectionId','')::uuid,coalesce(p_when,now()) from jsonb_array_elements(p_deliveries) e;
end $$;

-- Same function as 0369. Groups reach other people each time, so a content already sent there may go again.
create or replace function public.assert_social_content_free(p_org uuid,p_origin jsonb,p_target text,p_except uuid)
returns void language plpgsql volatile security definer set search_path=public as $$
declare found jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('social_content:'||p_org::text,0));
 found:=social_content_state(p_org,p_origin,p_except);
 if exists(select 1 from social_refs(found->'targets') t where t->>'target'=p_target and t->>'state' = any(case when p_target in ('instagram_story','facebook_story','whatsapp_status','whatsapp_groups')
   then array['queued','scheduled','processing'] else array['published','queued','scheduled','processing','uncertain'] end)) then
  raise exception 'duplicate_content_target'; end if;
end $$;

-- Same function as before. A network may now have one delivery per number, so networks are counted, not deliveries.
CREATE OR REPLACE FUNCTION public.social_media_retention_due(p_id uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r social_media_retention; p record; last_publication timestamptz; delivered_at timestamptz; n integer;
begin
 select * into r from social_media_retention where media_id=p_id;
 if r.media_id is null or r.mode='keep' then return null; end if;

 for p in
  select * from social_posts
  where organization_id=r.organization_id
    and (
      position(r.media_id::text in draft::text)>0
      or exists (
        select 1 from social_deliveries d
        where d.post_id=social_posts.id
          and d.organization_id=r.organization_id
          and d.progress->>'adaptedMediaId'=r.media_id::text
      )
    )
 loop
  if p.state='cancelled' then continue; end if;
  if p.state<>'approved' or p.scheduled_for>now() or jsonb_typeof(p.draft->'targets') is distinct from 'array' then return null; end if;
  select count(distinct target),max(updated_at) into n,delivered_at from social_deliveries where post_id=p.id and organization_id=r.organization_id and status='published';
  if n=0 or n<>jsonb_array_length(p.draft->'targets') or exists(select 1 from social_deliveries where post_id=p.id and status<>'published') then return null; end if;
  last_publication:=greatest(last_publication,delivered_at);
 end loop;

 for p in select * from content_pipeline_items where organization_id=r.organization_id and id<>r.media_id
 and (position(r.object_key in coalesce(metadata::text,'')||coalesce(body,''))>0 or position(r.media_id::text in coalesce(metadata::text,''))>0) loop
  if p.metadata->>'meta_organic' is distinct from 'true' or p.status<>'published' or p.published_at is null
   or jsonb_array_length(coalesce(p.metadata->'deliveries','[]'))=0
   or exists(select 1 from jsonb_array_elements(p.metadata->'deliveries') d where d->>'phase' is distinct from 'published') then return null; end if;
  last_publication:=greatest(last_publication,p.published_at);
 end loop;

 if exists(select 1 from meta_creative_jobs j where j.organization_id=r.organization_id
  and (position(r.media_id::text in j.brief::text)>0 or position(r.object_key in j.brief::text)>0)
  and (j.mode<>'analysis' or j.status not in ('completed','failed'))) then return null; end if;

 -- Sent by phone and never used by any post: it does not stay behind. A draft that uses it returned above.
 if last_publication is null then
  if exists(select 1 from social_phone_uploads s join social_uploads u on u.id=s.upload_id
   where s.upload_id=r.media_id and s.organization_id=r.organization_id and u.created_at>=s.created_at) then return r.selected_at+interval '24 hours'; end if;
  return null;
 end if;
 return greatest(last_publication,r.selected_at)+interval '24 hours';
end $function$;

-- What each post to a group or channel got. A number WhatsApp did not tell is null, never zero.
create table public.whatsapp_post_stats (
 whatsapp_instance_id uuid not null references public.whatsapp_instances(id) on delete cascade,
 key text not null check(length(key)<=100), target_jid text not null check(length(target_jid)<=120),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 kind text not null check(kind in ('group','channel')), origin text not null check(origin in ('publication','routine')),
 post_id uuid, routine_id uuid, title text not null default '' check(length(title)<=200), place text not null default '' check(length(place)<=200),
 published_at timestamptz not null, message_ids text[] not null default '{}', audience integer,
 -- What people could tap or choose, and the answers of each option.
 extra text check(extra in ('buttons','list','poll')), options jsonb not null default '[]' check(jsonb_typeof(options)='array'),
 reads integer, views integer, reactions integer, replies integer, clicks integer, clickers integer, answers integer,
 choices jsonb not null default '{}' check(jsonb_typeof(choices)='object'),
 curve jsonb not null default '[]' check(jsonb_typeof(curve)='array'), changed_at timestamptz, asked_at timestamptz,
 primary key(whatsapp_instance_id,key,target_jid)
);
create index whatsapp_post_stats_when on public.whatsapp_post_stats(organization_id,published_at desc);
-- A routine may repeat one post exactly as it was made.
alter table public.whatsapp_traffic_campaigns add column source_post jsonb check(source_post is null or (jsonb_typeof(source_post)='object' and pg_column_size(source_post)<20000));
-- The Stories and the Status of a routine count for it too.
alter table public.social_stories add column routine_id uuid;
create index whatsapp_post_stats_post on public.whatsapp_post_stats(organization_id,post_id) where post_id is not null;

-- Who read, reacted, answered or chose. Readers stay only as an unreadable code; whoever took part keeps the name and phone the group already shows.
create table public.whatsapp_post_people (
 whatsapp_instance_id uuid not null references public.whatsapp_instances(id) on delete cascade,
 message_id text not null check(length(message_id) between 8 and 80), kind text not null check(kind in ('read','reaction','reply','choice')),
 person text not null check(person ~ '^[a-f0-9]{64}$'), choice text not null default '' check(length(choice)<=200),
 name text check(length(name)<=120), phone text check(phone ~ '^[0-9]{8,20}$'), at timestamptz not null default now(),
 primary key(whatsapp_instance_id,message_id,kind,person,choice)
);
-- Each tap on a link sent by WhatsApp. The visitor is an unreadable code; the lead only when the site already knew the person.
create table public.whatsapp_link_clicks (
 id bigint generated always as identity primary key,
 link_id uuid not null references public.whatsapp_outbound_links(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 visitor text check(visitor ~ '^[a-f0-9]{64}$'), lead_id uuid references public.leads(id) on delete set null,
 device text check(length(device)<=20), at timestamptz not null default now()
);
create index whatsapp_link_clicks_link on public.whatsapp_link_clicks(link_id);
create index whatsapp_outbound_places on public.whatsapp_outbound_deliveries(created_at) where target like '%@g.us' or target like '%@newsletter';
create index whatsapp_outbound_provider_message on public.whatsapp_outbound_deliveries(whatsapp_instance_id,provider_message_id) where provider_message_id is not null;
create index whatsapp_outbound_links_delivery on public.whatsapp_outbound_links(delivery_id);

alter table public.whatsapp_post_stats enable row level security;
alter table public.whatsapp_post_people enable row level security;
alter table public.whatsapp_link_clicks enable row level security;
revoke all on public.whatsapp_post_stats,public.whatsapp_post_people,public.whatsapp_link_clicks from public,anon,authenticated;
grant all on public.whatsapp_post_stats,public.whatsapp_post_people,public.whatsapp_link_clicks to service_role;

create function public.record_whatsapp_link_visit(p_link uuid,p_visitor text,p_cookie text,p_device text) returns text
language plpgsql security definer set search_path=public as $$
declare v_url text; v_link whatsapp_outbound_links;
begin
 v_url:=record_whatsapp_outbound_click(p_link);
 if v_url is null then return null; end if;
 select * into v_link from whatsapp_outbound_links where id=p_link;
 insert into whatsapp_link_clicks(link_id,organization_id,visitor,lead_id,device) values(p_link,v_link.organization_id,p_visitor,
  coalesce(v_link.lead_id,(select s.lead_id from site_visitors s where s.organization_id=v_link.organization_id and s.visitor_cookie_id=p_cookie and s.lead_id is not null order by s.last_seen_at desc limit 1)),left(p_device,20));
 return v_url;
end $$;

-- Only messages the panel posted in a group or channel count; every other receipt of a group is ignored here.
create function public.record_whatsapp_post_people(p_instance uuid,p_ids text[],p_kind text,p_people jsonb) returns integer
language plpgsql security definer set search_path=public as $$
declare v_ids text[]; v_count integer;
begin
 select array_agg(distinct o.provider_message_id) into v_ids from whatsapp_outbound_deliveries o
  where o.whatsapp_instance_id=p_instance and o.provider_message_id=any(p_ids) and (o.target like '%@g.us' or o.target like '%@newsletter')
   and o.payload->>'track_id' ~ '^(social|campaign|carousel|poll)_[0-9a-f-]{36}';
 if v_ids is null then return 0; end if;
 -- A new vote replaces the one before; an empty one takes it back.
 if p_kind='choice' then delete from whatsapp_post_people w using jsonb_array_elements(p_people) e
  where w.whatsapp_instance_id=p_instance and w.message_id=any(v_ids) and w.kind='choice' and w.person=e->>'person' and coalesce((e->>'replace')::boolean,false); end if;
 insert into whatsapp_post_people(whatsapp_instance_id,message_id,kind,person,choice,name,phone)
 select p_instance,m,p_kind,e->>'person',left(coalesce(e->>'choice',''),200),left(nullif(e->>'name',''),120),nullif(e->>'phone','')
 from unnest(v_ids) m cross join jsonb_array_elements(p_people) e where p_kind<>'choice' or coalesce(e->>'choice','')<>''
 on conflict do nothing;
 get diagnostics v_count=row_count;
 return v_count;
end $$;

-- Gathers what was posted in groups and channels and brings every count up to date.
create function public.refresh_whatsapp_posts(p_days integer default 45) returns integer language plpgsql security definer set search_path=public as $$
declare v_count integer;
begin
 with sent as (
  select o.whatsapp_instance_id,o.organization_id,o.target,o.created_at,o.provider_message_id,o.text_content,o.payload,
   substring(o.payload->>'track_id' from '^((?:social_[0-9a-f-]{36}_[0-9a-f-]{36})|(?:(?:campaign|carousel|poll)_[0-9a-f-]{36}))') k
  from whatsapp_outbound_deliveries o
  where (o.target like '%@g.us' or o.target like '%@newsletter') and o.status='sent' and o.whatsapp_instance_id is not null and o.created_at>now()-make_interval(days=>p_days)
 ), grouped as (
  select whatsapp_instance_id,k,target,organization_id,min(created_at) at,array_remove(array_agg(distinct provider_message_id),null) ids,
   (array_agg(text_content order by created_at) filter (where coalesce(text_content,'')<>''))[1] body,
   (array_agg(case payload->>'type' when 'button' then 'buttons' when 'list' then 'list' when 'poll' then 'poll' end order by created_at) filter (where payload->>'type' in ('button','list','poll')))[1] extra,
   (array_agg(payload->'choices' order by created_at) filter (where payload->>'type' in ('list','poll') or (payload->>'type'='button' and payload->>'choices' !~ '\|(https?:|url:|copy:|call:)')))[1] options
  from sent where k is not null group by 1,2,3,4
 )
 insert into whatsapp_post_stats(whatsapp_instance_id,key,target_jid,organization_id,kind,origin,post_id,routine_id,title,place,published_at,message_ids,audience,extra,options)
 select g.whatsapp_instance_id,g.k,g.target,g.organization_id,case when g.target like '%@newsletter' then 'channel' else 'group' end,case when g.k like 'social_%' then 'publication' else 'routine' end,
  p.id,(select substring(v from 18)::uuid from unnest(c.tags) v where v ~ '^traffic_campaign:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' limit 1),left(coalesce(nullif(p.draft->>'title',''),nullif(c.title,''),g.body,''),200),left(coalesce(t.display_name,''),200),g.at,g.ids,t.participant_count,g.extra,
  case when jsonb_typeof(g.options)='array' then (select coalesce(jsonb_agg(split_part(v,'|',1)),'[]') from jsonb_array_elements_text(g.options) v where v !~ '^\[') else '[]' end
 from grouped g
 left join social_posts p on p.id=case when g.k like 'social_%' then substring(g.k from 8 for 36)::uuid end and p.organization_id=g.organization_id
 left join content_pipeline_items c on c.id=case when g.k not like 'social_%' then substring(g.k from '[0-9a-f-]{36}$')::uuid end and c.organization_id=g.organization_id
 left join whatsapp_channel_targets t on t.whatsapp_instance_id=g.whatsapp_instance_id and t.provider_jid=g.target and t.target_type=case when g.target like '%@newsletter' then 'newsletter' else 'group' end
 on conflict(whatsapp_instance_id,key,target_jid) do update set message_ids=excluded.message_ids,extra=coalesce(excluded.extra,whatsapp_post_stats.extra),
  options=case when jsonb_array_length(excluded.options)>0 then excluded.options else whatsapp_post_stats.options end,
  place=case when whatsapp_post_stats.place='' then excluded.place else whatsapp_post_stats.place end,audience=coalesce(whatsapp_post_stats.audience,excluded.audience)
  where whatsapp_post_stats.message_ids is distinct from excluded.message_ids or (whatsapp_post_stats.place='' and excluded.place<>'');

 with counted as (
  select s.whatsapp_instance_id,s.key,s.target_jid,
   (select nullif(count(distinct w.person),0) from whatsapp_post_people w where w.whatsapp_instance_id=s.whatsapp_instance_id and w.message_id=any(s.message_ids) and w.kind='read') reads,
   (select nullif(count(distinct w.person),0) from whatsapp_post_people w where w.whatsapp_instance_id=s.whatsapp_instance_id and w.message_id=any(s.message_ids) and w.kind='reaction') reactions,
   (select nullif(count(*),0) from whatsapp_post_people w where w.whatsapp_instance_id=s.whatsapp_instance_id and w.message_id=any(s.message_ids) and w.kind='reply') replies,
   (select count(distinct w.person) from whatsapp_post_people w where w.whatsapp_instance_id=s.whatsapp_instance_id and w.message_id=any(s.message_ids) and w.kind='choice') answers,
   (select coalesce(jsonb_object_agg(x.choice,x.n),'{}') from (select w.choice,count(distinct w.person) n from whatsapp_post_people w where w.whatsapp_instance_id=s.whatsapp_instance_id and w.message_id=any(s.message_ids) and w.kind='choice' group by 1) x) choices,
   l.links,l.clicks,(select count(distinct coalesce(c.visitor,c.id::text)) from whatsapp_link_clicks c where c.link_id=any(l.ids)) clickers
  from whatsapp_post_stats s
  left join lateral (select count(*) links,coalesce(sum(k.click_count),0)::integer clicks,array_agg(k.id) ids from whatsapp_outbound_deliveries o join whatsapp_outbound_links k on k.delivery_id=o.id
   where o.whatsapp_instance_id=s.whatsapp_instance_id and o.target=s.target_jid and o.created_at between s.published_at-interval '1 second' and s.published_at+interval '2 days' and starts_with(o.payload->>'track_id',s.key)) l on true
  where s.published_at>now()-make_interval(days=>p_days)
 )
 update whatsapp_post_stats s set reads=coalesce(c.reads,s.reads),reactions=case when s.kind='channel' then s.reactions else coalesce(c.reactions,s.reactions) end,replies=coalesce(c.replies,s.replies),
  answers=case when jsonb_array_length(s.options)>0 then c.answers end,choices=c.choices,clicks=case when c.links>0 then c.clicks end,clickers=case when c.links>0 then least(c.clickers,c.clicks) end,changed_at=now(),
  curve=case when s.changed_at is null or date_trunc('hour',s.changed_at)<date_trunc('hour',now()) then (s.curve||jsonb_build_array(jsonb_build_array(extract(epoch from now())::bigint,coalesce(c.reads,s.reads,s.views),c.clicks))) else s.curve end
 from counted c where c.whatsapp_instance_id=s.whatsapp_instance_id and c.key=s.key and c.target_jid=s.target_jid
  and (s.changed_at is null or row(coalesce(c.reads,s.reads),coalesce(c.replies,s.replies),c.choices,case when c.links>0 then c.clicks end,case when c.links>0 then least(c.clickers,c.clicks) end,case when s.kind='channel' then s.reactions else coalesce(c.reactions,s.reactions) end)
   is distinct from row(s.reads,s.replies,s.choices,s.clicks,s.clickers,s.reactions));
 get diagnostics v_count=row_count;

 update social_stories s set routine_id=(select substring(v from 18)::uuid from unnest(c.tags) v where v ~ '^traffic_campaign:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' limit 1)
 from content_pipeline_items c
 where s.routine_id is null and s.published_at>now()-interval '3 days' and c.organization_id=s.organization_id and c.updated_at>now()-interval '4 days' and 'traffic_campaign'=any(c.tags)
  and (c.id=s.post_id or (c.content_type='whatsapp_status' and c.metadata#>>'{provider_response,Id}'=s.story_id));
 return v_count;
end $$;
revoke all on function public.record_whatsapp_link_visit(uuid,text,text,text),public.record_whatsapp_post_people(uuid,text[],text,jsonb),public.refresh_whatsapp_posts(integer) from public,anon,authenticated;
grant execute on function public.record_whatsapp_link_visit(uuid,text,text,text),public.record_whatsapp_post_people(uuid,text[],text,jsonb),public.refresh_whatsapp_posts(integer) to service_role;
-- What the routines already sent enters with the clicks that were counted; reading starts to be counted now.
select public.refresh_whatsapp_posts(400);
commit;
