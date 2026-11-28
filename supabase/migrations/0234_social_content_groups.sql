begin;
create table public.social_content_groups (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid not null,
 members jsonb not null check(jsonb_typeof(members)='array' and jsonb_array_length(members) between 2 and 4),
 created_at timestamptz not null default now()
);
create index social_content_groups_org on public.social_content_groups(organization_id);
alter table public.social_content_groups enable row level security;
revoke all on public.social_content_groups from public,anon,authenticated;
grant all on public.social_content_groups to service_role;
create function public.confirm_social_content_group(p_org uuid,p_user uuid,p_members jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare m jsonb; meta jsonb; account text; result uuid;
begin
 if jsonb_typeof(p_members) is distinct from 'array' or jsonb_array_length(p_members) not between 2 and 4
 or (select count(distinct v->>'network') from jsonb_array_elements(p_members) v)<>jsonb_array_length(p_members) then raise exception 'invalid group'; end if;
 -- Lock connection rows before the organization to avoid disconnect races.
 for m in select value from jsonb_array_elements(p_members) order by value->>'network' loop
  if coalesce(m->>'id','')='' or coalesce(m->>'accountId','')='' then raise exception 'invalid identity'; end if;
  if m->>'network' in ('youtube','tiktok') then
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
 if (select count(*) from social_content_groups where organization_id=p_org)>=1000 then raise exception 'group limit'; end if;
 if exists(select 1 from social_content_groups g, jsonb_array_elements(g.members) old, jsonb_array_elements(p_members) new
  where g.organization_id=p_org and old->>'network'=new->>'network' and old->>'accountId'=new->>'accountId' and old->>'id'=new->>'id') then raise exception 'already grouped'; end if;
 insert into social_content_groups(organization_id,created_by,members) values(p_org,p_user,p_members) returning id into result;
 return result;
end $$;
revoke all on function public.confirm_social_content_group(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.confirm_social_content_group(uuid,uuid,jsonb) to service_role;

create function public.clear_changed_social_groups() returns trigger language plpgsql security definer set search_path=public as $$
declare changed boolean;
begin
 if tg_op='DELETE' then changed:=true;
 elsif tg_table_name='social_connections' then
  changed:=new.selected_account_id is distinct from old.selected_account_id or new.scopes is distinct from old.scopes or new.status not in ('connected','checking');
 else
  changed:=new.status<>'connected' or new.scopes is distinct from old.scopes
   or (new.metadata->'selected_facebook_page_id') is distinct from (old.metadata->'selected_facebook_page_id')
   or (new.metadata->'selected_instagram_business_id') is distinct from (old.metadata->'selected_instagram_business_id')
   or (new.metadata->'facebook_page_id') is distinct from (old.metadata->'facebook_page_id')
   or (new.metadata->'instagram_business_id') is distinct from (old.metadata->'instagram_business_id');
 end if;
 if changed then delete from social_content_groups g where g.organization_id=old.organization_id and exists(
  select 1 from jsonb_array_elements(g.members) m where m->>case when tg_table_name='social_connections' then 'connection' else 'integration' end=old.id::text); end if;
 return null;
end $$;
create trigger clear_social_groups after update or delete on public.social_connections for each row execute function public.clear_changed_social_groups();
create trigger clear_meta_groups after update or delete on public.organization_integrations for each row execute function public.clear_changed_social_groups();
revoke all on function public.clear_changed_social_groups() from public,anon,authenticated;
commit;
