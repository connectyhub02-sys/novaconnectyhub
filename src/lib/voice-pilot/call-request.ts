import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { isConversationPausedForHuman } from "@/lib/whatsapp/human-intervention";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { allowOutbound, hasCalls, phoneAllowed, readVoiceControl, unexpired, voiceOnline } from "./line-control";
import { policyFor, permits } from "./policy";

export const callingNow = "Um momento, já estou te ligando.";

/** Atalho para os pedidos mais comuns, sem esperar a IA. As outras frases e os áudios chegam pela ferramenta ligar_agora.
 * Pedido de ligação para agora. Com data, hora ou negação, quem trata é a conversa normal e a Agenda. */
export function asksForCallNow(text: string) {
  const t = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
    .replace(/[.!?,]+/g, " ").replace(/\s+/g, " ").trim();
  return /^(?:(?:oi+|ola|opa|bom dia|boa tarde|boa noite|eliane|por favor|pfv|entao|sim) )*(?:(?:vc|voce) )?(?:(?:pode|consegue|poderia|da para|da pra|tem como|quero que (?:vc|voce)|queria que (?:vc|voce)) )?(?:me (?:liga|ligar|ligue)|liga(?:r)? (?:pra|para) mim|ligue (?:pra|para) mim)(?: (?:agora|ai|aqui|por favor|pfv|por voz|no whatsapp|pelo whatsapp|agora por favor))*$/.test(t);
}

type Input = {
  organizationId: string;
  instance: { id: string; instance_token_encrypted?: string | null };
  lead: { id: string; metadata?: Record<string, unknown> | null };
  conversationId: string;
  phone: string | null;
  /** Horário da mensagem com o pedido: a mesma mensagem nunca gera duas ligações. */
  requestedAt: string;
  now?: number;
};
export type CallNowResult = "calling" | "unavailable";

/** A linha tem voz, pode ligar e este contato está liberado. Não garante que o motor esteja livre agora. */
export async function voiceCallsEnabled(db: SupabaseClient, org: string, line: string, phone: string | null) {
  if (!phone) return false;
  const c = await readVoiceControl(db, org, line).catch(() => null);
  return !!c && c.enabled && c.outbound && phoneAllowed(c, phone) && unexpired(c);
}

/**
 * A pessoa pediu a ligação para agora: o pedido já é a autorização. Avisa por mensagem e deixa uma única tentativa para o motor.
 * Ligação com dia e hora não passa por aqui: vai para a Agenda e pergunta "posso te ligar agora?" no horário.
 */
export async function startCallNow(db: SupabaseClient, input: Input): Promise<CallNowResult> {
  const now = input.now ?? Date.now();
  if (!input.phone || !input.instance.instance_token_encrypted) return "unavailable";
  const table = () => db.from("voice_call_requests");
  const last = await table().select("id,status,created_at").eq("organization_id", input.organizationId)
    .eq("conversation_id", input.conversationId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (last.error) return "unavailable";
  const previous = last.data as { id: string; status: string; created_at: string } | null;
  // Repetição do mesmo pedido (nova tentativa do processamento) ou insistência enquanto o telefone já vai tocar.
  if (previous && previous.status !== "failed" && (Date.parse(previous.created_at) >= Date.parse(input.requestedAt)
    || (["asking", "confirmed"].includes(previous.status) && now - Date.parse(previous.created_at) < 60_000))) return "calling";

  const control = await readVoiceControl(db, input.organizationId, input.instance.id).catch(() => null);
  const optOut = input.lead.metadata?.whatsapp_opt_out || (input.lead.metadata?.opt_out as { requested_at?: string } | undefined)?.requested_at;
  if (!control || optOut || !hasCalls(control) || !voiceOnline(control, now) || control.worker_status !== "ready"
    || !allowOutbound(control, input.phone, false, now) || !permits(policyFor(control.policy), "requested")
    || await isConversationPausedForHuman(db, input.conversationId)) return "unavailable";

  if (previous && ["asking", "asked", "confirmed"].includes(previous.status)) await table().update({ status: "declined" }).eq("id", previous.id).in("status", ["asking", "asked", "confirmed"]);
  const row = await table().insert({ organization_id: input.organizationId, line_id: input.instance.id, lead_id: input.lead.id,
    conversation_id: input.conversationId, phone: input.phone, status: "asking", created_at: new Date(now).toISOString() }).select("id").single();
  if (row.error || !row.data) return "unavailable";
  const id = row.data.id as string;
  try {
    const { baseUrl } = await loadUazapiCredentials(db);
    const response = await fetchWhatsappOutbound(`${baseUrl}/send/text`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", token: decryptCredentialValue(input.instance.instance_token_encrypted) },
      body: JSON.stringify({ number: input.phone, text: callingNow, linkPreview: false, track_source: "connectyhub", track_id: "voz_" + id }),
      signal: AbortSignal.timeout(15000),
    }, { instanceId: input.instance.id, client: db });
    const receipt = await response.json().catch(() => null) as Record<string, unknown> | null;
    // Sem o aviso entregue, não liga: a mensagem sempre vem antes da ligação.
    if (!response.ok || !receipt || receipt.error || receipt.success === false) throw Error("send");
    const sent = new Date(input.now ?? Date.now()).toISOString();
    const messageId = [receipt.messageid, receipt.messageId, receipt.id].find((v): v is string => typeof v === "string");
    await db.from("conversation_messages").insert({
      organization_id: input.organizationId, conversation_id: input.conversationId, lead_id: input.lead.id, whatsapp_instance_id: input.instance.id,
      provider: "uazapi", provider_message_id: messageId ?? "voz_" + id, provider_chat_id: input.phone + "@s.whatsapp.net", direction: "outbound",
      message_type: "text", text_content: callingNow, occurred_at: sent, payload: { delivery_source: "voice_request", voice_request: id },
    });
    const saved = await table().update({ status: "confirmed", asked_at: sent, confirmed_at: sent }).eq("id", id).eq("status", "asking").select("id").maybeSingle();
    return saved.data ? "calling" : "unavailable";
  } catch {
    await table().update({ status: "failed" }).eq("id", id);
    return "unavailable";
  }
}

export const callNowToolDeclaration = {
  name: "ligar_agora",
  description: "Liga agora, por voz no WhatsApp, para a pessoa desta conversa. Use quando ela pedir, com qualquer palavra, para receber uma ligação neste momento (ex.: 'me liga', 'pode me ligar?', 'prefiro falar por telefone, me chama aí', 'dá um toque agora'). O pedido já é a autorização: não pergunte se pode ligar. O aviso é enviado pelo sistema. Não use se ela marcar outro dia ou horário ('me liga amanhã às 15h'): nesse caso agende. Não use se ela recusar, só perguntar se vocês ligam, ou falar de ligação com outra pessoa.",
  parameters: { type: "object", properties: { pedido: { type: "string", description: "O que a pessoa escreveu ou falou pedindo a ligação." } }, required: ["pedido"] },
};
