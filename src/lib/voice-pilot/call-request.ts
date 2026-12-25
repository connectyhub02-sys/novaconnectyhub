import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { isConversationPausedForHuman } from "@/lib/whatsapp/human-intervention";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { allowOutbound, hasCalls, phoneAllowed, readVoiceControl, unexpired, voiceOnline, type VoiceControl } from "./line-control";
import { policyFor, permits } from "./policy";
import { explicitVoiceReply } from "./readiness";

export const callingNow = "Um momento, já estou te ligando.";
export const busyNow = "Estou em outra ligação agora. Assim que eu terminar, te chamo aqui.";
export const returnQuestion = "Terminei a outra ligação. Posso te ligar agora?";
/** Depois disso a pessoa já resolveu de outro jeito: não faz mais sentido chamar de volta. */
const returnWithin = 60 * 60_000;
/** Um "sim" vale como resposta à pergunta do retorno durante este tempo. */
const answerWithin = 30 * 60_000;
const open = ["waiting", "asking", "asked", "confirmed"];
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[.!,]+/g, " ").replace(/\s+/g, " ").trim();
const accepts = (text: string) => explicitVoiceReply(text) || /^(?:sim |claro |ok |opa )?(?:pode|claro|ok|pode ser|com certeza|por favor|agora sim|pode ligar sim|sim pode|liga|pode ligar)(?: (?:sim|agora|por favor))?$/.test(plain(text));
const gaveUp = (text: string) => /\b(?:nao precisa|precisa mais nao|deixa (?:pra|para) la|nao (?:me )?lig\w+|(?:me )?liga (?:amanha|depois|mais tarde)|falamos? (?:amanha|depois)|por aqui mesmo|por mensagem|ja resolvi)\b/.test(plain(text));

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
/** waiting: a linha está em outra ligação e a pessoa já foi avisada de que será chamada. */
export type CallNowResult = "calling" | "waiting" | "unavailable";
type Line = { id: string; instance_token_encrypted?: string | null };
type Target = { organizationId: string; instance: Line; leadId: string; conversationId: string; phone: string };

/** Envia uma frase fixa da ligação e guarda na conversa. Sem recibo, dá erro. */
async function say(db: SupabaseClient, to: Target, id: string, text: string, source: string, at?: number) {
  const { baseUrl } = await loadUazapiCredentials(db);
  const response = await fetchWhatsappOutbound(`${baseUrl}/send/text`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", token: decryptCredentialValue(to.instance.instance_token_encrypted!) },
    body: JSON.stringify({ number: to.phone, text, linkPreview: false, track_source: "connectyhub", track_id: source === "voice_request" ? "voz_" + id : source + "_" + id }),
    signal: AbortSignal.timeout(15000),
  }, { instanceId: to.instance.id, client: db });
  const receipt = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok || !receipt || receipt.error || receipt.success === false) throw Error("send");
  const sent = new Date(at ?? Date.now()).toISOString();
  const messageId = [receipt.messageid, receipt.messageId, receipt.id].find((v): v is string => typeof v === "string");
  await db.from("conversation_messages").insert({
    organization_id: to.organizationId, conversation_id: to.conversationId, lead_id: to.leadId, whatsapp_instance_id: to.instance.id,
    provider: "uazapi", provider_message_id: messageId ?? source + "_" + id, provider_chat_id: to.phone + "@s.whatsapp.net", direction: "outbound",
    message_type: "text", text_content: text, occurred_at: sent, payload: { delivery_source: source, voice_request: id },
  });
  return sent;
}

/** A linha está em ligação agora e a empresa deixou o agente retornar. */
export function returnsWhenFree(c: VoiceControl | null, phone: string | null, now = Date.now()) {
  return !!c && !!c.session_id && !!phone && /^55\d{10,11}$/.test(phone) && voiceOnline(c, now) && permits(policyFor(c.policy), "callback", new Date(now))
    && allowOutbound({ ...c, session_id: null }, phone, true, now);
}

/** Guarda a vez de quem encontrou a linha ocupada. Uma por conversa: ligar de novo não repete o retorno. */
export async function queueReturn(db: SupabaseClient, input: { organizationId: string; lineId: string; leadId: string; conversationId: string; phone: string; called: boolean; now?: number }) {
  const table = () => db.from("voice_call_requests");
  const at = new Date(input.now ?? Date.now()).toISOString();
  await table().update({ status: "declined" }).eq("organization_id", input.organizationId).eq("conversation_id", input.conversationId).in("status", open);
  const row = await table().insert({ organization_id: input.organizationId, line_id: input.lineId, lead_id: input.leadId, conversation_id: input.conversationId,
    phone: input.phone, status: "waiting", is_return: input.called, created_at: at }).select("id").single();
  return row.error ? null : row.data?.id as string ?? null;
}

/** Alguém acabou de encontrar a linha ocupada. true: a vez foi guardada e o agente pode dizer que retorna. */
export async function holdBusyCaller(db: SupabaseClient, input: { organizationId: string; lineId: string; leadId: string; conversationId: string; phone: string | null }) {
  const control = await readVoiceControl(db, input.organizationId, input.lineId).catch(() => null);
  if (!input.phone || !returnsWhenFree(control, input.phone)) return false;
  return !!await queueReturn(db, { ...input, phone: input.phone, called: true });
}

/** Linha livre: pergunta ao primeiro da fila se pode ligar. Um de cada vez, para a linha estar livre quando ele responder. */
export async function offerReturn(db: SupabaseClient, line: { organization_id: string; line_id: string }, eligible: (request: { lead_id: string; conversation_id: string; phone: string }) => Promise<boolean>, now = Date.now()) {
  const table = () => db.from("voice_call_requests");
  const since = (ms: number) => new Date(now - ms).toISOString();
  const holding = await table().select("id").match({ ...line, status: "asked" }).gte("asked_at", since(90_000)).limit(1);
  if (holding.error || holding.data?.length) return false;
  const { data: r } = await table().select("id,lead_id,conversation_id,phone,created_at").match({ ...line, status: "waiting" }).gte("created_at", since(returnWithin)).order("created_at").limit(1).maybeSingle();
  if (!r) return false;
  const close = (status: string) => table().update({ status }).eq("id", r.id).in("status", ["waiting", "asking"]);
  const [served, chat, instance] = await Promise.all([
    db.from("voice_sdr_events").select("id").match({ ...line, lead_id: r.lead_id }).gte("created_at", r.created_at).limit(1),
    db.from("conversation_messages").select("direction,text_content,message_type,occurred_at").match({ organization_id: line.organization_id, conversation_id: r.conversation_id })
      .gte("occurred_at", r.created_at).order("occurred_at", { ascending: false }).limit(10),
    db.from("whatsapp_instances").select("id,instance_token_encrypted").match({ organization_id: line.organization_id, id: line.line_id, status: "connected" }).maybeSingle(),
  ]);
  if (served.error || chat.error || !instance.data?.instance_token_encrypted) return false;
  const written = (chat.data ?? []).filter((m) => m.direction === "inbound" && m.message_type !== "call");
  if (served.data?.length || written.some((m) => gaveUp(m.text_content ?? "")) || !(await eligible(r))) { await close("declined"); return false; }
  // Deixa a resposta em andamento sair antes, para a pergunta não atravessar a conversa.
  if (written[0] && chat.data![0] === written[0] && now - Date.parse(written[0].occurred_at) < 45_000) return false;
  const mine = await table().update({ status: "asking" }).eq("id", r.id).eq("status", "waiting").select("id").maybeSingle();
  if (!mine.data) return false;
  try {
    const sent = await say(db, { organizationId: line.organization_id, instance: instance.data, leadId: r.lead_id, conversationId: r.conversation_id, phone: r.phone }, r.id, returnQuestion, "voice_return");
    await table().update({ status: "asked", asked_at: sent }).eq("id", r.id).eq("status", "asking");
    return true;
  } catch {
    await close("failed");
    return false;
  }
}

/** A última coisa dita foi "Posso te ligar agora?" e a pessoa respondeu que sim. Outras respostas ficam com a conversa. */
export async function acceptsReturn(db: SupabaseClient, input: { organizationId: string; conversationId: string; messageId: string; text: string; now?: number }) {
  if (!accepts(input.text)) return false;
  const now = input.now ?? Date.now();
  const { data: last } = await db.from("conversation_messages").select("direction,payload,occurred_at").eq("organization_id", input.organizationId).eq("conversation_id", input.conversationId)
    .neq("id", input.messageId).order("occurred_at", { ascending: false }).limit(1).maybeSingle();
  return last?.direction === "outbound" && last.payload?.delivery_source === "voice_return" && now - Date.parse(last.occurred_at) < answerWithin;
}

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
  const last = await table().select("id,status,created_at,is_return").eq("organization_id", input.organizationId)
    .eq("conversation_id", input.conversationId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (last.error) return "unavailable";
  const previous = last.data as { id: string; status: string; created_at: string; is_return?: boolean } | null;
  // Repetição do mesmo pedido (nova tentativa do processamento) ou insistência enquanto o telefone já vai tocar.
  if (previous && previous.status !== "failed" && (Date.parse(previous.created_at) >= Date.parse(input.requestedAt)
    || (["asking", "confirmed"].includes(previous.status) && now - Date.parse(previous.created_at) < 60_000))) return previous.status === "waiting" ? "waiting" : "calling";
  // Quem ligou, achou ocupado e disse "pode" recebe um retorno, não uma ligação que pediu.
  const returning = !!previous?.is_return && ["waiting", "asked"].includes(previous.status) && now - Date.parse(previous.created_at) < returnWithin + answerWithin;

  const control = await readVoiceControl(db, input.organizationId, input.instance.id).catch(() => null);
  const optOut = input.lead.metadata?.whatsapp_opt_out || (input.lead.metadata?.opt_out as { requested_at?: string } | undefined)?.requested_at;
  const target: Target = { organizationId: input.organizationId, instance: input.instance, leadId: input.lead.id, conversationId: input.conversationId, phone: input.phone };
  if (!optOut && returnsWhenFree(control, input.phone, now) && !await isConversationPausedForHuman(db, input.conversationId)) {
    const held = await queueReturn(db, { ...target, lineId: input.instance.id, called: returning, now });
    if (!held) return "unavailable";
    try { await say(db, target, held, busyNow, "voice_busy", input.now); return "waiting"; }
    catch { await table().update({ status: "failed" }).eq("id", held); return "unavailable"; }
  }
  if (!control || optOut || !hasCalls(control) || !voiceOnline(control, now) || control.worker_status !== "ready"
    || !allowOutbound(control, input.phone, false, now) || !permits(policyFor(control.policy), "requested")
    || await isConversationPausedForHuman(db, input.conversationId)) return "unavailable";

  if (previous && open.includes(previous.status)) await table().update({ status: "declined" }).eq("id", previous.id).in("status", open);
  const row = await table().insert({ organization_id: input.organizationId, line_id: input.instance.id, lead_id: input.lead.id,
    conversation_id: input.conversationId, phone: input.phone, status: "asking", is_return: returning, created_at: new Date(now).toISOString() }).select("id").single();
  if (row.error || !row.data) return "unavailable";
  const id = row.data.id as string;
  try {
    // Sem o aviso entregue, não liga: a mensagem sempre vem antes da ligação.
    const sent = await say(db, target, id, callingNow, "voice_request", input.now);
    const saved = await table().update({ status: "confirmed", asked_at: sent, confirmed_at: sent }).eq("id", id).eq("status", "asking").select("id").maybeSingle();
    return saved.data ? "calling" : "unavailable";
  } catch {
    await table().update({ status: "failed" }).eq("id", id);
    return "unavailable";
  }
}

export const callNowToolDeclaration = {
  name: "ligar_agora",
  description: "Liga agora, por voz no WhatsApp, para a pessoa desta conversa. Use quando ela pedir, com qualquer palavra, para receber uma ligação neste momento (ex.: 'me liga', 'pode me ligar?', 'prefiro falar por telefone, me chama aí', 'dá um toque agora'). O pedido já é a autorização: não pergunte se pode ligar. O aviso é enviado pelo sistema. Não use se ela marcar outro dia ou horário ('me liga amanhã às 15h'): nesse caso agende. Não use se ela recusar, só perguntar se vocês ligam, ou falar de ligação com outra pessoa. Se a última mensagem sua foi 'Posso te ligar agora?' e ela aceitou, use.",
  parameters: { type: "object", properties: { pedido: { type: "string", description: "O que a pessoa escreveu ou falou pedindo a ligação." } }, required: ["pedido"] },
};
