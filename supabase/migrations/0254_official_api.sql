-- Official API grants are explicit per API project; old QR keys gain no scopes.
create table public.connectyhub_official_api_projects (
 client_id uuid primary key references public.connectyhub_api_clients(id) on delete cascade,
 enabled boolean not null default true,
 monthly_limit integer not null default 1000 check (monthly_limit between 0 and 10000000),
 per_minute integer not null default 60 check (per_minute between 1 and 1000),
 updated_at timestamptz not null default now()
);
create table public.connectyhub_official_api_grants (
 client_id uuid not null references public.connectyhub_official_api_projects(client_id) on delete cascade,
 phone_number_id text not null,
 primary key(client_id,phone_number_id)
);
create table public.connectyhub_official_api_operations (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.connectyhub_api_clients(id) on delete cascade,
 api_key_id uuid references public.connectyhub_api_keys(id) on delete set null,
 organization_id uuid not null references public.organizations(id),
 phone_number_id text not null,
 operation text not null,
 idempotency_key text not null,
 request_hash text not null,
 recipient_hash text,
 status text not null default 'processing',
 result jsonb,
 created_at timestamptz not null default now(),
 unique(client_id,operation,idempotency_key)
);
create index on public.connectyhub_official_api_operations(client_id,created_at);
alter table public.connectyhub_webhook_deliveries add column official_next_attempt_at timestamptz not null default now();
create function public.claim_official_api_operation(p_client uuid,p_key uuid,p_org uuid,p_phone text,p_operation text,p_idempotency text,p_hash text,p_recipient_hash text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare cfg public.connectyhub_official_api_projects; prior public.connectyhub_official_api_operations; op public.connectyhub_official_api_operations;
begin
 select * into cfg from connectyhub_official_api_projects where client_id=p_client for update;
 if not found or not cfg.enabled then raise exception 'official_api_disabled'; end if;
 if not exists(select 1 from connectyhub_api_clients where id=p_client and organization_id=p_org and status='active')
 or not exists(select 1 from connectyhub_api_keys where id=p_key and client_id=p_client and organization_id=p_org and status='active' and (expires_at is null or expires_at>now()))
 or not exists(select 1 from connectyhub_official_api_grants g join meta_whatsapp_connections c on c.phone_number_id=g.phone_number_id where g.client_id=p_client and g.phone_number_id=p_phone and c.organization_id=p_org and c.status='connected') then raise exception 'official_api_access_denied'; end if;
 select * into prior from connectyhub_official_api_operations where client_id=p_client and operation=p_operation and idempotency_key=p_idempotency;
 if found then
  if prior.request_hash<>p_hash then raise exception 'idempotency_conflict'; end if;
  return to_jsonb(prior)||'{"replay":true}'::jsonb;
 end if;
 if (select count(*) from connectyhub_official_api_operations where client_id=p_client and created_at>now()-interval '1 minute')>=cfg.per_minute then raise exception 'rate_limited'; end if;
 if p_operation='authentication/messages' and (p_recipient_hash is null or (select count(*) from connectyhub_official_api_operations where client_id=p_client and operation=p_operation and recipient_hash=p_recipient_hash and created_at>now()-interval '10 minutes')>=5) then raise exception 'rate_limited'; end if;
 if p_operation in ('messages','authentication/messages') and (select count(*) from connectyhub_official_api_operations where client_id=p_client and operation in ('messages','authentication/messages') and created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')>=cfg.monthly_limit then raise exception 'monthly_limit'; end if;
 insert into connectyhub_official_api_operations(client_id,api_key_id,organization_id,phone_number_id,operation,idempotency_key,request_hash,recipient_hash) values(p_client,p_key,p_org,p_phone,p_operation,p_idempotency,p_hash,p_recipient_hash) returning * into op;
 return to_jsonb(op)||'{"replay":false}'::jsonb;
end $$;

-- Durable receipts enter the same webhook delivery history, in the message transaction.
create function public.queue_official_api_receipt() returns trigger language plpgsql security definer set search_path=public as $$
declare op public.connectyhub_official_api_operations; event_name text; event_id text;
begin
 if new.direction='inbound' and new.status='received' then
  if tg_op='UPDATE' then return new; end if;
  insert into connectyhub_webhook_deliveries(endpoint_id,client_id,organization_id,event_type,target_url,payload)
  select e.id,e.client_id,new.organization_id,'whatsapp.message.received',e.url,jsonb_build_object('event_id',new.id::text||':received','event','whatsapp.message.received','project_id',e.client_id,'occurred_at',now(),'data',jsonb_build_object('id',new.id,'connection_id',new.phone_number_id,'from',new.phone,'type',new.message_type,'text',new.text_content))
  from connectyhub_webhook_endpoints e join connectyhub_official_api_projects p on p.client_id=e.client_id and p.enabled
  join connectyhub_official_api_grants g on g.client_id=e.client_id and g.phone_number_id=new.phone_number_id
  where e.organization_id=new.organization_id and e.status='active' and (e.events @> array['whatsapp.message.received'] or e.events @> array['whatsapp.*']) on conflict do nothing;
  return new;
 end if;
 if new.direction<>'outbound' or new.status not in ('accepted','sent','delivered','read','failed','uncertain') then return new; end if;
 if tg_op='UPDATE' and old.status=new.status then return new; end if;
 select * into op from connectyhub_official_api_operations where id=new.request_key and organization_id=new.organization_id and phone_number_id=new.phone_number_id;
 if not found then return new; end if;
 event_name:='whatsapp.message.'||new.status; event_id:=op.id::text||':'||new.status;
 insert into connectyhub_webhook_deliveries(endpoint_id,client_id,organization_id,event_type,target_url,payload)
 select e.id,op.client_id,op.organization_id,event_name,e.url,jsonb_build_object('event_id',event_id,'event',event_name,'project_id',op.client_id,'occurred_at',now(),'data',jsonb_build_object('id',op.id,'connection_id',new.phone_number_id,'status',new.status))
 from connectyhub_webhook_endpoints e where e.client_id=op.client_id and e.organization_id=op.organization_id and e.status='active' and (e.events @> array[event_name] or e.events @> array['whatsapp.*'])
 on conflict do nothing;
 return new;
end $$;
create unique index official_api_receipt_delivery_once on public.connectyhub_webhook_deliveries(endpoint_id,(payload->>'event_id')) where event_type like 'whatsapp.%';
create trigger official_api_receipt after insert or update of status on public.meta_whatsapp_messages for each row execute function public.queue_official_api_receipt();

alter table public.connectyhub_official_api_projects enable row level security;
alter table public.connectyhub_official_api_grants enable row level security;
alter table public.connectyhub_official_api_operations enable row level security;
revoke all on public.connectyhub_official_api_projects,public.connectyhub_official_api_grants,public.connectyhub_official_api_operations from public,anon,authenticated;
grant all on public.connectyhub_official_api_projects,public.connectyhub_official_api_grants,public.connectyhub_official_api_operations to service_role;
revoke all on function public.claim_official_api_operation(uuid,uuid,uuid,text,text,text,text,text),public.queue_official_api_receipt() from public,anon,authenticated;
grant execute on function public.claim_official_api_operation(uuid,uuid,uuid,text,text,text,text,text) to service_role;
