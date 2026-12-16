-- Public Meta API (pages, Instagram, ads, leads): one guard for every family beyond the WhatsApp
-- official API. Reuses the official API project switch and limits, so a project has a single
-- per-minute budget across WhatsApp and the other Meta families: all customers share the
-- ConnectyHub app limits at Meta, and one project must not exhaust them.
create table public.connectyhub_meta_api_operations (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.connectyhub_api_clients(id) on delete cascade,
 api_key_id uuid references public.connectyhub_api_keys(id) on delete set null,
 organization_id uuid not null references public.organizations(id),
 family text not null check (family ~ '^[a-z_]{3,40}$'),
 operation text not null check (length(operation) between 3 and 120),
 asset_id text check (asset_id is null or asset_id ~ '^[A-Za-z0-9_]{1,64}$'),
 is_write boolean not null,
 idempotency_key text,
 request_hash text,
 status text not null default 'processing' check (status in ('processing','succeeded','failed','uncertain')),
 result jsonb,
 created_at timestamptz not null default now(),
 check (not is_write or (idempotency_key is not null and request_hash is not null))
);
create unique index connectyhub_meta_api_operations_idempotency on public.connectyhub_meta_api_operations(client_id,operation,idempotency_key) where idempotency_key is not null;
create index connectyhub_meta_api_operations_recent on public.connectyhub_meta_api_operations(client_id,created_at);

create function public.claim_meta_api_operation(p_client uuid,p_key uuid,p_org uuid,p_family text,p_operation text,p_asset text,p_write boolean,p_idempotency text default null,p_hash text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare cfg public.connectyhub_official_api_projects; prior public.connectyhub_meta_api_operations; op public.connectyhub_meta_api_operations; recent integer;
begin
 select * into cfg from connectyhub_official_api_projects where client_id=p_client for update;
 if not found or not cfg.enabled then raise exception 'official_api_disabled'; end if;
 if not exists(select 1 from connectyhub_api_clients where id=p_client and organization_id=p_org and status='active')
 or not exists(select 1 from connectyhub_api_keys where id=p_key and client_id=p_client and organization_id=p_org and status='active' and (expires_at is null or expires_at>now()))
 then raise exception 'access_denied'; end if;
 if p_write then
  if p_idempotency is null or p_hash is null then raise exception 'idempotency_required'; end if;
  select * into prior from connectyhub_meta_api_operations where client_id=p_client and operation=p_operation and idempotency_key=p_idempotency;
  if found then
   if prior.request_hash<>p_hash then raise exception 'idempotency_conflict'; end if;
   -- A write that certainly failed may run again under the same key; an uncertain one never does.
   if prior.status='failed' then
    update connectyhub_meta_api_operations set status='processing',result=null,api_key_id=p_key,created_at=now() where id=prior.id returning * into op;
    return to_jsonb(op)||'{"replay":false}'::jsonb;
   end if;
   return to_jsonb(prior)||'{"replay":true}'::jsonb;
  end if;
 end if;
 select (select count(*) from connectyhub_meta_api_operations where client_id=p_client and created_at>now()-interval '1 minute')
      + (select count(*) from connectyhub_official_api_operations where client_id=p_client and created_at>now()-interval '1 minute')
   into recent;
 if recent>=cfg.per_minute then raise exception 'rate_limited'; end if;
 if p_write and (select count(*) from connectyhub_meta_api_operations where client_id=p_client and is_write and created_at>=date_trunc('month',now()))>=cfg.monthly_limit then raise exception 'monthly_limit'; end if;
 insert into connectyhub_meta_api_operations(client_id,api_key_id,organization_id,family,operation,asset_id,is_write,idempotency_key,request_hash,status)
 values(p_client,p_key,p_org,p_family,p_operation,p_asset,p_write,case when p_write then p_idempotency end,case when p_write then p_hash end,case when p_write then 'processing' else 'succeeded' end)
 returning * into op;
 return to_jsonb(op)||'{"replay":false}'::jsonb;
end $$;

create function public.finish_meta_api_operation(p_client uuid,p_id uuid,p_status text,p_result jsonb)
returns void language plpgsql security definer set search_path=public as $$
begin
 if p_status not in ('succeeded','failed','uncertain') then raise exception 'invalid_status'; end if;
 update connectyhub_meta_api_operations set status=p_status,result=p_result where id=p_id and client_id=p_client and status='processing';
end $$;

alter table public.connectyhub_meta_api_operations enable row level security;
revoke all on public.connectyhub_meta_api_operations from public,anon,authenticated;
grant all on public.connectyhub_meta_api_operations to service_role;
revoke all on function public.claim_meta_api_operation(uuid,uuid,uuid,text,text,text,boolean,text,text),public.finish_meta_api_operation(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.claim_meta_api_operation(uuid,uuid,uuid,text,text,text,boolean,text,text),public.finish_meta_api_operation(uuid,uuid,text,jsonb) to service_role;
