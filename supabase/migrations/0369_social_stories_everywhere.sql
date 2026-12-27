begin;
-- Stories of photos leave through the Meta posts, so their surface alone says Feed. The format tells them apart.
create function public.meta_surface_target(p_surface text,p_format text) returns text language sql immutable set search_path=public as $$
 select meta_surface_network(p_surface)||case when p_format='story' then '_story' else '' end
$$;
revoke all on function public.meta_surface_target(text,text) from public,anon,authenticated;
grant execute on function public.meta_surface_target(text,text) to service_role;

-- Same function as 0362. A Story or a Status is gone in 24 hours: only one still on its way closes the place.
create or replace function public.social_content_state(p_org uuid,p_origin jsonb,p_except uuid default null)
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare refs jsonb; keys text[]; known integer:=-1; posts uuid[]; items uuid[]; states jsonb;
begin
 select coalesce(jsonb_agg(v),'[]') into refs from social_refs(p_origin) v;
 loop
  select coalesce(array_agg(distinct social_ref_key(v)),'{}') into keys from social_refs(refs) v;
  exit when cardinality(keys)=known or cardinality(keys)=0;
  known:=cardinality(keys);
  select coalesce(array_agg(p.id),'{}') into posts from social_posts p where p.organization_id=p_org and p.archived_at is null and (
   exists(select 1 from social_refs(p.draft->'origin') v where social_ref_key(v)=any(keys))
   or exists(select 1 from social_deliveries d where d.post_id=p.id and d.provider_id is not null and concat_ws(':',d.target,d.account_id,d.provider_id)=any(keys)));
  select coalesce(array_agg(c.id),'{}') into items from content_pipeline_items c where c.organization_id=p_org and c.content_type='meta_organic_post' and c.status<>'archived' and (
   exists(select 1 from social_refs(c.metadata->'origin') v where social_ref_key(v)=any(keys))
   or exists(select 1 from social_refs(c.metadata->'deliveries') d where d->>'id' is not null and concat_ws(':',meta_surface_target(d->>'surface',c.metadata->>'format'),d->>'accountId',d->>'id')=any(keys)));
  select coalesce(jsonb_agg(distinct found.ref),'[]') into refs from (
   select jsonb_build_object('network',v->>'network','accountId',v->>'accountId','id',v->>'id') ref from social_refs(refs) v
   union select jsonb_build_object('network',m->>'network','accountId',m->>'accountId','id',m->>'id') from social_content_groups g, social_refs(g.members) m
    where g.organization_id=p_org and exists(select 1 from social_refs(g.members) o where social_ref_key(o)=any(keys))
   union select jsonb_build_object('network',o->>'network','accountId',o->>'accountId','id',o->>'id') from social_posts p, social_refs(p.draft->'origin') o where p.id=any(posts)
   union select jsonb_build_object('network',d.target,'accountId',d.account_id,'id',d.provider_id) from social_deliveries d
    where d.post_id=any(posts) and d.status='published' and d.provider_id is not null and d.account_id<>''
   union select jsonb_build_object('network',o->>'network','accountId',o->>'accountId','id',o->>'id') from content_pipeline_items c, social_refs(c.metadata->'origin') o where c.id=any(items)
   union select jsonb_build_object('network',meta_surface_target(d->>'surface',c.metadata->>'format'),'accountId',d->>'accountId','id',d->>'id') from content_pipeline_items c, social_refs(c.metadata->'deliveries') d
    where c.id=any(items) and c.status='published' and d->>'id' is not null) found;
 end loop;
 select coalesce(jsonb_agg(distinct jsonb_build_object('target',s.target,'state',s.state)),'[]') into states from (
  select v->>'network' target,'published' state from social_refs(refs) v
  union select d.target,case when d.status='queued' and p.scheduled_for>now() then 'scheduled' else d.status end
   from social_deliveries d join social_posts p on p.id=d.post_id where d.post_id=any(posts) and d.status<>'cancelled' and p.id is distinct from p_except
  union select t,'draft' from social_posts p, jsonb_array_elements_text(p.draft->'targets') t where p.id=any(posts) and p.state='draft' and p.id is distinct from p_except
  union select meta_surface_target(f,c.metadata->>'format'),case when c.metadata->>'publish_uncertain'='true' then 'uncertain' when c.metadata->>'publish_status'='failed' then 'failed'
    when c.status='published' then 'published' when c.status='scheduled' then 'scheduled' when c.status='researching' then 'processing' when c.status='approved' then 'queued' else 'draft' end
   from content_pipeline_items c, jsonb_array_elements_text(case when jsonb_typeof(c.metadata->'surfaces')='array' then c.metadata->'surfaces' else '[]' end) f
   where c.id=any(items) and c.id is distinct from p_except) s where s.target is not null;
 return jsonb_build_object('refs',refs,'targets',states,'posts',to_jsonb(coalesce(posts,'{}')||coalesce(items,'{}')));
end $$;

-- Serializes the entries of one company, then refuses a network that already has or is about to have the content.
create or replace function public.assert_social_content_free(p_org uuid,p_origin jsonb,p_target text,p_except uuid)
returns void language plpgsql volatile security definer set search_path=public as $$
declare found jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('social_content:'||p_org::text,0));
 found:=social_content_state(p_org,p_origin,p_except);
 if exists(select 1 from social_refs(found->'targets') t where t->>'target'=p_target and t->>'state' = any(case when p_target in ('instagram_story','facebook_story','whatsapp_status')
   then array['queued','scheduled','processing'] else array['published','queued','scheduled','processing','uncertain'] end)) then
  raise exception 'duplicate_content_target'; end if;
end $$;
create or replace function public.guard_meta_post_content() returns trigger language plpgsql security definer set search_path=public as $$
declare f text;
begin
 for f in select distinct meta_surface_target(s,new.metadata->>'format') from jsonb_array_elements_text(case when jsonb_typeof(new.metadata->'surfaces')='array' then new.metadata->'surfaces' else '[]' end) s loop
  if f is not null then perform assert_social_content_free(new.organization_id,new.metadata->'origin',f,new.id); end if;
 end loop;
 return new;
end $$;

-- The Status routine may also publish to the Stories of the company's Instagram and Facebook Page.
alter table public.whatsapp_traffic_campaigns add column instagram_story boolean not null default false, add column facebook_story boolean not null default false;
alter table public.whatsapp_traffic_campaigns drop constraint if exists whatsapp_traffic_campaigns_check;
alter table public.whatsapp_traffic_campaigns add constraint whatsapp_traffic_campaigns_destination_check
 check (post_status or instagram_story or facebook_story or cardinality(target_ids) > 0);
create or replace function public.reset_edited_traffic_campaign()
returns trigger language plpgsql set search_path = public as $$
begin
  if row(new.post_status,new.target_ids,new.product_mode,new.catalog_item_ids,new.idea,new.manual_text,
    new.post_format,new.intensity,new.start_hour,new.schedule_mode,new.starts_at,new.status_audience,new.status_style,new.status_color,new.carousel_size,new.include_audio,new.daily_times,new.instagram_story,new.facebook_story)
    is distinct from row(old.post_status,old.target_ids,old.product_mode,old.catalog_item_ids,old.idea,old.manual_text,
    old.post_format,old.intensity,old.start_hour,old.schedule_mode,old.starts_at,old.status_audience,old.status_style,old.status_color,old.carousel_size,old.include_audio,old.daily_times,old.instagram_story,old.facebook_story) then
    update public.content_pipeline_items set status='archived', updated_at=now()
    where organization_id=old.organization_id and status='scheduled'
      and tags @> array['traffic_campaign:' || old.id::text];
    new.planned_until := null;
    new.last_run_at := null;
    new.last_error := null;
  end if;
  return new;
end;
$$;
commit;
