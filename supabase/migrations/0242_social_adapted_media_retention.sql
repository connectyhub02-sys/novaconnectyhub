begin;

-- Extend 24h auto-retention eligibility to derived/trimmed video cuts generated for
-- shorter-limit destinations (WhatsApp Status 30s, Stories 30s/60s, Facebook Reels 90s,
-- or WhatsApp <= 64 MB optimizations). A derived cut is held until every delivery
-- referencing it (and its parent post) is confirmed published, then removed 24h later.
create or replace function public.social_media_retention_due(p_id uuid) returns timestamptz language plpgsql security definer set search_path=public as $$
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
  select count(*),max(updated_at) into n,delivered_at from social_deliveries where post_id=p.id and organization_id=r.organization_id and status='published';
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

 if last_publication is null then return null; end if;
 return greatest(last_publication,r.selected_at)+interval '24 hours';
end $$;

revoke all on function public.social_media_retention_due(uuid) from public,anon,authenticated;
grant execute on function public.social_media_retention_due(uuid) to service_role;

commit;
