begin;

create table public.social_insight_cache (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 network text not null check(network in ('facebook','instagram','youtube','tiktok')),
 account_id text not null,
 external_id text not null,
 connection_id uuid references public.social_connections(id) on delete cascade,
 integration_id uuid references public.organization_integrations(id) on delete cascade,
 authorization_version timestamptz not null,
 insight jsonb not null,
 detailed boolean not null default false,
 collected_at timestamptz not null default now(),
 next_sync_at timestamptz not null default now()+interval '1 hour',
 expires_at timestamptz not null default now()+interval '30 days',
 unique(organization_id,network,account_id,external_id),
 check((network in ('youtube','tiktok') and connection_id is not null and integration_id is null)
    or (network in ('facebook','instagram') and connection_id is null and integration_id is not null))
);
create index social_insight_cache_due on public.social_insight_cache(next_sync_at);
create table public.social_insight_observations (
 source_id uuid not null references public.social_insight_cache(id) on delete cascade,
 observed_at timestamptz not null,
 metrics jsonb not null,
 primary key(source_id,observed_at)
);
alter table public.social_insight_cache enable row level security;
alter table public.social_insight_observations enable row level security;
revoke all on public.social_insight_cache, public.social_insight_observations from anon,authenticated;
grant all on public.social_insight_cache, public.social_insight_observations to service_role;

-- Serialize writes against disconnect and account changes. Late workers cannot
-- resurrect erased data, even if the same account is reconnected afterwards.
create function public.save_social_insight(p_org uuid,p_network text,p_account text,p_external text,
 p_connection uuid,p_integration uuid,p_version timestamptz,p_insight jsonb,p_detailed boolean)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_source_id uuid; current_account text; meta jsonb;
begin
 if p_network in ('youtube','tiktok') then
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
revoke all on function public.save_social_insight(uuid,text,text,text,uuid,uuid,timestamptz,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.save_social_insight(uuid,text,text,text,uuid,uuid,timestamptz,jsonb,boolean) to service_role;

create function public.clear_changed_social_insights() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_table_name='social_connections' then
  if new.selected_account_id is distinct from old.selected_account_id or new.scopes is distinct from old.scopes or new.status not in ('connected','checking') then
   delete from public.social_insight_cache where connection_id=new.id;
  end if;
 else
  if new.status <> 'connected' or new.scopes is distinct from old.scopes
   or (new.metadata ? 'selected_facebook_page_id') is distinct from (old.metadata ? 'selected_facebook_page_id')
   or (new.metadata ? 'selected_instagram_business_id') is distinct from (old.metadata ? 'selected_instagram_business_id')
   or (new.metadata->>'selected_facebook_page_id') is distinct from (old.metadata->>'selected_facebook_page_id')
   or (new.metadata->>'selected_instagram_business_id') is distinct from (old.metadata->>'selected_instagram_business_id')
   or (new.metadata->>'facebook_page_id') is distinct from (old.metadata->>'facebook_page_id')
   or (new.metadata->>'instagram_business_id') is distinct from (old.metadata->>'instagram_business_id') then
    delete from public.social_insight_cache where integration_id=new.id;
  end if;
 end if;
 return new;
end $$;
create trigger clear_social_insights_after_change after update on public.social_connections for each row execute function public.clear_changed_social_insights();
create trigger clear_meta_insights_after_change after update on public.organization_integrations for each row execute function public.clear_changed_social_insights();
revoke all on function public.clear_changed_social_insights() from public,anon,authenticated;
commit;
