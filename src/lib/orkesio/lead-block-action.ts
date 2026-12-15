"use server";

import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { callOrkesio, loadOrkesioInbox } from "./client";
import { OrkesioError } from "./errors";

/**
 * "Bloquear no WhatsApp" in Atendimento: blocks the lead on the number that talks to them
 * (scam, spam, abuse). The conversation history stays; unblocking is in WhatsApp Business > Bloqueados.
 */
export async function blockLeadOnWhatsapp(leadId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const workspace = await getCurrentWorkspace();
  const organizationId = workspace?.organization?.id;
  if (!organizationId) return { ok: false, error: "Entre de novo no painel." };
  if (!/^[0-9a-f-]{36}$/i.test(leadId)) return { ok: false, error: "Contato inválido." };
  const client = createServiceClient();
  const { data: lead } = await client.from("leads").select("id, phone_number, metadata")
    .eq("id", leadId).eq("organization_id", organizationId)
    .maybeSingle<{ id: string; phone_number: string | null; metadata: Record<string, unknown> | null }>();
  if (!lead) return { ok: false, error: "Contato não encontrado." };
  const { data: conversation } = await client.from("conversations").select("whatsapp_instance_id, provider_chat_id")
    .eq("organization_id", organizationId).eq("lead_id", lead.id).not("whatsapp_instance_id", "is", null)
    .order("last_message_at", { ascending: false, nullsFirst: false }).limit(1)
    .maybeSingle<{ whatsapp_instance_id: string; provider_chat_id: string | null }>();
  if (!conversation) return { ok: false, error: "Este contato não conversa por um número de WhatsApp conectado." };
  const digits = lead.phone_number?.replace(/\D/g, "") ?? "";
  const chatId = conversation.provider_chat_id?.includes("@") && !conversation.provider_chat_id.endsWith("@g.us") ? conversation.provider_chat_id : null;
  const contactId = digits.length >= 10 ? `${digits}@s.whatsapp.net` : chatId;
  if (!contactId) return { ok: false, error: "Não há número para bloquear neste contato." };
  try {
    const inbox = await loadOrkesioInbox(client, conversation.whatsapp_instance_id, organizationId);
    await callOrkesio(inbox, { method: "PUT", path: "/blocks", body: { contact_id: contactId } });
  } catch (error) {
    if (error instanceof OrkesioError && (error.code === "inbox_not_connected" || error.code === "disconnected")) {
      return { ok: false, error: "O número está desconectado. Conecte o WhatsApp e tente de novo." };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Não foi possível bloquear agora." };
  }
  await client.from("leads").update({
    metadata: { ...(lead.metadata ?? {}), whatsapp_blocked_at: new Date().toISOString(), whatsapp_blocked_by: workspace?.user?.id ?? null },
  }).eq("id", lead.id).eq("organization_id", organizationId);
  return { ok: true };
}
