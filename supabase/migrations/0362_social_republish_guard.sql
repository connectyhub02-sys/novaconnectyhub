begin;
-- One content, one live publication per network. Every republish is a post of its own, so
-- unique(post_id,target) alone cannot see two of them going to the same place.
create function public.social_ref_key(p_ref jsonb) returns text language sql immutable as $$
 select concat_ws(':',p_ref->>'network',p_ref->>'accountId',p_ref->>'id')
$$;
create function public.social_refs(p_value jsonb) returns setof jsonb language sql immutable as $$
 select v from jsonb_array_elements(case when jsonb_typeof(p_value)='array' then p_value else '[]'::jsonb end) v
$$;
create function public.meta_surface_network(p_surface text) returns text language sql immutable as $$
 select case when p_surface like 'facebook%' then 'facebook' when p_surface like 'instagram%' then 'instagram' end
$$;
-- Follows every confirmed link of a content (groups, receipts and origins) and tells what each network already has.
-- Volatile on purpose: the guards call it after taking the lock and must see what the previous holder wrote.
create function public.social_content_state(p_org uuid,p_origin jsonb,p_except uuid default null)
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
   or exists(select 1 from social_refs(c.metadata->'deliveries') d where d->>'id' is not null and concat_ws(':',meta_surface_network(d->>'surface'),d->>'accountId',d->>'id')=any(keys)));
  select coalesce(jsonb_agg(distinct found.ref),'[]') into refs from (
   select jsonb_build_object('network',v->>'network','accountId',v->>'accountId','id',v->>'id') ref from social_refs(refs) v
   union select jsonb_build_object('network',m->>'network','accountId',m->>'accountId','id',m->>'id') from social_content_groups g, social_refs(g.members) m
    where g.organization_id=p_org and exists(select 1 from social_refs(g.members) o where social_ref_key(o)=any(keys))
   union select jsonb_build_object('network',o->>'network','accountId',o->>'accountId','id',o->>'id') from social_posts p, social_refs(p.draft->'origin') o where p.id=any(posts)
   union select jsonb_build_object('network',d.target,'accountId',d.account_id,'id',d.provider_id) from social_deliveries d
    where d.post_id=any(posts) and d.status='published' and d.provider_id is not null and d.account_id<>''
   union select jsonb_build_object('network',o->>'network','accountId',o->>'accountId','id',o->>'id') from content_pipeline_items c, social_refs(c.metadata->'origin') o where c.id=any(items)
   union select jsonb_build_object('network',meta_surface_network(d->>'surface'),'accountId',d->>'accountId','id',d->>'id') from content_pipeline_items c, social_refs(c.metadata->'deliveries') d
    where c.id=any(items) and c.status='published' and d->>'id' is not null) found;
 end loop;
 select coalesce(jsonb_agg(distinct jsonb_build_object('target',s.target,'state',s.state)),'[]') into states from (
  select v->>'network' target,'published' state from social_refs(refs) v
  union select d.target,case when d.status='queued' and p.scheduled_for>now() then 'scheduled' else d.status end
   from social_deliveries d join social_posts p on p.id=d.post_id where d.post_id=any(posts) and d.status<>'cancelled' and p.id is distinct from p_except
  union select t,'draft' from social_posts p, jsonb_array_elements_text(p.draft->'targets') t where p.id=any(posts) and p.state='draft' and p.id is distinct from p_except
  union select meta_surface_network(f),case when c.metadata->>'publish_uncertain'='true' then 'uncertain' when c.metadata->>'publish_status'='failed' then 'failed'
    when c.status='published' then 'published' when c.status='scheduled' then 'scheduled' when c.status='researching' then 'processing' when c.status='approved' then 'queued' else 'draft' end
   from content_pipeline_items c, jsonb_array_elements_text(case when jsonb_typeof(c.metadata->'surfaces')='array' then c.metadata->'surfaces' else '[]' end) f
   where c.id=any(items) and c.id is distinct from p_except) s where s.target is not null;
 return jsonb_build_object('refs',refs,'targets',states,'posts',to_jsonb(coalesce(posts,'{}')||coalesce(items,'{}')));
end $$;

-- Serializes the entries of one company, then refuses a network that already has or is about to have the content.
create function public.assert_social_content_free(p_org uuid,p_origin jsonb,p_target text,p_except uuid)
returns void language plpgsql volatile security definer set search_path=public as $$
declare found jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('social_content:'||p_org::text,0));
 found:=social_content_state(p_org,p_origin,p_except);
 if exists(select 1 from social_refs(found->'targets') t where t->>'target'=p_target and t->>'state' in ('published','queued','scheduled','processing','uncertain')) then
  raise exception 'duplicate_content_target'; end if;
end $$;
create function public.guard_social_delivery_content() returns trigger language plpgsql security definer set search_path=public as $$
declare origin jsonb;
begin
 if new.status<>'queued' or (tg_op='UPDATE' and old.status not in ('failed','cancelled')) then return new; end if;
 select coalesce((select jsonb_agg(v) from social_refs(p.draft->'origin') v),'[]')
  ||coalesce((select jsonb_agg(jsonb_build_object('network',d.target,'accountId',d.account_id,'id',d.provider_id)) from social_deliveries d
   where d.post_id=p.id and d.status='published' and d.provider_id is not null and d.account_id<>'' and d.target<>new.target),'[]')
  into origin from social_posts p where p.id=new.post_id;
 if jsonb_array_length(coalesce(origin,'[]'))>0 then perform assert_social_content_free(new.organization_id,origin,new.target,new.post_id); end if;
 return new;
end $$;
create trigger guard_social_delivery_content before insert or update of status on public.social_deliveries
 for each row execute function public.guard_social_delivery_content();
create function public.guard_meta_post_content() returns trigger language plpgsql security definer set search_path=public as $$
declare f text;
begin
 for f in select distinct meta_surface_network(s) from jsonb_array_elements_text(case when jsonb_typeof(new.metadata->'surfaces')='array' then new.metadata->'surfaces' else '[]' end) s loop
  if f is not null then perform assert_social_content_free(new.organization_id,new.metadata->'origin',f,new.id); end if;
 end loop;
 return new;
end $$;
create trigger guard_meta_post_content before update of status on public.content_pipeline_items for each row
 when (new.content_type='meta_organic_post' and jsonb_typeof(new.metadata->'origin')='array'
  and old.status in ('draft','review') and new.status in ('approved','scheduled','researching'))
 execute function public.guard_meta_post_content();

revoke all on function public.social_ref_key(jsonb),public.social_refs(jsonb),public.meta_surface_network(text),public.social_content_state(uuid,jsonb,uuid),
 public.assert_social_content_free(uuid,jsonb,text,uuid),public.guard_social_delivery_content(),public.guard_meta_post_content() from public,anon,authenticated;
grant execute on function public.social_ref_key(jsonb),public.social_refs(jsonb),public.meta_surface_network(text),public.social_content_state(uuid,jsonb,uuid) to service_role;
commit;
