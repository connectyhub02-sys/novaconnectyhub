-- WhatsApp conversion events (Conversions API for Business Messaging) and Meta catalogs.
-- Both stay dormant until Meta grants whatsapp_business_manage_events / catalog_management:
-- nothing is sent while a company has not enabled measurement or linked a catalog.

-- Click-to-WhatsApp ad clicks seen in inbound messages. ctwa_clid is a personal identifier:
-- kept only for attribution and purged after 30 days.
create table public.meta_whatsapp_ad_clicks (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 phone_number_id text not null,
 phone text not null,
 ctwa_clid text not null check (length(ctwa_clid) between 1 and 500),
 source_id text,
 source_type text,
 source_url text,
 headline text,
 clicked_at timestamptz not null,
 created_at timestamptz not null default now(),
 unique (phone_number_id, ctwa_clid)
);
create index meta_whatsapp_ad_clicks_lookup on public.meta_whatsapp_ad_clicks(organization_id, phone_number_id, phone, clicked_at desc);

-- One Meta dataset per WhatsApp Business Account, created only when the company turns measurement on.
create table public.meta_whatsapp_datasets (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 waba_id text primary key check (waba_id ~ '^\d{5,30}$'),
 dataset_id text check (dataset_id is null or dataset_id ~ '^\d{5,30}$'),
 enabled boolean not null default false,
 updated_by uuid,
 updated_at timestamptz not null default now()
);

create table public.meta_whatsapp_conversion_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 waba_id text not null,
 phone_number_id text not null,
 event_name text not null check (event_name in ('Purchase','LeadSubmitted','InitiateCheckout','AddToCart','ViewContent','OrderCreated','OrderShipped','OrderDelivered','OrderCanceled','OrderReturned','CartAbandoned','QualifiedLead','RatingProvided','ReviewProvided')),
 -- Meta does not deduplicate business messaging events: this key does it before sending.
 event_id text not null check (event_id ~ '^[A-Za-z0-9_.:-]{1,120}$'),
 event_time bigint not null,
 ctwa_clid text,
 phone_hash text check (phone_hash is null or phone_hash ~ '^[0-9a-f]{64}$'),
 custom_data jsonb not null default '{}'::jsonb,
 source text not null check (source in ('api','panel','order')),
 api_client_id uuid references public.connectyhub_api_clients(id) on delete set null,
 status text not null default 'pending' check (status in ('pending','sending','sent','failed','cancelled')),
 attempts integer not null default 0,
 next_attempt_at timestamptz not null default now(),
 error_message text,
 receipt jsonb,
 sent_at timestamptz,
 created_at timestamptz not null default now(),
 check (ctwa_clid is not null or phone_hash is not null),
 unique (organization_id, waba_id, event_name, event_id)
);
create index meta_whatsapp_conversion_events_queue on public.meta_whatsapp_conversion_events(status, next_attempt_at) where status in ('pending','failed','sending');

-- Catalog linked by a company for the API and the panel; items change through Meta batch requests.
create table public.meta_catalog_links (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 catalog_id text not null check (catalog_id ~ '^\d{5,30}$'),
 waba_id text not null,
 name text,
 linked_by uuid,
 linked_at timestamptz not null default now(),
 primary key (organization_id, catalog_id)
);
create table public.meta_catalog_batches (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 catalog_id text not null,
 handle text not null,
 item_count integer not null check (item_count between 1 and 1000),
 status text not null default 'processing' check (status in ('processing','finished','failed')),
 errors jsonb,
 api_client_id uuid references public.connectyhub_api_clients(id) on delete set null,
 created_at timestamptz not null default now(),
 checked_at timestamptz,
 unique (catalog_id, handle)
);

create function public.purge_meta_whatsapp_ad_clicks() returns integer language sql security definer set search_path=public as $$
 with gone as (delete from meta_whatsapp_ad_clicks where clicked_at < now() - interval '30 days' returning 1) select count(*)::integer from gone;
$$;

alter table public.meta_whatsapp_ad_clicks enable row level security;
alter table public.meta_whatsapp_datasets enable row level security;
alter table public.meta_whatsapp_conversion_events enable row level security;
alter table public.meta_catalog_links enable row level security;
alter table public.meta_catalog_batches enable row level security;
revoke all on public.meta_whatsapp_ad_clicks, public.meta_whatsapp_datasets, public.meta_whatsapp_conversion_events, public.meta_catalog_links, public.meta_catalog_batches from public, anon, authenticated;
grant all on public.meta_whatsapp_ad_clicks, public.meta_whatsapp_datasets, public.meta_whatsapp_conversion_events, public.meta_catalog_links, public.meta_catalog_batches to service_role;
revoke all on function public.purge_meta_whatsapp_ad_clicks() from public, anon, authenticated;
grant execute on function public.purge_meta_whatsapp_ad_clicks() to service_role;
