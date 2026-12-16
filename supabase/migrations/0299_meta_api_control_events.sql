-- Meta API: admin control per API project, hosted connection links and Meta events for client webhooks.

-- Admin control. A missing row means "defaults": every family the app has approved, no ads spend.
create table public.connectyhub_meta_api_settings (
 client_id uuid primary key references public.connectyhub_api_clients(id) on delete cascade,
 disabled_families text[] not null default '{}',
 -- Daily budget ceiling (BRL) a key may set on an ad set or campaign; null blocks every budget change.
 ads_daily_budget_cap_brl numeric(12,2) check (ads_daily_budget_cap_brl is null or ads_daily_budget_cap_brl between 1 and 1000000),
 note text check (note is null or length(note)<=500),
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);

-- Global switch for every Meta route beyond the WhatsApp official API.
create table public.connectyhub_meta_api_global (
 id boolean primary key default true check (id),
 enabled boolean not null default true,
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
insert into public.connectyhub_meta_api_global(id,enabled) values(true,true);

-- Hosted connection links: the company opens it, signs in and authorizes on Meta.
create table public.connectyhub_meta_onboarding_sessions (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.connectyhub_api_clients(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 api_key_id uuid references public.connectyhub_api_keys(id) on delete set null,
 kind text not null check (kind in ('meta_assets','whatsapp')),
 token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
 return_url text check (return_url is null or (return_url ~ '^https://' and length(return_url)<=2000)),
 status text not null default 'pending' check (status in ('pending','opened','completed','expired','cancelled')),
 baseline_at timestamptz not null default now(),
 opened_at timestamptz,
 completed_at timestamptz,
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index on public.connectyhub_meta_onboarding_sessions(client_id,created_at desc);

-- Meta events for client webhooks: same delivery history as the other events, once per endpoint and event.
create unique index meta_api_delivery_once on public.connectyhub_webhook_deliveries(endpoint_id,(payload->>'event_id')) where event_type like 'meta.%';

create function public.queue_meta_api_event(p_org uuid,p_family text,p_event text,p_event_id text,p_data jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not coalesce((select enabled from connectyhub_meta_api_global where id),true) then return; end if;
 -- Callers are triggers on messages, leads and posts: a webhook problem must never block those writes.
 begin
 insert into connectyhub_webhook_deliveries(endpoint_id,client_id,organization_id,event_type,target_url,payload)
 select e.id,e.client_id,p_org,p_event,e.url,jsonb_build_object('event_id',p_event_id,'event',p_event,'project_id',e.client_id,'occurred_at',now(),'data',p_data)
 from connectyhub_webhook_endpoints e
 join connectyhub_api_clients c on c.id=e.client_id and c.status='active'
 left join connectyhub_meta_api_settings s on s.client_id=e.client_id
 where e.organization_id=p_org and e.status='active'
  and (e.events @> array[p_event] or e.events @> array['meta.*'])
  and not (coalesce(s.disabled_families,'{}') @> array[p_family])
 on conflict do nothing;
 exception when others then
  raise warning 'queue_meta_api_event % failed: %', p_event, sqlerrm;
 end;
end $$;

create function public.meta_api_message_event() returns trigger language plpgsql security definer set search_path=public as $$
declare c public.conversations;
begin
 if new.provider<>'meta' or new.direction<>'inbound' then return new; end if;
 select * into c from conversations where id=new.conversation_id and organization_id=new.organization_id;
 if not found or c.channel not in ('instagram_direct','facebook_messenger','instagram_comments','facebook_comments') then return new; end if;
 perform queue_meta_api_event(new.organization_id,
  case when c.channel like '%_comments' then 'comments' else 'inbox' end,
  case when c.channel like '%_comments' then 'meta.comment.received' else 'meta.message.received' end,
  new.id::text||':received',
  jsonb_build_object('id',new.id,'conversation_id',c.id,'channel',c.channel,'text',new.text_content,'type',new.message_type,'occurred_at',new.occurred_at,
   'post_id',c.metadata->>'source_post_id','from',jsonb_build_object('id',c.metadata->>'external_user_id','username',c.metadata->>'external_username')));
 return new;
end $$;
create trigger meta_api_message_event after insert on public.conversation_messages for each row execute function public.meta_api_message_event();

create function public.meta_api_lead_event() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status<>'imported' or (tg_op='UPDATE' and old.status='imported') then return new; end if;
 perform queue_meta_api_event(new.organization_id,'lead_ads','meta.lead.received',new.id::text||':imported',
  jsonb_build_object('id',new.id,'leadgen_id',new.leadgen_id,'form_id',new.form_id,'page_id',new.page_id,'lead_id',new.lead_id));
 return new;
end $$;
create trigger meta_api_lead_event after insert or update of status on public.meta_lead_deliveries for each row execute function public.meta_api_lead_event();

create function public.meta_api_publish_event() returns trigger language plpgsql security definer set search_path=public as $$
declare state text; previous text;
begin
 if new.content_type<>'meta_organic_post' or new.organization_id is null then return new; end if;
 state:=case when new.status::text='published' then 'published' when new.metadata->>'publish_status'='failed' then 'failed' else null end;
 if state is null then return new; end if;
 if tg_op='UPDATE' then
  previous:=case when old.status::text='published' then 'published' when old.metadata->>'publish_status'='failed' and old.metadata->>'publish_attempt_count' is not distinct from new.metadata->>'publish_attempt_count' then 'failed' else null end;
  if previous=state then return new; end if;
 end if;
 perform queue_meta_api_event(new.organization_id,'publishing','meta.publish.'||state,
  new.id::text||':'||state||':'||coalesce(new.metadata->>'publish_attempt_count','0'),
  jsonb_build_object('id',new.id,'status',state,'published_at',new.published_at,'scheduled_for',new.scheduled_for,
   'surfaces',new.metadata->'surfaces','error',case when state='failed' then new.metadata->>'publish_error' end));
 return new;
end $$;
create trigger meta_api_publish_event after insert or update of status,metadata on public.content_pipeline_items for each row execute function public.meta_api_publish_event();

alter table public.connectyhub_meta_api_settings enable row level security;
alter table public.connectyhub_meta_api_global enable row level security;
alter table public.connectyhub_meta_onboarding_sessions enable row level security;
revoke all on public.connectyhub_meta_api_settings,public.connectyhub_meta_api_global,public.connectyhub_meta_onboarding_sessions from public,anon,authenticated;
revoke all on function public.queue_meta_api_event(uuid,text,text,text,jsonb) from public,anon,authenticated;
grant all on public.connectyhub_meta_api_settings,public.connectyhub_meta_api_global,public.connectyhub_meta_onboarding_sessions to service_role;
grant execute on function public.queue_meta_api_event(uuid,text,text,text,jsonb) to service_role;
