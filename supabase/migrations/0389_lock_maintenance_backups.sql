-- Cópias antigas de manutenção estavam legíveis pela chave pública da API.
-- Fecha o acesso sem apagar nenhum registro.
do $$
declare t text;
begin
  foreach t in array array['backup_0172_conversation_messages','_backup_agent_metadata_20260930','backup_0174_whatsapp_group_invites'] loop
    if to_regclass('public.' || quote_ident(t)) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on table public.%I from public, anon, authenticated', t);
    end if;
  end loop;
end $$;
