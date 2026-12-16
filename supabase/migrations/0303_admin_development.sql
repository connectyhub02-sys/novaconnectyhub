-- Internal API administration runs through authenticated platform handlers with service_role.
-- Existing project IDs, hashes, webhook signing material and scopes remain unchanged.
alter table public.voice_projects add column if not exists mcp_enabled boolean not null default true;
revoke execute on function public.create_ai_project_with_key(uuid,text,text,text),
 public.create_ai_project_with_model_key(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_ai_project_with_key(uuid,text,text,text),
 public.create_ai_project_with_model_key(uuid,text,text,text,text) to service_role;
revoke all privileges on table
 public.connectyhub_api_clients, public.connectyhub_api_keys, public.connectyhub_api_idempotency_keys,
 public.connectyhub_webhook_deliveries, public.connectyhub_webhook_endpoints,
 public.connectyhub_official_api_projects, public.connectyhub_official_api_grants,
 public.connectyhub_meta_api_settings, public.connectyhub_meta_api_global,
 public.connectyhub_mcp_settings, public.connectyhub_mcp_calls,
 public.intelligence_api_keys, public.voice_api_keys, public.voice_projects,
 public.ai_projects, public.ai_api_keys
 from public,anon,authenticated;
notify pgrst,'reload schema';
