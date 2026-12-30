import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeBrazilianWhatsappPhone } from "@/lib/agents/responsible-human";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { generateAgentEventNotice } from "@/lib/whatsapp/agent-event-notice";
import { resolveConversationSender } from "@/lib/whatsapp/conversation-sender";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { chargeNames, heldUntil, reais, refundRule, type AgendaCharge } from "./agenda-charge-view";

type Row = AgendaCharge & { pix_code: string | null; tell: "pix" | "expired" | "late" | "refunded"; tell_tries: number };

export function pixMessage(input: { mode: AgendaCharge["mode"]; amount: number | string; refundHours: number; service: string; when: string; until: string }) {
  return [`${chargeNames[input.mode]} · ${reais(input.amount)}`, `${input.service}\n📅 ${input.when}`,
    `Guardei esse horário para você até ${input.until}. Quando o Pix cair, eu confirmo por aqui.`, refundRule(input.refundHours)].join("\n\n");
}

/** What the customer still has to be told about a payment. Each one is taken before it is sent, so nobody gets it twice. */
export async function deliverChargeMessages(client: SupabaseClient, chargeId?: string) {
  let query = client.from("customer_agenda_charges").select("*").in("tell", ["pix", "expired", "late", "refunded"]).order("tell_after").limit(20);
  query = chargeId ? query.eq("id", chargeId) : query.lte("tell_after", new Date().toISOString());
  const due = await query;
  if (due.error) throw new Error(due.error.message);
  let sent = 0;
  for (const row of (due.data ?? []) as Row[]) {
    const claim = await client.from("customer_agenda_charges").update({ tell: null }).eq("id", row.id).eq("tell", row.tell).select("id").maybeSingle();
    if (claim.error || !claim.data) continue;
    // A code that can no longer be paid is not sent.
    if (row.tell === "pix" && (row.status !== "waiting" || !row.pix_code || Date.parse(row.expires_at) <= Date.now())) continue;
    let delivered: "sent" | "refused" | "uncertain";
    try { delivered = await deliver(client, row); } catch (error) {
      delivered = /timeout|aborted/i.test(error instanceof Error ? `${error.name} ${error.message}` : "") ? "uncertain" : "refused";
    }
    if (delivered === "sent") sent++;
    // Only a clear refusal is tried again: with a doubt it may already be on the customer's phone.
    if (delivered === "refused") await client.from("customer_agenda_charges").update(row.tell_tries < 3
      ? { tell: row.tell, tell_tries: row.tell_tries + 1, tell_after: new Date(Date.now() + 120000).toISOString() } : { problem: "message_not_delivered" }).eq("id", row.id).is("tell", null);
  }
  return { sent };
}

/** Right after a payment: the confirmation should not wait for the next round. The round repeats whatever fails here. */
export async function deliverAfterCharge(client: SupabaseClient) {
  try {
    await deliverChargeMessages(client);
    const { prepareAgendaNotifications, queueAgendaNotifications } = await import("./agenda-notifications");
    await prepareAgendaNotifications(client);
    await queueAgendaNotifications(client);
  } catch (error) { console.error("agenda_charge_notice_failed", error instanceof Error ? error.message : "unknown"); }
}

async function deliver(client: SupabaseClient, row: Row): Promise<"sent" | "refused" | "uncertain"> {
  const org = row.organization_id;
  const [lead, resource, settings, organization] = await Promise.all([
    client.from("leads").select("display_name,phone_number").eq("organization_id", org).eq("id", row.lead_id).maybeSingle(),
    client.from("customer_agenda_resources").select("name,service_name,kind").eq("organization_id", org).eq("id", row.resource_id).maybeSingle(),
    client.from("customer_agenda_settings").select("timezone").eq("organization_id", org).maybeSingle(),
    client.from("organizations").select("name").eq("id", org).maybeSingle(),
  ]);
  const phone = normalizeBrazilianWhatsappPhone(lead.data?.phone_number ?? "");
  const sender = await resolveConversationSender(client, { organizationId: org, leadId: row.lead_id, conversationId: row.conversation_id, agentId: row.agent_id });
  if (!phone || !resource.data || !sender?.whatsappInstanceId) return "refused";
  const instance = await client.from("whatsapp_instances").select("id,instance_token_encrypted").eq("organization_id", org).eq("id", sender.whatsappInstanceId).eq("status", "connected").maybeSingle();
  if (instance.error || !instance.data?.instance_token_encrypted) return "refused";
  const timezone = settings.data?.timezone || "America/Sao_Paulo", at = new Date(row.starts_at);
  const hour = (date: Date) => date.toLocaleTimeString("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  const when = `${at.toLocaleDateString("pt-BR", { timeZone: timezone, weekday: "long", day: "2-digit", month: "2-digit" })}, às ${hour(at)}`;
  const service = `${resource.data.service_name || resource.data.name}${resource.data.kind === "service" && resource.data.name !== resource.data.service_name ? ` · ${resource.data.name}` : ""}${row.party_size > 1 ? ` · ${row.party_size} pessoas` : ""}`;
  const credentials = await loadUazapiCredentials(client), token = decryptCredentialValue(instance.data.instance_token_encrypted), instanceId = String(instance.data.id);
  const conversationId = row.conversation_id ?? sender.conversation?.id ?? null;
  const post = (path: string, body: Record<string, unknown>) => fetchWhatsappOutbound(`${credentials.baseUrl}${path}`, { method: "POST", headers: { "Content-Type": "application/json", token },
    signal: AbortSignal.timeout(25000), body: JSON.stringify({ number: phone, track_source: "connectyhub", track_id: `agenda_charge_${row.id}_${row.tell}`, ...body }) }, { instanceId, client });
  const keep = async (text: string, type: string, ai: boolean) => {
    if (conversationId) await client.from("conversation_messages").insert({ organization_id: org, conversation_id: conversationId, lead_id: row.lead_id, whatsapp_instance_id: instanceId, provider: "uazapi",
      direction: "outbound", message_type: type, text_content: text, occurred_at: new Date().toISOString(),
      payload: { delivery_source: "customer_agenda_charge", author_type: ai ? "ai" : "system", author_label: ai ? "Agente IA" : "Sistema", charge_id: row.id, charge_notice: row.tell } });
  };
  if (row.tell === "pix") {
    const text = pixMessage({ mode: row.mode, amount: row.amount, refundHours: row.refund_hours, service, when, until: heldUntil(row.expires_at, timezone) });
    const button = await post("/send/menu", { type: "button", text, choices: [`Copiar Pix|copy:${row.pix_code}`], footerText: organization.data?.name ?? "Agenda" });
    if (!button.ok) {
      // The button was refused: the code goes alone in a message, easy to copy.
      if (button.status >= 500) return "uncertain";
      const intro = await post("/send/text", { text: `${text}\n\nO código Pix vai na próxima mensagem.`, linkPreview: false });
      if (!intro.ok) return "refused";
      await post("/send/text", { text: row.pix_code, linkPreview: false });
    }
    await keep(text, button.ok ? "interactive" : "text", false);
    return "sent";
  }
  const firstName = (lead.data?.display_name ?? "").trim().split(/\s+/)[0] || null, value = `${chargeNames[row.mode]} de ${reais(row.amount)}`;
  const plans: Record<Exclude<Row["tell"], "pix">, [event: string, instruction: string, fallback: string]> = {
    expired: ["o prazo do Pix para reservar terminou sem pagamento e o horário foi liberado", "Diga com gentileza que o prazo terminou, que o horário voltou a ficar livre e que o código antigo não deve mais ser pago. Pergunte se ele ainda quer reservar.",
      `O prazo do Pix terminou e o horário de ${service}, ${when}, voltou a ficar livre. Não use mais aquele código. Ainda quer reservar?`],
    late: ["o cliente pagou, mas o prazo já tinha passado e o horário não está mais livre", "Diga que o pagamento chegou, que o horário não está mais livre e que o dinheiro está garantido. Pergunte se ele prefere escolher outro horário, sem pagar de novo, ou receber o dinheiro de volta.",
      `Recebi seu pagamento, mas o horário de ${when} já não está mais livre. Você prefere escolher outro horário, sem pagar de novo, ou receber o dinheiro de volta?`],
    refunded: ["a empresa devolveu o dinheiro da reserva ao cliente", "Diga que a devolução foi feita e o valor. Não prometa hora exata para aparecer na conta.", `Pronto, a devolução de ${reais(row.amount)} foi feita. O valor volta para a conta de onde saiu o Pix.`],
  };
  const [event, instruction, fallback] = plans[row.tell];
  const generated = conversationId ? await generateAgentEventNotice(client, { organizationId: org, agentId: row.agent_id, conversationId, leadId: row.lead_id, firstName, event,
    facts: [`Reserva: ${service}, ${when} (horário local).`, `Valor: ${value}.`], instruction, requestId: `agenda-charge:${row.id}:${row.tell}`, source: "customer_agenda_charge" }).catch(() => null) : null;
  const text = generated ?? fallback, response = await post("/send/text", { text, linkPreview: false });
  if (!response.ok) return response.status >= 500 ? "uncertain" : "refused";
  await keep(text, "text", !!generated);
  return "sent";
}
