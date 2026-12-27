begin;
-- The panel only calls this after a reading that reached the end of the profile, so the oldest posts can also be told as gone.
-- An answer without any post still marks nothing, and a post that comes back is no longer missing.
create or replace function public.close_social_sync_scan(p_org uuid,p_network text,p_account text,p_started timestamptz) returns integer
language plpgsql security definer set search_path=public as $$
declare missing integer;
begin
 if not exists(select 1 from social_remote_posts where organization_id=p_org and network=p_network and account_id=p_account and last_seen_at>=p_started) then return 0; end if;
 update social_remote_posts set missed=missed+1,removed_at=case when missed>=1 then coalesce(removed_at,now()) end
 where organization_id=p_org and network=p_network and account_id=p_account and last_seen_at<p_started and removed_at is null;
 get diagnostics missing=row_count;
 return missing;
end $$;
revoke all on function public.close_social_sync_scan(uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.close_social_sync_scan(uuid,text,text,timestamptz) to service_role;
commit;
