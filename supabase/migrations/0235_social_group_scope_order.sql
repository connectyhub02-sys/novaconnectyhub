begin;

-- OAuth providers may return the same grant in a different order on refresh.
-- Treat scopes as a set; a real grant/account/status change still clears groups.
create or replace function public.clear_changed_social_groups() returns trigger
language plpgsql security definer set search_path=public as $$
declare changed boolean; scopes_changed boolean;
begin
 if tg_op='DELETE' then changed:=true;
 else
  scopes_changed:=array(select distinct s from unnest(coalesce(new.scopes,'{}'::text[])) s order by s)
   is distinct from array(select distinct s from unnest(coalesce(old.scopes,'{}'::text[])) s order by s);
  if tg_table_name='social_connections' then
   changed:=new.selected_account_id is distinct from old.selected_account_id
    or scopes_changed or new.status not in ('connected','checking');
  else
   changed:=new.status<>'connected' or scopes_changed
    or (new.metadata->'selected_facebook_page_id') is distinct from (old.metadata->'selected_facebook_page_id')
    or (new.metadata->'selected_instagram_business_id') is distinct from (old.metadata->'selected_instagram_business_id')
    or (new.metadata->'facebook_page_id') is distinct from (old.metadata->'facebook_page_id')
    or (new.metadata->'instagram_business_id') is distinct from (old.metadata->'instagram_business_id');
  end if;
 end if;
 if changed then delete from social_content_groups g where g.organization_id=old.organization_id and exists(
  select 1 from jsonb_array_elements(g.members) m
  where m->>case when tg_table_name='social_connections' then 'connection' else 'integration' end=old.id::text);
 end if;
 return null;
end $$;
revoke all on function public.clear_changed_social_groups() from public,anon,authenticated;
commit;
