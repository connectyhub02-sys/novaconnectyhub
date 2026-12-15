import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { callOrkesio, loadOrkesioInbox } from "./client";

/** A name worth writing in someone's phone book: letters, not a phone number or an emoji-only nickname. */
export function agendaNameFor(displayName: string | null | undefined) {
  const name = (displayName ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 60) return null;
  if (!/\p{L}{2,}/u.test(name)) return null;
  if (/^\+?[\d\s().-]+$/.test(name)) return null;
  return name;
}

/**
 * When a lead becomes a customer (paid order), saves them in the phone book of the WhatsApp
 * that talks to them, so the owner sees a name instead of a number. Contacts the owner already
 * saved are never renamed. Runs once per lead.
 */
export async function saveCustomerToPhoneAgenda(client: SupabaseClient, input: { organizationId: string; leadId: string }) {
  const { data: lead } = await client
    .from("leads")
    .select("id, phone_number, display_name, metadata")
    .eq("id", input.leadId)
    .eq("organization_id", input.organizationId)
    .maybeSingle<{ id: string; phone_number: string | null; display_name: string | null; metadata: Record<string, unknown> | null }>();
  const digits = lead?.phone_number?.replace(/\D/g, "") ?? "";
  const metadata = lead?.metadata ?? {};
  if (!lead || digits.length < 10 || metadata.whatsapp_agenda_saved_at) return { status: "skipped" as const };
  const name = agendaNameFor(lead.display_name);
  if (!name) return { status: "skipped" as const, reason: "no_name" };

  const { data: conversation } = await client
    .from("conversations")
    .select("whatsapp_instance_id")
    .eq("organization_id", input.organizationId)
    .eq("lead_id", lead.id)
    .not("whatsapp_instance_id", "is", null)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle<{ whatsapp_instance_id: string }>();
  if (!conversation) return { status: "skipped" as const, reason: "no_conversation" };

  const inbox = await loadOrkesioInbox(client, conversation.whatsapp_instance_id, input.organizationId);
  const details = await callOrkesio<Record<string, unknown>>(inbox, { method: "POST", path: "/chat/details", body: { number: digits, preview: true } });
  const saved = typeof details?.wa_contactName === "string" && details.wa_contactName.trim();
  const mark = async (outcome: string) => client.from("leads").update({
    metadata: { ...metadata, whatsapp_agenda_saved_at: new Date().toISOString(), whatsapp_agenda_outcome: outcome },
  }).eq("id", lead.id);
  if (saved) {
    await mark("already_saved");
    return { status: "already_saved" as const };
  }
  await callOrkesio(inbox, { method: "PUT", path: "/contacts", body: { contact_id: `${digits}@s.whatsapp.net`, name } });
  await mark("saved");
  return { status: "saved" as const };
}
