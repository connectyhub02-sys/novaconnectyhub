begin;

-- Expand social publishing deliveries to support Instagram Stories, Facebook Stories,
-- WhatsApp Status and WhatsApp Groups/Channels as independent recoverable deliveries.
alter table public.social_deliveries
  drop constraint if exists social_deliveries_target_check;

alter table public.social_deliveries
  add constraint social_deliveries_target_check
  check (target in (
    'facebook',
    'facebook_story',
    'instagram',
    'instagram_story',
    'youtube',
    'tiktok',
    'whatsapp_status',
    'whatsapp_groups'
  ));

create or replace function public.approve_social_post(
  p_org uuid,
  p_id uuid,
  p_revision integer,
  p_actor uuid,
  p_deliveries jsonb,
  p_when timestamptz
) returns void language plpgsql security definer set search_path=public as $$
declare p public.social_posts;
begin
  select * into p from public.social_posts where id=p_id and organization_id=p_org for update;
  if p.id is null or p.state<>'draft' or p.revision<>p_revision then raise exception 'Publication changed; reload'; end if;
  if jsonb_typeof(p_deliveries)<>'array' or jsonb_array_length(p_deliveries) not between 1 and 8 then raise exception 'Invalid deliveries'; end if;
  update public.social_posts set state='approved',approved_at=now(),approved_by=p_actor,scheduled_for=p_when,updated_at=now() where id=p_id;
  insert into public.social_deliveries(post_id,organization_id,target,account_id,connection_id,next_attempt_at)
  select p_id,p_org,e->>'target',e->>'accountId',nullif(e->>'connectionId','')::uuid,coalesce(p_when,now()) from jsonb_array_elements(p_deliveries) e;
end $$;

revoke all on function public.approve_social_post(uuid,uuid,integer,uuid,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.approve_social_post(uuid,uuid,integer,uuid,jsonb,timestamptz) to service_role;

commit;
