create table public.meta_number_insights_cache (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 phone_number_id text not null,cache_key text not null,payload jsonb,expires_at timestamptz,
 lease_id uuid,lease_until timestamptz,primary key(organization_id,phone_number_id,cache_key)
);
alter table public.meta_number_insights_cache enable row level security;
revoke all on public.meta_number_insights_cache from public,anon,authenticated;
grant all on public.meta_number_insights_cache to service_role;
create function public.claim_meta_number_insights(p_org uuid,p_phone text,p_key text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare c meta_number_insights_cache; lease uuid;
begin
 insert into meta_number_insights_cache(organization_id,phone_number_id,cache_key) values(p_org,p_phone,p_key) on conflict do nothing;
 select * into c from meta_number_insights_cache where organization_id=p_org and phone_number_id=p_phone and cache_key=p_key for update;
 if c.expires_at>now() then return jsonb_build_object('state','fresh','payload',c.payload); end if;
 if c.lease_until>now() then return jsonb_build_object('state','busy','payload',c.payload); end if;
 lease:=gen_random_uuid();
 update meta_number_insights_cache set lease_id=lease,lease_until=now()+interval '90 seconds' where organization_id=p_org and phone_number_id=p_phone and cache_key=p_key;
 return jsonb_build_object('state','refresh','lease',lease);
end $$;
revoke all on function public.claim_meta_number_insights(uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_meta_number_insights(uuid,text,text) to service_role;
