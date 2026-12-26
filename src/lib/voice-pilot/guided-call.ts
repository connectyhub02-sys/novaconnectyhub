import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureDirectLeadConversation } from "@/lib/whatsapp/webhook-ingest";
import { numbersBR } from "./identity";
import { hasCalls, readVoiceControl, unexpired, voiceOnline } from "./line-control";
import { policyFor, permits } from "./policy";

/** Só ligações pedidas por alguém da sede: o recado vira o motivo da conversa, e a linha é a da própria ConnectyHub. */
export type GuidedOrder = { org: string; user: string; line?: string; lead?: string; phone?: string; name?: string; guidance: string };
type Lead = { id: string; phone_number: string | null; display_name: string | null; status: string; metadata: Record<string, unknown> | null };
const open = ["waiting", "asking", "asked", "confirmed"];
/** O motor consulta a cada poucos segundos; sem ninguém pegar neste tempo, a ligação não aconteceu. */
export const guidedWindow = 90_000;
export class GuidedCallError extends Error { override name = "GuidedCallError"; }
const refuse = (text: string): never => { throw new GuidedCallError(text); };

export async function orderGuidedCall(db: SupabaseClient, order: GuidedOrder, now = Date.now()) {
  const lines = (await db.from("voice_line_controls").select("line_id").match({ organization_id: order.org, enabled: true, outbound: true, ...(order.line ? { line_id: order.line } : {}) }).limit(2)).data ?? [];
  if (lines.length !== 1) return refuse(lines.length ? "Há mais de um número que liga. Diga por qual ligar (line)." : "Nenhum número com ligações de saída ligadas. Veja em Ligações se o número pode ligar.");
  const line = lines[0].line_id as string;
  const control = await readVoiceControl(db, order.org, line);
  if (!control || !unexpired(control, now) || !hasCalls(control) || control.muted || !permits(policyFor(control.policy), "requested")) return refuse("As ligações deste número estão pausadas.");
  if (!voiceOnline(control, now)) return refuse("O motor de ligações está fora do ar agora.");
  if (control.session_id || control.worker_status !== "ready") return refuse("A linha está em outra ligação agora. Tente de novo quando ela terminar.");

  const columns = "id,phone_number,display_name,status,metadata";
  const numbers = order.phone ? numbersBR(order.phone) : [];
  if (order.phone && !numbers.length) return refuse("Número inválido. Use um telefone do Brasil com DDD.");
  const leads = () => db.from("leads").select(columns).eq("organization_id", order.org).eq("channel", "whatsapp");
  let lead = order.lead ? (await leads().eq("id", order.lead).maybeSingle<Lead>()).data
    : numbers.length ? (await leads().in("phone_number", numbers).neq("status", "archived").order("last_message_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle<Lead>()).data : null;
  if (!lead && !numbers.length) return refuse("Não achei esse contato. Mande o telefone com DDD.");
  if (lead?.metadata?.whatsapp_opt_out || (lead?.metadata?.opt_out as { requested_at?: string } | undefined)?.requested_at) return refuse("Este contato pediu para não ser procurado.");
  const phone = lead?.phone_number ?? numbers[0];
  if (!/^55\d{10,11}$/.test(phone)) return refuse("O telefone deste contato não é do Brasil ou está incompleto.");
  if (control.authorized_phone && control.authorized_phone !== phone) return refuse("Este número está em teste e só liga para o telefone autorizado.");

  let chat = lead ? (await db.from("conversations").select("id").match({ organization_id: order.org, lead_id: lead.id, whatsapp_instance_id: line, channel: "whatsapp" }).neq("status", "archived")
    .order("last_message_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle<{ id: string }>()).data : null;
  if (!lead || !chat) {
    const made = await ensureDirectLeadConversation(db, { organizationId: order.org, whatsappInstanceId: line, phone, displayName: order.name ?? lead?.display_name ?? null, summary: "Ligação pedida pela equipe" });
    if (!made.conversation) return refuse("Não consegui abrir a conversa deste contato.");
    lead = { ...(lead ?? { phone_number: phone, status: "open", metadata: null }), id: made.lead.id, display_name: order.name ?? lead?.display_name ?? null };
    chat = { id: made.conversation.id };
  }
  const table = () => db.from("voice_call_requests");
  const busy = await table().select("id").match({ organization_id: order.org, line_id: line, status: "confirmed" }).gte("confirmed_at", new Date(now - guidedWindow).toISOString()).limit(1);
  if (busy.error || busy.data?.length) return refuse("Já há uma ligação saindo neste número. Espere ela começar.");
  await table().update({ status: "declined" }).eq("organization_id", order.org).eq("conversation_id", chat.id).in("status", open);
  const at = new Date(now).toISOString();
  const row = await table().insert({ organization_id: order.org, line_id: line, lead_id: lead.id, conversation_id: chat.id, phone, status: "confirmed", asked_at: at, confirmed_at: at, created_at: at,
    guidance: order.guidance.trim(), ordered_by: order.user }).select("id").single();
  if (row.error || !row.data) return refuse("Não consegui registrar a ligação. Nada foi discado.");
  return { call: row.data.id as string, state: "calling" as const, ending: phone.slice(-4), name: lead.display_name, notice: "A ligação sai em alguns segundos. Acompanhe com order-status." };
}

/** O que aconteceu com a ligação pedida: da discagem ao resumo da conversa. */
export async function guidedCallStatus(db: SupabaseClient, org: string, id: string, now = Date.now()) {
  const { data: r } = await db.from("voice_call_requests").select("id,status,confirmed_at,event_id,guidance,phone").match({ organization_id: org, id }).not("guidance", "is", null).maybeSingle();
  if (!r) return refuse("Ligação não encontrada.");
  const base = { call: r.id as string, ending: String(r.phone).slice(-4), guidance: r.guidance as string };
  if (!r.event_id) return { ...base, state: r.status === "confirmed" && now - Date.parse(r.confirmed_at) < guidedWindow ? "calling" : "not_made", detail: r.status === "confirmed" && now - Date.parse(r.confirmed_at) < guidedWindow ? "Aguardando a linha discar." : "A ligação não saiu: a linha não estava livre a tempo." };
  const [event, recording] = await Promise.all([
    db.from("voice_sdr_events").select("result,seconds,created_at").match({ organization_id: org, id: r.event_id }).maybeSingle(),
    db.from("voice_call_recordings").select("id,status,summary").match({ organization_id: org, id: r.event_id }).maybeSingle(),
  ]);
  const ended = event.data?.seconds !== null && event.data?.seconds !== undefined;
  return { ...base, state: ended ? "ended" : "in_progress", detail: event.data?.result ?? null, seconds: event.data?.seconds ?? null,
    summary: recording.data?.status === "ready" ? recording.data.summary : null, ...(ended && recording.data?.status === "pending" ? { summaryPending: true } : {}) };
}
