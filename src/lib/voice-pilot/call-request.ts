import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { isConversationPausedForHuman } from "@/lib/whatsapp/human-intervention";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { allowOutbound, readVoiceControl, voiceOnline } from "./line-control";
import { policyFor, permits } from "./policy";
import { explicitVoiceReply, readinessWindow } from "./readiness";

export const requestQuestion = "Claro! Posso te ligar agora? Responda “pode ligar” que eu ligo.";

/** Pedido de ligação para agora. Com data, hora ou negação, quem trata é a conversa normal e a Agenda. */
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
  messageId: string;
  phone: string | null;
  text: string | null;
  agentEnabled: boolean;
  now?: number;
};

/**
 * Conduz "me liga" → "posso te ligar agora?" → "pode". Só registra a confirmação; quem disca é o motor de voz.
 * Devolve null quando a mensagem deve seguir para o agente de texto; nos outros casos ela já foi tratada.
 */
export async function handleVoiceCallRequest(db: SupabaseClient, input: Input): Promise<"asked" | "confirmed" | null> {
  const text = input.text ?? "";
  const now = input.now ?? Date.now();
  const iso = new Date(now).toISOString();
  const wants = asksForCallNow(text);
  // Roda em toda mensagem recebida da plataforma: só consulta o banco quando o texto importa.
  const yes = explicitVoiceReply(text);
  if (!input.phone || (!wants && !yes)) return null;
  const table = () => db.from("voice_call_requests");
  const open = await table().select("id,status,asked_at").eq("organization_id", input.organizationId)
    .eq("conversation_id", input.conversationId).in("status", ["asking", "asked", "confirmed"]).maybeSingle();
  if (open.error) return null;
  const current = open.data as { id: string; status: string; asked_at: string | null } | null;
  const fresh = !!current?.asked_at && now < Date.parse(current.asked_at) + readinessWindow;

  const canDial = async () => {
    const control = await readVoiceControl(db, input.organizationId, input.instance.id).catch(() => null);
    return !!control && control.remaining > 0 && voiceOnline(control, now) && control.worker_status === "ready"
      && allowOutbound(control, input.phone!, false, now) && permits(policyFor(control.policy), "requested");
  };
  // Se algo foi dito depois da pergunta, o "sim" pode ser sobre outro assunto.
  const unambiguous = async () => {
    const later = await db.from("conversation_messages").select("direction,text_content").eq("organization_id", input.organizationId)
      .eq("conversation_id", input.conversationId).gt("created_at", current!.asked_at!).neq("id", input.messageId).limit(3);
    return !later.error && (later.data ?? []).every((m) => m.direction === "outbound" && m.text_content === requestQuestion);
  };
  if (current?.status === "confirmed" && fresh) return "confirmed";
  // Se o motor caiu entre a pergunta e o "pode", o agente responde por mensagem em vez de deixar a pessoa esperando.
  if (current?.status === "asked" && fresh && await unambiguous() && await canDial()) {
    const saved = await table().update({ status: "confirmed", confirmed_at: iso }).eq("id", current.id).eq("status", "asked").select("id").maybeSingle();
    return saved.data ? "confirmed" : null;
  }
  // Sem um "pode" claro e dentro do prazo, o pedido acaba e ninguém liga.
  if (current) await table().update({ status: "declined" }).eq("id", current.id).in("status", ["asking", "asked", "confirmed"]);
  if (!wants || !input.agentEnabled || !input.instance.instance_token_encrypted) return null;

  const optOut = input.lead.metadata?.whatsapp_opt_out || (input.lead.metadata?.opt_out as { requested_at?: string } | undefined)?.requested_at;
  if (optOut || await isConversationPausedForHuman(db, input.conversationId) || !await canDial()) return null;

  const row = await table().insert({ organization_id: input.organizationId, line_id: input.instance.id, lead_id: input.lead.id,
    conversation_id: input.conversationId, phone: input.phone, status: "asking" }).select("id").single();
  if (row.error || !row.data) return null;
  const id = row.data.id as string;
  try {
    const { baseUrl } = await loadUazapiCredentials(db);
    const response = await fetchWhatsappOutbound(`${baseUrl}/send/text`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", token: decryptCredentialValue(input.instance.instance_token_encrypted) },
      body: JSON.stringify({ number: input.phone, text: requestQuestion, linkPreview: false, track_source: "connectyhub", track_id: "voz_" + id }),
      signal: AbortSignal.timeout(15000),
    }, { instanceId: input.instance.id, client: db });
    const receipt = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (!response.ok || !receipt || receipt.error || receipt.success === false) throw Error("send");
    const asked = new Date(input.now ?? Date.now()).toISOString();
    await table().update({ status: "asked", asked_at: asked }).eq("id", id).eq("status", "asking");
    const messageId = [receipt.messageid, receipt.messageId, receipt.id].find((v): v is string => typeof v === "string");
    await db.from("conversation_messages").insert({
      organization_id: input.organizationId, conversation_id: input.conversationId, lead_id: input.lead.id, whatsapp_instance_id: input.instance.id,
      provider: "uazapi", provider_message_id: messageId ?? "voz_" + id, provider_chat_id: input.phone + "@s.whatsapp.net", direction: "outbound",
      message_type: "text", text_content: requestQuestion, occurred_at: asked, payload: { delivery_source: "voice_request", voice_request: id },
    });
    return "asked";
  } catch {
    await table().update({ status: "failed" }).eq("id", id);
    return null;
  }
}
