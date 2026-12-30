import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { loadUazapiCredentials, type UazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { getContractAccess } from "@/lib/billing/contract-access";
import { resolveConversationSender } from "@/lib/whatsapp/conversation-sender";
import { normalizeBrazilianWhatsappPhone } from "@/lib/agents/responsible-human";
import { generateAgentEventNotice } from "@/lib/whatsapp/agent-event-notice";
import { answerWaitlistOffer, waitlistWhen, type WaitlistAnswer } from "./agenda-waitlist";
import { applyAgendaAction, type AgendaActionOutcome } from "./agenda-notifications";
import { bookingCharge, chargeFor } from "./agenda-charges";
import { chargeExplained, moneyAfterCancel } from "./agenda-charge-view";

type JsonRecord = Record<string, unknown>;
type Applied = Extract<AgendaActionOutcome, { ok: true }>;
const record = (value: unknown): JsonRecord => value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
const waitPattern = /^agenda-wait:([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}):(take|pass|leave)$/i;
const tokenPattern = /^agenda-action:([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;

/** The tapped agenda button, never one of the buttons quoted from the original message. */
export function readAgendaActionToken(payload: unknown, text: string | null): string | null {
  return readButton(payload, text, tokenPattern)?.[1].toLowerCase() ?? null;
}
function readButton(payload: unknown, text: string | null, pattern: RegExp): RegExpMatchArray | null {
  const direct = (text ?? "").trim().match(pattern);
  if (direct) return direct;
  const seen = new Set<unknown>();
  const visit = (value: unknown, depth: number): RegExpMatchArray | null => {
    if (depth > 6 || !value || seen.has(value)) return null;
    if (typeof value === "string") return value.trim().match(pattern);
    if (typeof value !== "object") return null;
    seen.add(value);
    for (const [key, child] of Object.entries(value as JsonRecord)) {
      if (/^(quoted|contextInfo|quotedMessage|choices|buttons)$/i.test(key)) continue;
      if (key === "paramsJson" && typeof child === "string") {
        try { const found = visit(JSON.parse(child), depth + 1); if (found) return found; } catch { /* malformed reply */ }
        continue;
      }
      const found = visit(child, depth + 1);
      if (found) return found;
    }
    return null;
  };
  return visit(payload, 0);
}

type Plan = { event: string; instruction: string; fallback: (when: string, service: string, firstName: string | null) => string };
const greet = (firstName: string | null) => firstName ? `${firstName}, ` : "";

/** What the customer hears after each button, written by the agent; the fallback only if that fails. */
const leadPlans: Record<"responsible" | "lead", Partial<Record<string, Plan>>> = {
  responsible: {
    confirm: { event: "o responsável confirmou o agendamento", instruction: "Confirme ao cliente o serviço, o dia e o horário.",
      fallback: (when, service, name) => `${greet(name)}seu horário de ${service} em ${when} está confirmado!` },
    cancel: { event: "o responsável precisou cancelar o agendamento", instruction: "Informe com gentileza que o horário foi cancelado e pergunte se ele quer marcar outro dia.",
      fallback: (when, service, name) => `${greet(name)}precisamos cancelar seu horário de ${service} em ${when}. Se quiser, me diga outro dia e horário que eu vejo para você.` },
    reschedule: { event: "o responsável precisa remarcar este horário", instruction: "Explique que será preciso remarcar e pergunte qual dia e horário ficam melhores. O horário atual continua reservado até ele escolher outro.",
      fallback: (when, service, name) => `${greet(name)}vamos precisar remarcar seu horário de ${service} em ${when}. Qual dia e horário ficam melhores para você?` },
    no_show: { event: "o cliente não compareceu ao horário marcado", instruction: "Diga que sentiram falta dele e pergunte, sem cobrar nem julgar, se ele quer remarcar.",
      fallback: (when, service, name) => `${greet(name)}sentimos sua falta no horário de ${service} em ${when}. Quer remarcar?` },
  },
  lead: {
    confirm: { event: "o cliente confirmou presença pelo botão", instruction: "Agradeça e reforce o dia e o horário.",
      fallback: (when, service, name) => `${greet(name)}perfeito, seu horário de ${service} em ${when} está confirmado!` },
    cancel: { event: "o cliente cancelou o agendamento pelo botão", instruction: "Confirme o cancelamento e diga que, se quiser, é só chamar para marcar outro horário.",
      fallback: (when, service, name) => `${greet(name)}cancelei seu horário de ${service} em ${when}. Quando quiser marcar outro, é só me chamar.` },
    reschedule: { event: "o cliente pediu para remarcar pelo botão", instruction: "Pergunte qual dia e horário ele prefere. O horário atual continua reservado até ele escolher outro.",
      fallback: (_when, _service, name) => `${greet(name)}claro! Qual dia e horário você prefere?` },
  },
};

/**
 * A tapped agenda button (from the responsible or from the customer). The system applies it to the
 * booking; the agent tells the customer in its own words, saved in the lead's conversation.
 * Returns true when the message was an agenda button and must not reach the agent as a lead message.
 */
export async function handleAgendaActionReply(client: SupabaseClient, input: {
  organizationId: string; instanceId: string; phone: string | null; text: string | null; payload: unknown;
}): Promise<boolean> {
  if (await handleWaitlistReply(client, input)) return true;
  const token = readAgendaActionToken(input.payload, input.text);
  if (!token || !input.phone) return false;
  const outcome = await applyAgendaAction(client, { organizationId: input.organizationId, phone: input.phone, payload: {}, text: `agenda-action:${token}` });
  if (!outcome) return false;
  const credentials = await loadUazapiCredentials(client);
  const senderInstance = await loadInstance(client, input.organizationId, input.instanceId);
  const replyToSender = async (body: string) => {
    if (senderInstance) await sendText(client, credentials, senderInstance, input.phone!, body, `agenda_action_ack_${Date.now()}`);
  };
  if (!outcome.ok) {
    await replyToSender(outcome.message);
    return true;
  }

  const plan = leadPlans[outcome.actor][outcome.action];
  const notice = plan ? await notifyLead(client, credentials, outcome, plan).catch(() => ({ sent: false, firstName: null, text: null })) : null;
  if (outcome.action === "cancel" || outcome.action === "confirm" || outcome.action === "no_show" || outcome.action === "complete") {
    await suppressDuplicateNotices(client, outcome, notice?.sent ? notice.text : null).catch(() => undefined);
  }
  if (outcome.actor === "responsible") {
    const name = notice?.firstName ?? outcome.context.lead.display_name ?? "o cliente";
    const acks: Record<string, string> = {
      confirm: `✓ ${name} avisado(a): agendamento confirmado.`,
      cancel: `✓ Agendamento cancelado e ${name} avisado(a).`,
      reschedule: `✓ Pedi a ${name} um novo horário. O atual continua reservado até a escolha.`,
      complete: "✓ Atendimento registrado como realizado.",
      no_show: `✓ Registrado: ${name} não compareceu. Perguntei se quer remarcar.`,
    };
    const labels: Record<string, string> = { confirm: "a confirmação", cancel: "o cancelamento", reschedule: "o pedido de remarcação", no_show: "a ausência" };
    await replyToSender(plan && !notice?.sent
      ? `Registrei ${labels[outcome.action] ?? "a ação"}, mas não consegui avisar o cliente agora; confira a conversa no painel.`
      : acks[outcome.action] ?? outcome.fallback);
  } else if (!notice?.sent) {
    await replyToSender(outcome.fallback);
  }
  return true;
}

/** The answer to a held time from the waiting list. The agent writes the reply; the calendar decides what happened. */
async function handleWaitlistReply(client: SupabaseClient, input: { organizationId: string; instanceId: string; phone: string | null; text: string | null; payload: unknown }) {
  const tapped = readButton(input.payload, input.text, waitPattern);
  if (!tapped || !input.phone) return false;
  const credentials = await loadUazapiCredentials(client), instance = await loadInstance(client, input.organizationId, input.instanceId);
  let answer: WaitlistAnswer | null = null, failed = false;
  try { answer = await answerWaitlistOffer(client, { organizationId: input.organizationId, phone: input.phone, token: tapped[1].toLowerCase(), action: tapped[2].toLowerCase() as WaitlistAnswer["action"] }); }
  catch { failed = true; }
  if (!instance) return true;
  if (!answer) {
    await sendText(client, credentials, instance, input.phone, failed ? "Não consegui registrar sua resposta agora. Pode me escrever por aqui?" : "Essa vaga não está mais disponível.", `agenda_wait_reply_${Date.now()}`);
    return true;
  }
  const { entry, result } = answer;
  const [settings, resource] = await Promise.all([
    client.from("customer_agenda_settings").select("timezone").eq("organization_id", input.organizationId).maybeSingle(),
    client.from("customer_agenda_resources").select("*").eq("organization_id", input.organizationId).eq("id", entry.offered_resource ?? entry.resource_ids[0]).maybeSingle(),
  ]);
  const service = resource.data?.service_name || resource.data?.name || "atendimento";
  const when = entry.offered_start ? waitlistWhen(entry.offered_start, settings.data?.timezone || "America/Sao_Paulo") : "";
  const terms = result === "pay" && resource.data ? await chargeFor(client, input.organizationId, [resource.data], entry.lead_id, entry.party_size).catch(() => null) : null;
  const price = terms ? chargeExplained(terms.mode, terms.total) : "";
  const plans: Record<WaitlistAnswer["result"], [event: string, instruction: string, fallback: string]> = {
    booked: ["o cliente ficou com a vaga que abriu na lista de espera", "Diga que a vaga é dele, com o dia e o horário. Os detalhes chegam em outra mensagem do sistema.", `Pronto, a vaga é sua: ${service}, ${when}.`],
    gone: ["o cliente quis a vaga da lista de espera, mas ela já foi ocupada", "Explique com gentileza que essa vaga já foi preenchida e que ele continua na lista de espera.", "Essa vaga já foi preenchida. Você continua na lista e eu aviso se abrir outra."],
    waiting: ["o cliente não pode nesse horário e continua na lista de espera", "Diga que tudo bem e que ele continua na lista, sendo avisado se abrir outra vaga. Não prometa que vai abrir.", "Tudo bem! Você continua na lista e eu aviso se abrir outra vaga."],
    left: ["o cliente saiu da lista de espera", "Confirme que ele saiu da lista e que é só chamar quando quiser marcar.", "Certo, tirei você da lista de espera. Quando quiser marcar, é só me chamar."],
    pay: ["o cliente quer a vaga da lista de espera, e essa reserva é paga", `Diga que a vaga está guardada e que, para confirmar, é preciso pagar: ${price}. Pergunte se pode enviar o Pix.`, `Ótimo! Para confirmar essa vaga é preciso pagar: ${price}. Posso te enviar o Pix?`],
    closed: ["o cliente respondeu a uma vaga antiga da lista de espera, que já está encerrada", "Explique que essa espera já foi encerrada e pergunte se ele quer marcar outro horário.", "Essa espera já foi encerrada. Quer que eu veja outro horário para você?"],
  };
  const [event, instruction, fallback] = plans[result];
  const conversationId = entry.conversation_id ?? (await resolveConversationSender(client, { organizationId: input.organizationId, leadId: entry.lead_id }).catch(() => null))?.conversation?.id ?? null;
  const firstName = (entry.lead?.display_name ?? "").trim().split(/\s+/)[0] || null;
  const generated = conversationId ? await generateAgentEventNotice(client, {
    organizationId: input.organizationId, agentId: entry.agent_id, conversationId, leadId: entry.lead_id, firstName, event,
    facts: [`Vaga oferecida: ${service}${when ? `, ${when} (horário local)` : ""}.`], instruction, requestId: `agenda-wait:${entry.offer_token}:${answer.action}:${result}`, source: "customer_agenda_waitlist",
  }).catch(() => null) : null;
  const body = generated ?? fallback;
  const response = await sendText(client, credentials, instance, input.phone, body, `agenda_wait_reply_${entry.offer_token}_${answer.action}`);
  if (response && conversationId) await client.from("conversation_messages").insert({
    organization_id: input.organizationId, conversation_id: conversationId, lead_id: entry.lead_id, whatsapp_instance_id: instance.id, provider: "uazapi", provider_message_id: findMessageId(response),
    direction: "outbound", message_type: "text", text_content: body, occurred_at: new Date().toISOString(),
    payload: { delivery_source: "customer_agenda_waitlist", author_type: generated ? "ai" : "system", author_label: generated ? "Agente IA" : "Sistema", author_source: "customer_agenda_waitlist", origin_channel: "whatsapp", origin_source: "connectyhub_ai_whatsapp", waitlist_id: entry.id },
  });
  return true;
}

async function notifyLead(client: SupabaseClient, credentials: UazapiCredentials, outcome: Applied, plan: Plan) {
  const c = outcome.context;
  const booking = record(c.b);
  if (!(await getContractAccess(String(booking.organization_id), client)).allowed) return { sent: false, firstName: null, text: null };
  const organizationId = String(booking.organization_id);
  const leadId = String(booking.lead_id);
  const sender = await resolveConversationSender(client, { organizationId, leadId, conversationId: (booking.conversation_id as string | null) ?? null, agentId: (booking.agent_id as string | null) ?? null });
  const phone = normalizeBrazilianWhatsappPhone(c.lead.phone_number ?? "");
  if (!sender?.whatsappInstanceId || !phone) return { sent: false, firstName: null, text: null };
  const instance = await loadInstance(client, organizationId, sender.whatsappInstanceId);
  if (!instance) return { sent: false, firstName: null, text: null };
  const conversationId = sender.conversation?.id ?? (booking.conversation_id as string | null);
  const firstName = (record(c.lead.metadata).customer_name as string | undefined ?? c.lead.display_name ?? "").trim().split(/\s+/)[0] || null;
  const timezone = c.settings.timezone || "America/Sao_Paulo";
  const when = new Date(String(booking.starts_at)).toLocaleString("pt-BR", { timeZone: timezone, weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const service = (record(booking.appointment_context).item_title as string | undefined) || c.resource.service_name || c.resource.name || "atendimento";

  if (outcome.action === "reschedule" && conversationId) {
    // A responsible's request can take the customer hours to answer: keep the replacement open for a day.
    await client.from("customer_agenda_offers").update({ expires_at: new Date(Date.now() + 86400000).toISOString() })
      .eq("organization_id", organizationId).eq("conversation_id", conversationId).eq("replace_booking_id", String(booking.id)).then(() => undefined, () => undefined);
  }

  const money = outcome.action === "cancel" ? moneyAfterCancel(await bookingCharge(client, organizationId, String(booking.id)).catch(() => null)) : "";
  const generated = conversationId ? await generateAgentEventNotice(client, {
    organizationId, agentId: (booking.agent_id as string | null) ?? null, conversationId, leadId, firstName,
    event: plan.event,
    facts: [`Agendamento: ${service}${c.resource.name && c.resource.name !== service ? ` com ${c.resource.name}` : ""}, ${when} (horário local).`, ...(money ? [`Pagamento: ${money}`] : [])],
    instruction: money ? `${plan.instruction} Conte o que acontece com o pagamento.` : plan.instruction,
    requestId: `agenda-action:${booking.id}:${outcome.action}:${outcome.actor}`, source: "customer_agenda_action",
  }).catch(() => null) : null;
  const body = generated ?? [plan.fallback(when, service, firstName), money].filter(Boolean).join(" ");
  const response = await sendText(client, credentials, instance, phone, body, `agenda_action_${String(booking.id).slice(0, 8)}_${outcome.action}`);
  if (!response) return { sent: false, firstName, text: null };
  if (conversationId) {
    // Everything leaving the agent's number goes into the lead's file, so the agent continues from it.
    await client.from("conversation_messages").insert({
      organization_id: organizationId, conversation_id: conversationId, lead_id: leadId, whatsapp_instance_id: instance.id,
      provider: "uazapi", provider_message_id: findMessageId(response), direction: "outbound", message_type: "text", text_content: body,
      occurred_at: new Date().toISOString(),
      payload: {
        delivery_source: "customer_agenda_action", author_type: generated ? "ai" : "system", author_label: generated ? "Agente IA" : "Sistema",
        author_source: "customer_agenda_action", origin_channel: "whatsapp", origin_source: "connectyhub_ai_whatsapp",
        booking_id: booking.id, agenda_action: outcome.action, agenda_actor: outcome.actor,
      },
    });
  }
  return { sent: true, firstName, text: body };
}

/**
 * The booking change also raises the agenda's own notices. The customer already heard from the agent
 * and the responsible who tapped already knows: those copies are recorded as done instead of sent again.
 */
async function suppressDuplicateNotices(client: SupabaseClient, outcome: Applied, leadText: string | null) {
  const booking = record(outcome.booking);
  const version = Number(booking.version);
  if (!Number.isFinite(version)) return;
  const base = { organization_id: booking.organization_id, booking_id: booking.id, booking_version: version, due_at: new Date().toISOString() };
  const rows: JsonRecord[] = [];
  if (outcome.actor === "responsible") {
    rows.push({ ...base, audience: "responsible", recipient_phone: normalizeBrazilianWhatsappPhone(outcome.phone), kind: `event:${outcome.action}`,
      status: "skipped", reason: "acted_by_recipient", message_text: "Ação feita pelo próprio responsável." });
  }
  if (outcome.action === "cancel" && leadText) {
    rows.push({ ...base, audience: "lead", recipient_phone: normalizeBrazilianWhatsappPhone(outcome.context.lead.phone_number ?? ""), kind: "event:cancel",
      status: "sent", reason: "agent_notice", message_text: leadText });
  }
  if (rows.length) await client.from("customer_agenda_notices").upsert(rows, { onConflict: "booking_id,booking_version,kind,audience,recipient_phone", ignoreDuplicates: true });
}

async function loadInstance(client: SupabaseClient, organizationId: string, instanceId: string) {
  const { data } = await client.from("whatsapp_instances").select("id, instance_token_encrypted").eq("organization_id", organizationId).eq("id", instanceId).maybeSingle();
  const row = data as { id: string; instance_token_encrypted: string | null } | null;
  const token = row?.instance_token_encrypted ? decryptCredentialValue(row.instance_token_encrypted) : null;
  return row && token ? { id: row.id, token } : null;
}

async function sendText(client: SupabaseClient, credentials: UazapiCredentials, instance: { id: string; token: string }, phone: string, body: string, trackId: string) {
  const response = await fetchWhatsappOutbound(`${credentials.baseUrl}/send/text`, {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", token: instance.token },
    body: JSON.stringify({ number: phone, text: body, linkPreview: false, track_source: "connectyhub", track_id: trackId }), cache: "no-store",
  }, { instanceId: instance.id, client });
  if (!response.ok) return null;
  return await response.json().catch(() => ({})) as unknown;
}

function findMessageId(value: unknown): string | null {
  const root = record(value);
  for (const key of ["messageid", "messageId", "id"]) if (typeof root[key] === "string") return root[key] as string;
  return null;
}
