begin;
-- A short-lived code that lets the owner's phone send one video to one publication. Only the hash of the code is kept.
create table public.social_phone_uploads (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 created_by uuid not null, token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 origin jsonb not null check(jsonb_typeof(origin)='array'), title text not null default '' check(length(title)<=200),
 -- The first file chosen takes the code: from then on it only resumes that same file.
 fingerprint text check(fingerprint ~ '^[a-f0-9]{64}$'), upload_id uuid references public.social_uploads(id),
 opened_at timestamptz, created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '10 minutes'
);
create index social_phone_uploads_file on public.social_phone_uploads(upload_id) where upload_id is not null;
create index social_phone_uploads_waiting on public.social_phone_uploads(organization_id,created_by,expires_at);
alter table public.social_phone_uploads enable row level security;
revoke all on public.social_phone_uploads from public,anon,authenticated;
grant all on public.social_phone_uploads to service_role;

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

 -- Sent by phone and never used by any post: it does not stay behind. A draft that uses it returned above.
 if last_publication is null then
  if exists(select 1 from social_phone_uploads s join social_uploads u on u.id=s.upload_id
   where s.upload_id=r.media_id and s.organization_id=r.organization_id and u.created_at>=s.created_at) then return r.selected_at+interval '24 hours'; end if;
  return null;
 end if;
 return greatest(last_publication,r.selected_at)+interval '24 hours';
end $$;
revoke all on function public.social_media_retention_due(uuid) from public,anon,authenticated;
grant execute on function public.social_media_retention_due(uuid) to service_role;
commit;
