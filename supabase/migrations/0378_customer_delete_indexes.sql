-- Deleting a customer makes Postgres look for its rows in every linked table. Without these
-- indexes each lookup reads the whole table (webhook deliveries alone is 1.5 GB) and passes the
-- 8 s limit. Built concurrently: run outside a transaction.
create index concurrently if not exists webhook_deliveries_organization_idx on public.connectyhub_webhook_deliveries (organization_id);
create index concurrently if not exists webhook_deliveries_instance_idx on public.connectyhub_webhook_deliveries (whatsapp_instance_id);
create index concurrently if not exists webhook_deliveries_event_idx on public.connectyhub_webhook_deliveries (webhook_event_id);
create index concurrently if not exists api_usage_events_instance_idx on public.connectyhub_api_usage_events (whatsapp_instance_id);
create index concurrently if not exists ai_requests_usage_event_idx on public.ai_requests (usage_event_id);
create index concurrently if not exists conversation_messages_lead_idx on public.conversation_messages (lead_id);
create index concurrently if not exists conversation_messages_instance_idx on public.conversation_messages (whatsapp_instance_id);
create index concurrently if not exists lead_message_archive_lead_idx on public.lead_message_archive (lead_id);
create index concurrently if not exists lead_record_archive_lead_idx on public.lead_record_archive (lead_id);
create index concurrently if not exists usage_events_user_idx on public.usage_events (user_id);
create index concurrently if not exists usage_events_agent_run_idx on public.usage_events (agent_run_id);
create index concurrently if not exists credit_transactions_usage_event_idx on public.credit_transactions (usage_event_id);
create index concurrently if not exists credit_transactions_wallet_idx on public.credit_transactions (wallet_id);
create index concurrently if not exists whatsapp_outbound_operations_lead_idx on public.whatsapp_outbound_operations (lead_id);
create index concurrently if not exists whatsapp_outbound_operations_org_idx on public.whatsapp_outbound_operations (organization_id);
create index concurrently if not exists conversations_lead_idx on public.conversations (lead_id);
create index concurrently if not exists conversations_instance_idx on public.conversations (whatsapp_instance_id);
create index concurrently if not exists lead_files_conversation_idx on public.lead_files (conversation_id);
create index concurrently if not exists lead_files_message_idx on public.lead_files (message_id);
create index concurrently if not exists lead_files_archive_idx on public.lead_files (archive_id);
