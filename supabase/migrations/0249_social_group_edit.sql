begin;
-- Atomic edit: preserve the original group if validation, ownership or conflict checks fail.
create or replace function public.replace_social_content_group(p_org uuid,p_user uuid,p_group uuid,p_expected jsonb,p_members jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare m jsonb; meta jsonb; account text; result uuid; old_members jsonb; expected_members jsonb;
begin
 if jsonb_typeof(p_members) is distinct from 'array' or jsonb_array_length(p_members) not between 2 and 7
 or (select count(distinct v->>'network') from jsonb_array_elements(p_members) v)<>jsonb_array_length(p_members) then raise exception 'invalid group'; end if;
 -- Lock connection rows before the organization to avoid disconnect races.
 for m in select value from jsonb_array_elements(p_members) order by value->>'network' loop
  if coalesce(m->>'id','')='' or coalesce(m->>'accountId','')='' then raise exception 'invalid identity'; end if;
  if m->>'network' in ('youtube','tiktok','threads','x','linkedin') then
   perform 1 from social_connections where id=(m->>'connection')::uuid and organization_id=p_org
    and provider=m->>'network' and selected_account_id=m->>'accountId' and status='connected' and updated_at=(m->>'version')::timestamptz for share;
   if not found then raise exception 'authorization changed'; end if;
  elsif m->>'network' in ('facebook','instagram') then
   select metadata into meta from organization_integrations where id=(m->>'integration')::uuid and organization_id=p_org
    and provider_id='meta-ads' and status='connected' and updated_at=(m->>'version')::timestamptz for share;
   if not found then raise exception 'authorization changed'; end if;
   if m->>'network'='facebook' then account:=case when meta ? 'selected_facebook_page_id' then meta->>'selected_facebook_page_id' else meta->>'facebook_page_id' end;
   else account:=case when meta ? 'selected_instagram_business_id' then meta->>'selected_instagram_business_id' else meta->>'instagram_business_id' end; end if;
   if account is distinct from m->>'accountId' then raise exception 'account changed'; end if;
  else raise exception 'invalid network'; end if;
 end loop;
 perform 1 from organizations where id=p_org for update;
 if not found then raise exception 'organization missing'; end if;
 select members into old_members from social_content_groups where organization_id=p_org and id=p_group for update;
 if not found then raise exception 'group missing'; end if;
 select jsonb_agg(jsonb_build_object('network',v->>'network','id',v->>'id','accountId',v->>'accountId') order by v->>'network') into old_members from jsonb_array_elements(old_members) v;
 select jsonb_agg(jsonb_build_object('network',v->>'network','id',v->>'id','accountId',v->>'accountId') order by v->>'network') into expected_members from jsonb_array_elements(p_expected) v;
 if old_members is distinct from expected_members then raise exception 'group changed'; end if;
 if exists(select 1 from social_content_groups g, jsonb_array_elements(g.members) old, jsonb_array_elements(p_members) new
  where g.organization_id=p_org and g.id<>p_group and old->>'network'=new->>'network' and old->>'accountId'=new->>'accountId' and old->>'id'=new->>'id') then raise exception 'already grouped'; end if;
 update social_content_groups set members=p_members where organization_id=p_org and id=p_group returning id into result;
 return result;
end $$;
revoke all on function public.replace_social_content_group(uuid,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.replace_social_content_group(uuid,uuid,uuid,jsonb,jsonb) to service_role;
commit;
