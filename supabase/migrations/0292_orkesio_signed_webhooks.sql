-- Orkesio (formerly uazapi) signed webhooks, one per WhatsApp number, running beside the
-- legacy v1 webhook. The signing secret is stored encrypted with the credential key.
-- Receipts keep each event id for a day so a repeated delivery is ignored.

create table if not exists public.orkesio_webhooks (
  whatsapp_instance_id uuid primary key references public.whatsapp_instances(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider_webhook_id text not null,
  url text not null,
  events text[] not null default '{}',
  secret_encrypted text not null,
  health jsonb,
  last_event_at timestamptz,
  last_event_type text,
  events_received bigint not null default 0,
  signature_failures bigint not null default 0,
  last_signature_failure_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orkesio_webhook_receipts (
  event_id text primary key,
  whatsapp_instance_id uuid not null,
  event_type text not null,
  received_at timestamptz not null default now()
);
create index if not exists orkesio_webhook_receipts_received_idx on public.orkesio_webhook_receipts (received_at);

alter table public.orkesio_webhooks enable row level security;
alter table public.orkesio_webhook_receipts enable row level security;
revoke all on public.orkesio_webhooks from anon, authenticated;
revoke all on public.orkesio_webhook_receipts from anon, authenticated;

-- Records one verified delivery: true when it is new, false when the event id was already seen.
create or replace function public.record_orkesio_webhook_event(p_event_id text, p_instance uuid, p_type text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new boolean;
begin
  insert into public.orkesio_webhook_receipts (event_id, whatsapp_instance_id, event_type)
  values (p_event_id, p_instance, p_type)
  on conflict (event_id) do nothing;
  v_new := found;
  update public.orkesio_webhooks
     set last_event_at = now(), last_event_type = p_type,
         events_received = events_received + case when v_new then 1 else 0 end,
         updated_at = now()
   where whatsapp_instance_id = p_instance;
  return v_new;
end;
$$;

revoke all on function public.record_orkesio_webhook_event(text, uuid, text) from public, anon, authenticated;
grant execute on function public.record_orkesio_webhook_event(text, uuid, text) to service_role;
