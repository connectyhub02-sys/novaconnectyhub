begin;
alter table public.social_uploads add column retention_choice text check(retention_choice in ('keep','delete_after_publish'));
-- Opt-in only. Existing files are never enrolled by this migration.
create table public.social_media_retention (
 media_id uuid primary key references public.content_pipeline_items(id),
 organization_id uuid not null references public.organizations(id),
 object_key text not null unique, bytes bigint not null check(bytes>0),
 mode text not null check(mode in ('keep','delete_after_publish')),
 state text not null default 'available' check(state in ('available','deleting','deleted')),
 selected_at timestamptz not null default now(), checked_at timestamptz not null default now(), due_at timestamptz, deleted_at timestamptz,
 lease_id uuid, lease_until timestamptz, last_error text
);
alter table public.social_media_retention enable row level security;
revoke all on public.social_media_retention from public,anon,authenticated;
grant all on public.social_media_retention to service_role;

create function public.register_social_media_retention() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.content_type='meta_organic_media' and new.metadata->>'social_retention_choice' in ('keep','delete_after_publish')
 and new.metadata->>'storage_provider'='cloudflare-r2' then
  if not starts_with(new.metadata->>'storage_key','meta/organic/'||new.organization_id::text||'/') then raise exception 'invalid_retention_key'; end if;
  insert into social_media_retention(media_id,organization_id,object_key,bytes,mode)
  values(new.id,new.organization_id,new.metadata->>'storage_key',(new.metadata->>'size')::bigint,new.metadata->>'social_retention_choice');
 end if;
 return new;
end $$;
create trigger register_social_media_retention after insert on public.content_pipeline_items for each row execute function public.register_social_media_retention();

-- Serialize new references against deletion claims, including legacy Meta drafts
-- (URLs), social drafts (IDs), and creative/ads jobs. Existing history stays readable.
create function public.guard_social_media_retention() returns trigger language plpgsql security definer set search_path=public as $$
declare r record; payload text:=to_jsonb(new)::text; prior text;
begin
 if tg_op='UPDATE' then prior:=to_jsonb(old)::text; end if;
 for r in select * from social_media_retention where organization_id=new.organization_id
 and media_id<>new.id and (position(media_id::text in payload)>0 or position(object_key in payload)>0)
 order by media_id for update loop
  if r.state<>'available' then
   if tg_op='UPDATE' and (position(r.media_id::text in prior)>0 or position(r.object_key in prior)>0) then
    if tg_table_name='social_posts' then
     if new.state=old.state and new.draft=old.draft then continue; end if;
    elsif tg_table_name='content_pipeline_items' then
     if new.status='published' and old.status='published' and new.metadata->'media' is not distinct from old.metadata->'media'
      and new.metadata->'media_url' is not distinct from old.metadata->'media_url' then continue; end if;
    elsif tg_table_name='meta_creative_jobs' then
     if new.status=old.status and new.brief=old.brief then continue; end if;
    end if;
   end if;
   raise exception 'media_removed_or_removal_in_progress';
  end if;
 end loop;
 return new;
end $$;
create trigger guard_social_media_posts before insert or update on public.social_posts for each row execute function public.guard_social_media_retention();
create trigger guard_social_media_content before insert or update on public.content_pipeline_items for each row execute function public.guard_social_media_retention();
create trigger guard_social_media_creative before insert or update on public.meta_creative_jobs for each row execute function public.guard_social_media_retention();

create function public.set_social_media_retention(p_org uuid,p_id uuid,p_keep boolean) returns void language plpgsql security definer set search_path=public as $$
declare r social_media_retention;
begin
 select * into r from social_media_retention where organization_id=p_org and media_id=p_id for update;
 if r.media_id is null or r.state<>'available' then raise exception 'media_not_available'; end if;
 update social_media_retention set mode=case when p_keep then 'keep' else 'delete_after_publish' end,
 selected_at=now(),due_at=null,last_error=null where media_id=p_id;
end $$;

-- NULL means not safe to delete: drafts, scheduled/failed/uncertain deliveries,
-- missing receipts, pending analysis or other creative use all preserve the file.
create function public.social_media_retention_due(p_id uuid) returns timestamptz language plpgsql security definer set search_path=public as $$
declare r social_media_retention; p record; last_publication timestamptz; delivered_at timestamptz; n integer;
begin
 select * into r from social_media_retention where media_id=p_id;
 if r.media_id is null or r.mode='keep' then return null; end if;
 for p in select * from social_posts where organization_id=r.organization_id and position(r.media_id::text in draft::text)>0 loop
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
 -- A new choice always gives a full 24h grace period as well.
 return greatest(last_publication,r.selected_at)+interval '24 hours';
end $$;

create function public.claim_social_media_removal(p_id uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare r social_media_retention; due timestamptz;
begin
 select * into r from social_media_retention where media_id=p_id for update;
 update social_media_retention set checked_at=now() where media_id=p_id;
 if r.media_id is null or r.state='deleted' or r.mode='keep' or r.lease_until>now() then return null; end if;
 if r.state='available' then
  due:=social_media_retention_due(p_id);
  update social_media_retention set due_at=due where media_id=p_id;
  if due is null or due>now() then return null; end if;
 end if;
 update social_media_retention set state='deleting',lease_id=gen_random_uuid(),lease_until=now()+interval '5 minutes',last_error=null
 where media_id=p_id returning * into r;
 return to_jsonb(r);
end $$;

create function public.finish_social_media_removal(p_id uuid,p_lease uuid,p_error text default null) returns void language plpgsql security definer set search_path=public as $$
declare r social_media_retention;
begin
 select * into r from social_media_retention where media_id=p_id for update;
 if r.state='deleted' then return; end if;
 if r.state<>'deleting' or r.lease_id is distinct from p_lease then raise exception 'retention_lease_lost'; end if;
 if p_error is not null then
  update social_media_retention set lease_id=null,lease_until=null,last_error=left(p_error,200) where media_id=p_id;
  return;
 end if;
 -- Called only after signed R2 HEAD confirms absence. Same transaction, once.
 perform release_organization_storage_usage(r.organization_id,r.bytes,1,'other',jsonb_build_object('social_media_retention',r.media_id));
 update social_uploads set capacity_released=true where id=r.media_id and organization_id=r.organization_id;
 update content_pipeline_items set body=null,metadata=(metadata-'storage_url'-'storage_key')||jsonb_build_object('storage_removed_at',now(),'storage_retention','delete_after_publish') where id=r.media_id and organization_id=r.organization_id;
 update social_media_retention set state='deleted',deleted_at=now(),lease_id=null,lease_until=null,last_error=null where media_id=p_id;
end $$;
revoke all on function public.register_social_media_retention(),public.guard_social_media_retention(),public.set_social_media_retention(uuid,uuid,boolean),public.social_media_retention_due(uuid),public.claim_social_media_removal(uuid),public.finish_social_media_removal(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_social_media_retention(uuid,uuid,boolean),public.social_media_retention_due(uuid),public.claim_social_media_removal(uuid),public.finish_social_media_removal(uuid,uuid,text) to service_role;
commit;
