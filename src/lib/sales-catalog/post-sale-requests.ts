import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { loadUazapiCredentials, type UazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { getContractAccess } from "@/lib/billing/contract-access";
import { sameAttendancePhone } from "@/lib/whatsapp/responsible-attendance";
import { generateAgentEventNotice } from "@/lib/whatsapp/agent-event-notice";
import { readAgentResponsibleHumans } from "@/lib/agents/responsible-human";
import { readButtonId } from "./order-status-stages";
import { postSaleStatusLabels as statusLabels, postSaleTypeLabels as typeLabels, postSaleRequestTypes as requestTypes, readPostSaleRequests, type PostSaleRequest, type PostSaleRequestStatus, type PostSaleRequestType } from "./post-sale-shared";

export { readPostSaleRequests, describePostSaleRequests } from "./post-sale-shared";

/*
 * Post-sale of a paid order (cancel, refund, exchange, problem): the agent understands the request
 * and records it; the responsible decides with one tap; the agent tells the customer. Money never
 * moves here: an approved refund is made by the company in its own payment account.
 */

type JsonRecord = Record<string, unknown>;
type OrderRow = {
  id: string; organization_id: string; lead_id: string | null; conversation_id: string | null; customer_name: string | null;
  total: string | null; payment_status: string | null; status: string | null; metadata: JsonRecord | null; created_at?: string | null;
};

const record = (value: unknown): JsonRecord => value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const orderSelect = "id, organization_id, lead_id, conversation_id, customer_name, total, payment_status, status, metadata, created_at";
const actionCodes = { a: "approved", d: "declined", h: "human" } as const;
const buttonPattern = /^psr:([0-9a-f-]{36}):([0-9a-f]{10}):([adh])$/i;

export const postSaleToolDeclaration = {
  name: "solicitar_pos_venda",
  description: "Registra um pedido de pós-venda de um pedido JÁ PAGO e leva ao responsável da loja, que decide: cancelamento, reembolso, troca ou problema com o pedido/serviço. Use quando o cliente pedir isso com quaisquer palavras. Você não aprova nem recusa: só registra e o responsável decide. Para pedido ainda não pago use cancelar_pedido.",
  parameters: { type: "object", properties: {
    pedido: { type: "string", description: "Código do pedido pago (os 8 caracteres após 'pedido' na lista de pedidos do cliente)." },
    tipo: { type: "string", enum: requestTypes, description: "cancelamento, reembolso, troca ou problema." },
    motivo: { type: "string", description: "O motivo do cliente, em uma frase." },
    resumo: { type: "string", description: "Resumo curto para o responsável já entender o caso." },
  }, required: ["pedido", "tipo", "motivo"] },
};

export const postSaleToolInstructionLines = [
  "PÓS-VENDA DE PEDIDO PAGO:",
  "- Se o cliente pedir cancelamento, reembolso, troca ou relatar problema num pedido já pago, use solicitar_pos_venda com o pedido certo. Se não estiver claro qual pedido ou o que ele quer, pergunte antes.",
  "- Depois da confirmação da ferramenta, diga que registrou e passou ao responsável, que decide e que você avisa por aqui. Nunca prometa reembolso, estorno, prazo ou aprovação.",
  "- Remarcar ou cancelar um horário agendado é com as ferramentas de agenda, não com esta.",
];

export function postSaleChoices(orderId: string, requestId: string) {
  return [`Aprovar|psr:${orderId}:${requestId}:a`, `Recusar|psr:${orderId}:${requestId}:d`, `Vou falar com o cliente|psr:${orderId}:${requestId}:h`];
}

export function readPostSaleButton(payload: unknown): { orderId: string; requestId: string; status: Exclude<PostSaleRequestStatus, "open"> } | null {
  const match = readButtonId(payload, buttonPattern);
  return match ? { orderId: match[1].toLowerCase(), requestId: match[2].toLowerCase(), status: actionCodes[match[3].toLowerCase() as keyof typeof actionCodes] } : null;
}

export async function createPostSaleRequest(client: SupabaseClient, input: {
  organizationId: string; instanceId: string; leadId: string; agentId: string; runId: string; leadName: string | null; args: JsonRecord;
}): Promise<JsonRecord> {
  const fail = (motivo: string) => ({ ok: false, motivo });
  const reference = text(input.args.pedido)?.replace(/^#/, "").toLowerCase() ?? "";
  const type = text(input.args.tipo)?.toLowerCase() as PostSaleRequestType | undefined;
  const reason = text(input.args.motivo)?.slice(0, 300) ?? "";
  const summary = text(input.args.resumo)?.slice(0, 600) ?? null;
  if (!type || !requestTypes.includes(type)) return fail("Informe o tipo: cancelamento, reembolso, troca ou problema.");
  if (!/^[0-9a-f]{6,36}$/.test(reference)) return fail("Informe o código do pedido como aparece na lista de pedidos do cliente.");
  if (!reason) return fail("Pergunte ao cliente o motivo antes de registrar.");
  const { data } = await client.from("sales_catalog_orders").select(orderSelect).eq("organization_id", input.organizationId).eq("lead_id", input.leadId)
    .order("created_at", { ascending: false }).limit(30);
  const order = ((data ?? []) as OrderRow[]).find(row => row.id.toLowerCase().startsWith(reference));
  if (!order) return fail("Não encontrei esse pedido entre os pedidos deste cliente. Confira o código.");
  if (order.payment_status !== "confirmed") return fail("Esse pedido não está pago. Para pedido não pago use cancelar_pedido; nada foi registrado.");

  const metadata = record(order.metadata);
  const requests = readPostSaleRequests(metadata);
  const id = createHash("sha256").update(`${input.runId}:${order.id}:${type}`).digest("hex").slice(0, 10);
  const existing = requests.find(request => request.id === id) ?? requests.find(request => request.type === type && request.status === "open");
  if (existing) return { ok: true, mensagem: `Esse pedido de ${typeLabels[type]} já estava registrado e com o responsável (${statusLabels[existing.status]}). Diga isso ao cliente, sem prometer resultado.` };

  const phones = await resolvePhones(client, order, input.organizationId, input.agentId);
  if (!phones.length) return fail("A loja não tem responsável cadastrado para receber o pedido. Nada foi registrado; diga ao cliente que a loja vai entrar em contato e chame o responsável se puder.");
  const instance = await loadInstanceToken(client, input.organizationId, input.instanceId);
  if (!instance) return fail("Não foi possível falar com o responsável agora. Nada foi registrado.");

  const now = new Date().toISOString();
  const request: PostSaleRequest = { id, type, reason, summary, status: "open", requested_at: now, decided_at: null, decided_by: null, notified_phones: phones, run_id: input.runId };
  await saveRequests(client, order, [...requests, request]);
  const credentials = await loadUazapiCredentials(client);
  const items = await client.from("sales_catalog_order_items").select("title, quantity").eq("organization_id", input.organizationId).eq("order_id", order.id);
  const itemText = ((items.data ?? []) as Array<{ title: string; quantity: number | null }>).map(item => `${item.quantity ?? 1}x ${item.title}`).join(", ");
  const customer = input.leadName ?? order.customer_name ?? "Cliente";
  const body = [
    `Pós-venda — ${customer} pede ${typeLabels[type]}`,
    `Pedido ${order.id.slice(0, 8)}${itemText ? `: ${itemText}` : ""}${order.total ? ` — R$ ${order.total}` : ""} (pago).`,
    `Motivo: ${reason}`,
    summary ? `Resumo: ${summary}` : "",
    "",
    type === "reembolso" || type === "cancelamento"
      ? "Aprovar: eu aviso o cliente que foi aceito (o estorno você faz no seu meio de pagamento). Recusar: eu explico ao cliente. Vou falar com o cliente: pauso o atendimento automático para você assumir."
      : "Aprovar: eu aviso o cliente que foi aceito. Recusar: eu explico ao cliente. Vou falar com o cliente: pauso o atendimento automático para você assumir.",
  ].filter(line => line !== null).join("\n").replace(/\n{3,}/g, "\n\n");
  let delivered = 0;
  for (const phone of phones) {
    if (await sendMenu(client, credentials, instance, phone, body, postSaleChoices(order.id, id), `post_sale_${order.id.slice(0, 8)}_${id}`)) delivered += 1;
  }
  await client.from("intelligence_events").insert({
    scope: "organization", organization_id: order.organization_id, source_type: "sales_catalog_order", source_id: order.id,
    event_type: "sales_catalog.post_sale_requested", title: `Pedido ${order.id.slice(0, 8)}: ${typeLabels[type]} solicitado`,
    summary: `O cliente pediu ${typeLabels[type]}: ${reason}`, confidence: 1, visibility: "organization",
    tags: ["sales_catalog", "sales_catalog_order", "post_sale", "whatsapp"], payload: { request_id: id, type, delivered, run_id: input.runId },
  }).then(() => undefined, () => undefined);
  if (!delivered) return { ok: true, mensagem: "Pedido registrado, mas o aviso ao responsável não saiu agora; ele verá no painel. Diga ao cliente que registrou e que a loja retorna por aqui, sem prometer resultado nem prazo." };
  return { ok: true, mensagem: "Pedido registrado e enviado ao responsável, que decide. Diga ao cliente, com suas palavras, que passou o caso ao responsável e que avisa por aqui assim que ele decidir. Não prometa reembolso, aprovação nem prazo." };
}

/**
 * The responsible tapped Aprovar, Recusar or "Vou falar com o cliente". Returns true when the message
 * was such a button and must not reach the agent as a lead message.
 */
export async function handleResponsiblePostSaleReply(client: SupabaseClient, input: {
  organizationId: string; instanceId: string; phone: string | null; payload: unknown;
}): Promise<boolean> {
  const button = readPostSaleButton(input.payload);
  if (!button || !input.phone) return false;
  const { data } = await client.from("sales_catalog_orders").select(orderSelect).eq("organization_id", input.organizationId).eq("id", button.orderId).maybeSingle();
  const order = data as OrderRow | null;
  if (!order) return true;
  const requests = readPostSaleRequests(order.metadata);
  const request = requests.find(item => item.id === button.requestId);
  // Only a phone that received this request can decide it.
  if (!request || !request.notified_phones.some(phone => sameAttendancePhone(phone, input.phone))) return true;
  const instance = await loadInstanceToken(client, input.organizationId, input.instanceId);
  if (!instance) return true;
  const credentials = await loadUazapiCredentials(client);
  const reply = (body: string) => sendText(client, credentials, instance, input.phone!, body, `post_sale_ack_${request.id}_${Date.now()}`);
  if (request.status !== "open") {
    await reply(`Esse pedido de ${typeLabels[request.type]} já foi decidido: ${statusLabels[request.status]}.`);
    return true;
  }
  const now = new Date().toISOString();
  Object.assign(request, { status: button.status, decided_at: now, decided_by: input.phone });
  await saveRequests(client, order, requests);
  await client.from("intelligence_events").insert({
    scope: "organization", organization_id: order.organization_id, source_type: "sales_catalog_order", source_id: order.id,
    event_type: "sales_catalog.post_sale_decided", title: `Pedido ${order.id.slice(0, 8)}: ${typeLabels[request.type]} ${statusLabels[button.status]}`,
    summary: `O responsável decidiu: ${statusLabels[button.status]}.`, confidence: 1, visibility: "organization",
    tags: ["sales_catalog", "sales_catalog_order", "post_sale", "whatsapp", "agent_responsible"], payload: { request_id: request.id, status: button.status, by_phone: input.phone },
  }).then(() => undefined, () => undefined);

  if (button.status === "human" && order.conversation_id) await pauseForResponsible(client, order, instance.metadata, request);
  const outcome = await notifyLead(client, { order, request, credentials });
  const name = outcome.leadName ?? "o cliente";
  const acks: Record<typeof button.status, string> = {
    approved: outcome.sent
      ? `✓ Avisei ${name} que o ${typeLabels[request.type]} foi aprovado.${request.type === "reembolso" || request.type === "cancelamento" ? " Lembre de fazer o estorno no seu meio de pagamento." : ""}`
      : `Registrei a aprovação, mas não consegui avisar ${name} agora. Confira a conversa no painel.`,
    declined: outcome.sent ? `✓ Avisei ${name} que o pedido não foi aprovado.` : `Registrei a recusa, mas não consegui avisar ${name} agora. Confira a conversa no painel.`,
    human: `✓ Pausei o atendimento automático com ${name}. Pode responder pela conversa da loja (painel de atendimento).${outcome.sent ? " Avisei que você vai falar com ele." : ""}`,
  };
  await reply(acks[button.status]);
  return true;
}

async function notifyLead(client: SupabaseClient, input: { order: OrderRow; request: PostSaleRequest; credentials: UazapiCredentials }) {
  const { order, request } = input;
  if (!order.conversation_id || !order.lead_id) return { sent: false, leadName: null };
  if (!(await getContractAccess(order.organization_id, client)).allowed) return { sent: false, leadName: null };
  const [conversation, lead] = await Promise.all([
    client.from("conversations").select("id, whatsapp_instance_id, provider_chat_id").eq("organization_id", order.organization_id).eq("id", order.conversation_id).maybeSingle(),
    client.from("leads").select("id, display_name, phone_number, metadata").eq("organization_id", order.organization_id).eq("id", order.lead_id).maybeSingle(),
  ]);
  const conversationRow = conversation.data as { id: string; whatsapp_instance_id: string | null; provider_chat_id: string | null } | null;
  const leadRow = lead.data as { id: string; display_name: string | null; phone_number: string | null; metadata: JsonRecord | null } | null;
  const firstName = (text(record(leadRow?.metadata).customer_name) ?? order.customer_name ?? leadRow?.display_name)?.split(/\s+/)[0] ?? null;
  if (!conversationRow?.whatsapp_instance_id || !leadRow) return { sent: false, leadName: firstName };
  const phone = leadRow.phone_number ?? conversationRow.provider_chat_id;
  const instance = phone ? await loadInstanceToken(client, order.organization_id, conversationRow.whatsapp_instance_id) : null;
  if (!phone || !instance) return { sent: false, leadName: firstName };
  const events: Record<Exclude<PostSaleRequestStatus, "open">, string> = {
    approved: `o responsável da loja aprovou o pedido de ${typeLabels[request.type]} do cliente`,
    declined: `o responsável da loja não aprovou o pedido de ${typeLabels[request.type]} do cliente`,
    human: `o responsável da loja vai falar pessoalmente com o cliente sobre o pedido de ${typeLabels[request.type]}`,
  };
  const status = request.status as Exclude<PostSaleRequestStatus, "open">;
  const generated = await generateAgentEventNotice(client, {
    organizationId: order.organization_id, agentId: text(instance.metadata.agent_id), conversationId: conversationRow.id, leadId: leadRow.id, firstName,
    event: events[status],
    facts: [
      `Pedido ${order.id.slice(0, 8)}${order.total ? `, total R$ ${order.total}` : ""}. Motivo informado pelo cliente: ${request.reason}.`,
      status === "approved" && (request.type === "reembolso" || request.type === "cancelamento")
        ? "O estorno é feito pela loja no meio de pagamento usado. Não informe prazo nem valor diferente do pedido."
        : status === "declined" ? "Não invente o motivo da recusa. Seja cuidadoso e diga que o responsável pode conversar se o cliente quiser." : "Não prometa prazo.",
    ],
    instruction: "Avise o cliente sobre a decisão, sem pedir dados.",
    requestId: `post-sale:${order.id}:${request.id}:${status}`, source: "post_sale_decision",
  }).catch(() => null);
  const body = generated && generated.length <= 500 && !/https?:\/\//i.test(generated) ? generated : fallbackLeadText(status, request.type, firstName);
  const response = await sendText(client, input.credentials, instance, phone, body, `post_sale_${order.id.slice(0, 8)}_${request.id}_${status}`);
  if (!response) return { sent: false, leadName: firstName };
  // Everything leaving the agent's number goes into the lead's file, so the agent continues from it.
  await client.from("conversation_messages").insert({
    organization_id: order.organization_id, conversation_id: conversationRow.id, lead_id: leadRow.id, whatsapp_instance_id: instance.id,
    provider: "uazapi", provider_message_id: findMessageId(response), provider_chat_id: conversationRow.provider_chat_id,
    direction: "outbound", message_type: "text", text_content: body, occurred_at: new Date().toISOString(),
    payload: {
      delivery_source: "post_sale_decision", author_type: generated ? "ai" : "system", author_label: generated ? "Agente IA" : "Sistema",
      author_source: "post_sale_decision", origin_channel: "whatsapp", origin_source: "connectyhub_ai_whatsapp",
      sales_catalog_order_id: order.id, post_sale_request_id: request.id, post_sale_status: status,
    },
  });
  return { sent: true, leadName: firstName };
}

export function fallbackLeadText(status: Exclude<PostSaleRequestStatus, "open">, type: PostSaleRequestType, firstName: string | null) {
  const hello = firstName ? `${firstName}, ` : "";
  if (status === "approved") return `${hello}o responsável aprovou o seu pedido de ${typeLabels[type]}.${type === "reembolso" || type === "cancelamento" ? " O estorno é feito pela loja no mesmo meio de pagamento." : ""}`;
  if (status === "declined") return `${hello}o responsável analisou e não aprovou o seu pedido de ${typeLabels[type]}. Se quiser, ele conversa com você por aqui.`;
  return `${hello}o responsável vai falar com você por aqui sobre o seu pedido de ${typeLabels[type]}.`;
}

async function pauseForResponsible(client: SupabaseClient, order: OrderRow, instanceMetadata: JsonRecord, request: PostSaleRequest) {
  const minutes = Number(record(instanceMetadata.behavior_config).humanInterventionMinutes) || 120;
  const { data } = await client.from("conversations").select("metadata").eq("organization_id", order.organization_id).eq("id", order.conversation_id!).maybeSingle();
  const metadata = record(record(data).metadata);
  const now = new Date().toISOString();
  await client.from("conversations").update({ metadata: { ...metadata, human_intervention: {
    ...record(metadata.human_intervention), active: true, reason: "post_sale_responsible", source: "responsible_button", status: "awaiting_human",
    requested_at: now, sales_catalog_order_id: order.id, post_sale_request_id: request.id,
    paused_until: new Date(Date.now() + minutes * 60000).toISOString(), updated_at: now,
  } } }).eq("organization_id", order.organization_id).eq("id", order.conversation_id!);
}

async function resolvePhones(client: SupabaseClient, order: OrderRow, organizationId: string, agentId: string) {
  const notified = record(order.metadata).payment_responsible_whatsapp_notified_phones;
  if (Array.isArray(notified) && notified.length) return [...new Set(notified.filter((phone): phone is string => typeof phone === "string" && phone.length > 0))];
  const { data } = await client.from("agent_registry").select("metadata").eq("organization_id", organizationId).eq("id", agentId).maybeSingle();
  return [...new Set(readAgentResponsibleHumans(record(data).metadata).filter(person => person.phone && (person.notifySales || person.notifyOperational)).map(person => person.phone))];
}

async function saveRequests(client: SupabaseClient, order: OrderRow, requests: PostSaleRequest[]) {
  const { data } = await client.from("sales_catalog_orders").select("metadata").eq("organization_id", order.organization_id).eq("id", order.id).maybeSingle();
  const metadata = { ...record(record(data).metadata), post_sale_requests: requests };
  const { error } = await client.from("sales_catalog_orders").update({ metadata }).eq("organization_id", order.organization_id).eq("id", order.id);
  if (error) throw new Error(`Não foi possível registrar o pós-venda: ${error.message}`);
  order.metadata = metadata;
}

async function loadInstanceToken(client: SupabaseClient, organizationId: string, instanceId: string) {
  const { data } = await client.from("whatsapp_instances").select("id, instance_token_encrypted, metadata").eq("organization_id", organizationId).eq("id", instanceId).maybeSingle();
  const row = data as { id: string; instance_token_encrypted: string | null; metadata: JsonRecord | null } | null;
  const token = row?.instance_token_encrypted ? decryptCredentialValue(row.instance_token_encrypted) : null;
  return row && token ? { id: row.id, token, metadata: record(row.metadata) } : null;
}

async function sendMenu(client: SupabaseClient, credentials: UazapiCredentials, instance: { id: string; token: string }, phone: string, body: string, choices: string[], trackId: string) {
  const response = await fetchWhatsappOutbound(`${credentials.baseUrl}/send/menu`, {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", token: instance.token },
    body: JSON.stringify({ number: phone, type: "button", text: body, choices, readchat: true, track_source: "connectyhub", track_id: trackId }), cache: "no-store",
  }, { instanceId: instance.id, client }).catch(() => null);
  if (response?.ok) return true;
  // Without buttons the responsible still gets the case and decides in the panel.
  return Boolean(await sendText(client, credentials, instance, phone, `${body.split("\n\n")[0]}\n\nResponda pelo painel de atendimento.`, trackId));
}

async function sendText(client: SupabaseClient, credentials: UazapiCredentials, instance: { id: string; token: string }, phone: string, body: string, trackId: string) {
  const response = await fetchWhatsappOutbound(`${credentials.baseUrl}/send/text`, {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", token: instance.token },
    body: JSON.stringify({ number: phone, text: body, linkPreview: false, track_source: "connectyhub", track_id: trackId }), cache: "no-store",
  }, { instanceId: instance.id, client }).catch(() => null);
  if (!response?.ok) return null;
  return await response.json().catch(() => ({})) as unknown;
}

function findMessageId(value: unknown): string | null {
  const root = record(value);
  return text(root.messageid) ?? text(root.messageId) ?? text(root.id) ?? text(record(root.message).id) ?? null;
}
