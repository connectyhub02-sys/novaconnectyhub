begin;
alter table public.social_connections drop constraint social_connections_provider_check;
alter table public.social_connections add constraint social_connections_provider_check check (provider in ('youtube','tiktok','threads','x','linkedin'));
alter table public.social_oauth_attempts drop constraint social_oauth_attempts_provider_check;
alter table public.social_oauth_attempts add constraint social_oauth_attempts_provider_check check (provider in ('youtube','tiktok','threads','x','linkedin'));
alter table public.social_deliveries drop constraint social_deliveries_target_check;
alter table public.social_deliveries add constraint social_deliveries_target_check check (target in ('facebook','instagram','facebook_story','instagram_story','youtube','tiktok','whatsapp_status','whatsapp_groups','threads','x','linkedin'));
create or replace function public.bind_single_tiktok_account()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.provider in ('tiktok','threads','x') then
    if jsonb_typeof(new.accounts) <> 'array' or jsonb_array_length(new.accounts) <> 1
      or jsonb_typeof(new.accounts->0->'id') is distinct from 'string'
      or nullif(trim(new.accounts->0->>'id'), '') is null then
      raise exception 'single_social_account_required';
    end if;
    new.selected_account_id := new.accounts->0->>'id';
  end if;
  return new;
end;
$$;
revoke all on function public.bind_single_tiktok_account() from public, anon, authenticated;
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
  if jsonb_typeof(p_deliveries)<>'array' or jsonb_array_length(p_deliveries) not between 1 and 11 then raise exception 'Invalid deliveries'; end if;
  update public.social_posts set state='approved',approved_at=now(),approved_by=p_actor,scheduled_for=p_when,updated_at=now() where id=p_id;
  insert into public.social_deliveries(post_id,organization_id,target,account_id,connection_id,next_attempt_at)
  select p_id,p_org,e->>'target',e->>'accountId',nullif(e->>'connectionId','')::uuid,coalesce(p_when,now()) from jsonb_array_elements(p_deliveries) e;
end $$;

revoke all on function public.approve_social_post(uuid,uuid,integer,uuid,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.approve_social_post(uuid,uuid,integer,uuid,jsonb,timestamptz) to service_role;


alter table public.social_insight_cache drop constraint social_insight_cache_network_check;
alter table public.social_insight_cache add constraint social_insight_cache_network_check check(network in ('facebook','instagram','youtube','tiktok','threads','x','linkedin'));
create or replace function public.erase_social_provider_data(p_org uuid, p_provider text, p_before timestamptz default null)
returns integer language plpgsql security definer set search_path=public as $$
declare erased integer;
begin
 if p_provider not in ('youtube','tiktok','threads','x','linkedin') then raise exception 'Invalid provider'; end if;
 update public.social_deliveries set
  status=case when status='queued' and attempts=0 then 'cancelled'
              when status in ('queued','processing') then 'uncertain' else status end,
  account_id='',connection_id=null,progress='{}',provider_id=null,result_url=null,
  error_message=null,lease_id=null,lease_until=null,api_data_deleted_at=now(),updated_at=now()
 where organization_id=p_org and target=p_provider and api_data_deleted_at is null
 and (p_before is null or created_at < p_before);
 get diagnostics erased = row_count;
 if p_provider='tiktok' and p_before is null then
  update public.social_posts set draft=draft #- '{tiktok,accountId}',updated_at=now()
  where organization_id=p_org and draft #> '{tiktok,accountId}' is not null;
 end if;
 return erased;
end $$;
create or replace function public.social_delivery_connection_guard()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.target in ('youtube','tiktok','threads','x','linkedin') then
  perform 1 from public.social_connections where id=new.connection_id
   and organization_id=new.organization_id and provider=new.target
   and status='connected' and selected_account_id=new.account_id for update;
  if not found then raise exception 'Social connection changed; review again'; end if;
 end if;
 return new;
end $$;
create or replace function public.expire_social_api_data()
returns jsonb language plpgsql security definer set search_path=public as $$
declare item record; connections integer; deliveries integer:=0;
begin
 -- Six days without successful revalidation: remove authorization and its data.
 delete from public.social_connections
 where coalesce(checked_at,updated_at) < now()-interval '6 days';
 get diagnostics connections = row_count;
 -- A 29-day ceiling leaves a margin before the provider's 30-day requirement.
 for item in select distinct organization_id,target from public.social_deliveries
  where target in ('youtube','tiktok','threads','x','linkedin') and api_data_deleted_at is null
   and created_at < now()-interval '29 days'
 loop
  deliveries:=deliveries+public.erase_social_provider_data(item.organization_id,item.target,now()-interval '29 days');
 end loop;
 -- Draft account bindings are API data too; the editor fetches a fresh binding.
 update public.social_posts set draft=draft #- '{tiktok,accountId}'
 where draft #> '{tiktok,accountId}' is not null and updated_at < now()-interval '29 days';
 delete from public.social_oauth_attempts where expires_at < now();
 return jsonb_build_object('connectionsRemoved',connections,'deliveriesCleared',deliveries);
end $$;
alter table public.social_insight_cache drop constraint social_insight_cache_check;
alter table public.social_insight_cache add constraint social_insight_cache_check check((network in ('youtube','tiktok','threads','x','linkedin') and connection_id is not null and integration_id is null) or (network in ('facebook','instagram') and integration_id is not null and connection_id is null));
create or replace function public.save_social_insight(p_org uuid,p_network text,p_account text,p_external text,
 p_connection uuid,p_integration uuid,p_version timestamptz,p_insight jsonb,p_detailed boolean)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_source_id uuid; current_account text; meta jsonb;
begin
 if p_network in ('youtube','tiktok','threads','x','linkedin') then
  perform 1 from public.social_connections where id=p_connection and organization_id=p_org
   and provider=p_network and status='connected' and selected_account_id=p_account
   and updated_at=p_version for share;
  if not found then raise exception 'Social authorization changed'; end if;
 elsif p_network in ('facebook','instagram') then
  select metadata into meta from public.organization_integrations where id=p_integration
   and organization_id=p_org and provider_id='meta-ads' and status='connected' and updated_at=p_version for share;
  if not found then raise exception 'Meta authorization changed'; end if;
  if p_network='facebook' then
   current_account:=case when meta ? 'selected_facebook_page_id' then meta->>'selected_facebook_page_id' else meta->>'facebook_page_id' end;
  else
   current_account:=case when meta ? 'selected_instagram_business_id' then meta->>'selected_instagram_business_id' else meta->>'instagram_business_id' end;
  end if;
  if current_account is distinct from p_account then raise exception 'Meta account changed'; end if;
 else raise exception 'Invalid network'; end if;
 if p_insight->>'accountId' is distinct from p_account or p_insight->>'network' is distinct from p_network
   or p_insight->>'id' is distinct from p_external then raise exception 'Invalid insight identity'; end if;
 insert into public.social_insight_cache(organization_id,network,account_id,external_id,connection_id,integration_id,authorization_version,insight,detailed)
 values(p_org,p_network,p_account,p_external,p_connection,p_integration,p_version,p_insight,p_detailed)
 on conflict(organization_id,network,account_id,external_id) do update
 set insight=excluded.insight,detailed=excluded.detailed,connection_id=excluded.connection_id,integration_id=excluded.integration_id,
 authorization_version=excluded.authorization_version,collected_at=now(),next_sync_at=now()+interval '1 hour',expires_at=now()+interval '30 days'
 returning id into v_source_id;
 insert into public.social_insight_observations(source_id,observed_at,metrics)
 values(v_source_id,date_trunc('hour',now()),p_insight->'values')
 on conflict(source_id,observed_at) do update set metrics=excluded.metrics;
 return v_source_id;
end $$;
alter table public.social_content_groups drop constraint social_content_groups_members_check;
alter table public.social_content_groups add constraint social_content_groups_members_check
 check(jsonb_typeof(members)='array' and jsonb_array_length(members) between 2 and 7);
create or replace function public.confirm_social_content_group(p_org uuid,p_user uuid,p_members jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare m jsonb; meta jsonb; account text; result uuid;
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
 if (select count(*) from social_content_groups where organization_id=p_org)>=1000 then raise exception 'group limit'; end if;
 if exists(select 1 from social_content_groups g, jsonb_array_elements(g.members) old, jsonb_array_elements(p_members) new
  where g.organization_id=p_org and old->>'network'=new->>'network' and old->>'accountId'=new->>'accountId' and old->>'id'=new->>'id') then raise exception 'already grouped'; end if;
 insert into social_content_groups(organization_id,created_by,members) values(p_org,p_user,p_members) returning id into result;
 return result;
end $$;
commit;
