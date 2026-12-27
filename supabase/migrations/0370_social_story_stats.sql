begin;
-- Stories and Status disappear in 24 hours and the networks forget their numbers: what was read stays here for good.
create table public.social_stories (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 target text not null check(target in ('instagram_story','facebook_story','whatsapp_status')),
 account_id text not null check(length(account_id) between 1 and 200), story_id text not null check(length(story_id) between 1 and 200),
 -- Disconnecting a Meta profile takes its numbers away with it, like the daily ones.
 integration_id uuid references public.organization_integrations(id) on delete cascade,
 post_id uuid, title text not null default '' check(length(title)<=200), media_type text check(length(media_type)<=40),
 part integer not null default 1 check(part between 1 and 50), parts integer not null default 1 check(parts between 1 and 50),
 published_at timestamptz not null, expires_at timestamptz not null,
 -- waiting: not read yet; few: the network hides the numbers of fewer than 5 people; ready: read.
 state text not null default 'waiting' check(state in ('waiting','few','ready')),
 metrics jsonb not null default '{}' check(jsonb_typeof(metrics)='object'),
 curve jsonb not null default '[]' check(jsonb_typeof(curve)='array'),
 read_at timestamptz, created_at timestamptz not null default now(),
 primary key(organization_id,target,account_id,story_id),
 check((target='whatsapp_status')=(integration_id is null))
);
create index social_stories_when on public.social_stories(organization_id,published_at desc);
create index social_stories_integration on public.social_stories(integration_id) where integration_id is not null;

-- When each Meta profile is read again.
create table public.social_story_state (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 target text not null check(target in ('instagram_story','facebook_story')),
 next_at timestamptz not null default now(), completed_at timestamptz, failures integer not null default 0, error text check(length(error)<=300),
 lease_id uuid, lease_until timestamptz,
 primary key(organization_id,target)
);
create index social_story_state_due on public.social_story_state(next_at);

-- Who saw each Status, only as an unreadable code, so that the same person is counted once.
create table public.whatsapp_status_viewers (
 whatsapp_instance_id uuid not null references public.whatsapp_instances(id) on delete cascade,
 message_id text not null check(length(message_id) between 8 and 80), viewer text not null check(viewer ~ '^[a-f0-9]{64}$'),
 seen_at timestamptz not null default now(),
 primary key(whatsapp_instance_id,message_id,viewer)
);

alter table public.social_stories enable row level security;
alter table public.social_story_state enable row level security;
alter table public.whatsapp_status_viewers enable row level security;
revoke all on public.social_stories,public.social_story_state,public.whatsapp_status_viewers from public,anon,authenticated;
grant all on public.social_stories,public.social_story_state,public.whatsapp_status_viewers to service_role;

create function public.claim_social_stories(p_limit integer,p_lease uuid) returns setof public.social_story_state
language sql security definer set search_path=public as $$
 update social_story_state s set lease_id=p_lease,lease_until=now()+interval '4 minutes'
 from (select organization_id,target from social_story_state where next_at<=now() and (lease_until is null or lease_until<now()) order by next_at limit least(greatest(p_limit,1),20) for update skip locked) due
 where s.organization_id=due.organization_id and s.target=due.target returning s.*;
$$;

-- The Status sent by the panel become stories, and every one on the air gets the number of people who saw it.
create function public.refresh_status_stories() returns integer language plpgsql security definer set search_path=public as $$
declare v_count integer;
begin
 insert into social_stories(organization_id,target,account_id,story_id,post_id,title,media_type,part,parts,published_at,expires_at)
 select o.organization_id,'whatsapp_status',o.whatsapp_instance_id::text,o.provider_message_id,d.post_id,left(coalesce(o.text_content,''),200),left(o.message_type,40),
  coalesce(least(d.part,50),1),coalesce(least(d.parts,50),1),o.created_at,o.created_at+interval '24 hours'
 from whatsapp_outbound_deliveries o
 left join lateral (select s.post_id,(i.n)::integer part,coalesce(jsonb_array_length(s.progress->'parts'->'cuts')-1,jsonb_array_length(s.progress->'whatsapp'->'providerIds'),1) parts
  from social_deliveries s cross join lateral jsonb_array_elements_text(coalesce(s.progress->'parts'->'ids',s.progress->'whatsapp'->'providerIds',jsonb_build_array(s.provider_id))) with ordinality i(id,n)
  where s.organization_id=o.organization_id and s.target='whatsapp_status' and i.id=o.provider_message_id limit 1) d on true
 where o.path='/send/status' and o.status='sent' and o.provider_message_id is not null and o.whatsapp_instance_id is not null and o.created_at>now()-interval '24 hours'
 on conflict(organization_id,target,account_id,story_id) do update set post_id=coalesce(excluded.post_id,social_stories.post_id),
  part=case when excluded.post_id is null then social_stories.part else excluded.part end,parts=case when excluded.post_id is null then social_stories.parts else excluded.parts end;
 update social_stories s set state='ready',read_at=now(),metrics=s.metrics||jsonb_build_object('views',v.n,'reach',v.n),
  curve=case when s.read_at is null or date_trunc('hour',s.read_at)<date_trunc('hour',now()) then s.curve||jsonb_build_array(jsonb_build_array(extract(epoch from now())::bigint,v.n)) else s.curve end
 from (select x.organization_id,x.account_id,x.story_id,count(w.viewer) n from social_stories x join whatsapp_status_viewers w on w.whatsapp_instance_id::text=x.account_id and w.message_id=x.story_id
  where x.target='whatsapp_status' and x.expires_at>now()-interval '1 hour' group by 1,2,3) v
 where s.organization_id=v.organization_id and s.target='whatsapp_status' and s.account_id=v.account_id and s.story_id=v.story_id
  and (s.metrics->>'views' is distinct from v.n::text or s.read_at<now()-interval '1 hour');
 get diagnostics v_count=row_count;
 return v_count;
end $$;
revoke all on function public.claim_social_stories(integer,uuid),public.refresh_status_stories() from public,anon,authenticated;
grant execute on function public.claim_social_stories(integer,uuid),public.refresh_status_stories() to service_role;
commit;
