import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callOrkesio, loadOrkesioInbox, OrkesioError } from "./client";

const digitsOf = (value: string | null | undefined) => (value ?? "").split("@")[0].replace(/\D/g, "");
/** Brazilian mobiles appear with and without the ninth digit in WhatsApp. */
export function samePhone(a: string, b: string) {
  const plain = (v: string) => { const d = digitsOf(v); return d.startsWith("55") && d.length === 13 ? d.slice(0, 4) + d.slice(5) : d; };
  return plain(a).length >= 10 && plain(a) === plain(b);
}
/** WhatsApp lists some contacts by a private code instead of the number; then only our own note tells who it is. */
export function findBlocked(blocks: string[], phone: string | null, chatId: string | null, noted: boolean) {
  const found = blocks.find(b => (phone && !b.endsWith("@lid") && samePhone(b, phone)) || (chatId && b === chatId)) ?? null;
  return { found, blocked: Boolean(found) || (noted && blocks.some(b => b.endsWith("@lid"))) };
}
type Lead = { id: string; phone_number: string | null; metadata: Record<string, unknown> | null };

async function contact(client: SupabaseClient, organizationId: string, leadId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(leadId)) throw new Error("Contato inválido.");
  const { data: lead } = await client.from("leads").select("id, phone_number, metadata").eq("id", leadId).eq("organization_id", organizationId).maybeSingle<Lead>();
  if (!lead) throw new Error("Contato não encontrado.");
  const { data: conversation } = await client.from("conversations").select("whatsapp_instance_id, provider_chat_id")
    .eq("organization_id", organizationId).eq("lead_id", lead.id).not("whatsapp_instance_id", "is", null)
    .order("last_message_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle<{ whatsapp_instance_id: string; provider_chat_id: string | null }>();
  if (!conversation) throw new Error("Este contato não conversa por um número de WhatsApp conectado.");
  const chatId = conversation.provider_chat_id?.includes("@") && !conversation.provider_chat_id.endsWith("@g.us") ? conversation.provider_chat_id : null;
  const digits = digitsOf(lead.phone_number);
  const contactId = digits.length >= 10 ? `${digits}@s.whatsapp.net` : chatId;
  if (!contactId) throw new Error("Não há número para bloquear neste contato.");
  const inbox = await loadOrkesioInbox(client, conversation.whatsapp_instance_id, organizationId);
  const { blocks = [] } = await callOrkesio<{ blocks?: string[] }>(inbox, { path: "/blocks" });
  return { lead, inbox, contactId, ...findBlocked(blocks, lead.phone_number, chatId, Boolean(lead.metadata?.whatsapp_blocked_at)) };
}
const note = (client: SupabaseClient, organizationId: string, lead: Lead, blocked: boolean, by: string | null) => client.from("leads").update({
  metadata: { ...(lead.metadata ?? {}), whatsapp_blocked_at: blocked ? new Date().toISOString() : null, whatsapp_blocked_by: blocked ? by : null },
}).eq("id", lead.id).eq("organization_id", organizationId);

export function blockFailure(error: unknown) {
  if (error instanceof OrkesioError && (error.code === "inbox_not_connected" || error.code === "disconnected")) return "O número está desconectado. Conecte o WhatsApp e tente de novo.";
  return error instanceof Error ? error.message : "Não foi possível concluir agora.";
}
/** Reads WhatsApp itself: the contact may have been blocked on the phone. */
export async function leadBlocked(client: SupabaseClient, organizationId: string, leadId: string) {
  return (await contact(client, organizationId, leadId)).blocked;
}
/** Blocks or releases the contact on the number that talks to them. The history of the conversation stays. */
export async function setLeadBlocked(client: SupabaseClient, organizationId: string, leadId: string, blocked: boolean, by: string | null) {
  const c = await contact(client, organizationId, leadId);
  if (blocked && !c.found) await callOrkesio(c.inbox, { method: "PUT", path: "/blocks", body: { contact_id: c.contactId } });
  if (!blocked && c.blocked) await callOrkesio(c.inbox, { method: "DELETE", path: `/blocks/${encodeURIComponent(c.found ?? c.contactId)}` });
  const saved = await note(client, organizationId, c.lead, blocked, by);
  if (saved.error) console.error("lead block note", saved.error.message);
  return blocked;
}
/** A change made in the blocked list shows up on the conversation button too. */
export async function noteBlockedPhone(client: SupabaseClient, organizationId: string, contactId: string, blocked: boolean, by: string | null) {
  const digits = digitsOf(contactId);
  if (contactId.endsWith("@lid") || digits.length < 10) return;
  const { data } = await client.from("leads").select("id, phone_number, metadata").eq("organization_id", organizationId).like("phone_number", `%${digits.slice(-8)}`).limit(20).returns<Lead[]>();
  await Promise.all((data ?? []).filter(l => l.phone_number && samePhone(l.phone_number, contactId)).map(l => note(client, organizationId, l, blocked, by)));
}
