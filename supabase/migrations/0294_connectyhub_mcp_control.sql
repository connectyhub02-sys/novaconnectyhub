-- ConnectyHub MCP (WhatsApp): platform switch and a log of every MCP call, so the admin
-- controls and sees what enters through MCP like it does for the API and the panel.
-- Per-client blocking lives in connectyhub_api_clients.metadata.mcp_disabled.

create table if not exists public.connectyhub_mcp_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into public.connectyhub_mcp_settings (id, enabled) values (true, true) on conflict (id) do nothing;

create table if not exists public.connectyhub_mcp_calls (
  id bigint generated always as identity primary key,
  client_id uuid not null,
  organization_id uuid not null,
  api_key_id uuid,
  method text not null,
  tool text,
  ok boolean not null,
  error text,
  duration_ms integer,
  created_at timestamptz not null default now()
);
create index if not exists connectyhub_mcp_calls_created_idx on public.connectyhub_mcp_calls (created_at desc);
create index if not exists connectyhub_mcp_calls_client_idx on public.connectyhub_mcp_calls (client_id, created_at desc);

alter table public.connectyhub_mcp_settings enable row level security;
alter table public.connectyhub_mcp_calls enable row level security;
revoke all on public.connectyhub_mcp_settings from anon, authenticated;
revoke all on public.connectyhub_mcp_calls from anon, authenticated;
