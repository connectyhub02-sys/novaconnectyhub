begin;
-- Removing a draft hides it from the panel. The row stays: nothing written by the owner is destroyed.
alter table public.social_posts add column archived_at timestamptz, add column archived_by uuid references auth.users(id) on delete set null;
-- Only what never left the panel. A post with any delivery keeps its history, whatever its state.
create function public.archive_social_draft(p_org uuid,p_id uuid,p_actor uuid)
returns boolean language plpgsql security definer set search_path=public as $$
begin
 perform 1 from public.social_posts where id=p_id and organization_id=p_org for update;
 if exists(select 1 from public.social_deliveries where post_id=p_id) then return false; end if;
 update public.social_posts set state='cancelled',archived_at=now(),archived_by=p_actor,updated_at=now()
 where id=p_id and organization_id=p_org and state='draft';
 return found;
end $$;
revoke all on function public.archive_social_draft(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.archive_social_draft(uuid,uuid,uuid) to service_role;
commit;
