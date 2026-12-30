import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidCnpj, isValidCpf } from "@/lib/account/signup-completion";
import { updateLeadMetadata } from "@/lib/leads/metadata-update";
import { resolveCheckoutCustomer } from "@/lib/sales-catalog/checkout-customer";
import { loadAsaasIntegrationSecrets } from "@/lib/sales-catalog/asaas";
import { poolAppointments, type AgendaResource } from "./agenda";
import { askRefund, chargeFor, chargesReady, dropCharge, leadCharges, reconcileCharge, startCharge } from "./agenda-charges";
import { chargeExplained, chargeNames, chargeRules, heldUntil, reais, refundDeadline, refundRule, type AgendaCharge } from "./agenda-charge-view";

type Result = Record<string, unknown>;
type Terms = NonNullable<Awaited<ReturnType<typeof chargeFor>>>;
const no = (motivo: string, extra: Result = {}): Result => ({ ok: false, motivo, ...extra });

export const chargeToolDeclarations = [
  {
    name: "reservar_com_pix",
    description: "Guarda o horário e gera o Pix de um atendimento que é reservado com pagamento. Use só depois que o cliente escolheu dia e hora, soube o valor e a regra de devolução e aceitou. O sistema envia o código logo depois da sua resposta. A reserva só existe quando o Pix cair.",
    parameters: { type: "object", properties: {
      servico: { type: "string", description: "Serviço (S1...) do contexto." },
      profissional: { type: "string", description: "Pessoa que o cliente pediu (P1, P2...). Omita quando qualquer pessoa livre servir." },
      item: { type: "string", description: "Item do catálogo (I1...), se houver." },
      inicio: { type: "string", description: "Início no formato ISO 8601 com fuso, ex.: 2026-12-08T15:00:00-03:00." },
      pessoas: { type: "integer", description: "Número de pessoas, só para reserva de mesa." },
      nome_cliente: { type: "string", description: "Nome completo que o cliente informou, se ainda não estiver no cadastro." },
      cpf: { type: "string", description: "CPF ou CNPJ que o cliente informou para o Pix. Omita se o contexto disser que já está no cadastro." },
      aceitou_condicoes: { type: "boolean", description: "Verdadeiro só depois que o cliente soube o valor e a regra de devolução e disse que aceita." },
    }, required: ["inicio", "aceitou_condicoes"] },
  },
  {
    name: "pagamento_da_reserva",
    description: "Cuida do pagamento de uma reserva que já aparece no contexto: conferir (o cliente disse que pagou), reenviar_codigo (não achou o código), desistir (não quer mais pagar; o horário é liberado e o código deixa de valer) ou pedir_devolucao (pagou depois do prazo e prefere o dinheiro de volta).",
    parameters: { type: "object", properties: { acao: { type: "string", enum: ["conferir", "reenviar_codigo", "desistir", "pedir_devolucao"] } }, required: ["acao"] },
  },
];
export const chargeInstructionLines = [
  "RESERVA COM PAGAMENTO:",
  "- Nos serviços marcados como RESERVA PAGA, não use agendar_horario para reservar. Ache o horário com ver_horarios, diga o valor, para que ele serve (se desconta no dia, se é o valor inteiro ou se é só uma taxa) e a regra de devolução, e pergunte se pode gerar o Pix.",
  "- Com o aceite, peça o que faltar (nome completo e CPF, que o Pix exige) e use reservar_com_pix. Não escreva o código Pix nem link: o sistema envia em seguida.",
  "- Enquanto o Pix não cair, diga que o horário está guardado até a hora informada, nunca que está reservado, agendado ou confirmado. Quando o pagamento chegar, o sistema confirma por aqui.",
  "- Se ele disser que pagou, use pagamento_da_reserva com conferir. Comprovante ou print não confirma pagamento.",
  "- Não mude o valor nem a regra, não prometa desconto nem data para o dinheiro voltar. Quem faz a devolução é a equipe.",
];

/** Everything the agent may say and do about paid bookings with this customer. */
export async function prepareChargeTools(input: { client: SupabaseClient; org: string; leadId: string; conversationId: string; agentId: string; runId: string; voice?: boolean; timezone: string; allowed: boolean; groups: AgendaResource[][] }) {
  const { client, org, leadId } = input;
  const priced = input.allowed ? input.groups.filter(group => chargeRules(group)) : [];
  const [charges, ready, lead, terms] = await Promise.all([
    leadCharges(client, org, leadId),
    priced.length ? chargesReady(client, org) : false,
    client.from("leads").select("display_name,phone_number,metadata").eq("organization_id", org).eq("id", leadId).maybeSingle(),
    Promise.all(input.groups.map(group => priced.includes(group) ? chargeFor(client, org, group, leadId, 1) : null)),
  ]);
  const payer = resolveCheckoutCustomer({ id: leadId }, lead.data as never);
  const validDocument = (value: string | null | undefined) => !!value && (isValidCpf(value) || isValidCnpj(value));
  const known = validDocument(payer.customer_document);
  const waiting = charges.find(charge => charge.status === "waiting" && Date.parse(charge.expires_at) > Date.now());
  const credit = charges.find(charge => charge.money === "credit");
  const canPay = !input.voice && ready;
  const label = (at: string | number) => new Date(at).toLocaleString("pt-BR", { timeZone: input.timezone, weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const clock = (at: string) => heldUntil(at, input.timezone);
  const nameOf = (resourceId: string) => { const found = input.groups.flat().find(resource => resource.id === resourceId); return found?.service_name || found?.name || "atendimento"; };
  const termsText = (rule: Terms) => ({ valor: chargeExplained(rule.mode, rule.total), regra_de_devolucao: refundRule(rule.refundHours), horario_guardado_por: `${rule.holdMinutes} minutos` });
  const state = { pixChargeId: undefined as string | undefined };
  const active = terms.some(Boolean) || !!waiting || !!credit || charges.length > 0;

  const contextLines = [
    ...(terms.some(Boolean) ? canPay ? chargeInstructionLines
      : [input.voice ? "Os serviços marcados como RESERVA PAGA são reservados com Pix, por mensagem no WhatsApp: na ligação, explique o valor e a regra e diga que a reserva continua por mensagem. Não grave nem diga que reservou."
        : "Os serviços marcados como RESERVA PAGA não podem ser reservados por aqui agora: o pagamento está indisponível. Não invente outra forma de pagar; chame o responsável."] : []),
    terms.some(Boolean) && canPay ? (known ? "CPF para o Pix: já está no cadastro, não peça." : "CPF para o Pix: falta. Peça só depois que ele aceitar o valor.") : "",
    waiting ? `PIX AGUARDANDO PAGAMENTO: ${chargeNames[waiting.mode]} de ${reais(waiting.amount)}, ${nameOf(waiting.resource_id)} em ${label(waiting.starts_at)}. Horário guardado até ${clock(waiting.expires_at)}. Ainda não há reserva. Se ele quiser outro horário, use reservar_com_pix com o novo horário: o Pix antigo deixa de valer.` : "",
    credit ? `PAGAMENTO SEM HORÁRIO: ele pagou ${reais(credit.amount)} (${chargeNames[credit.mode]}) por ${nameOf(credit.resource_id)}, mas o horário já não estava livre. Ele pode escolher outro horário do mesmo serviço sem pagar de novo, com agendar_horario${credit.party_size > 1 ? ` e pessoas ${credit.party_size}` : ""}, ou pedir o dinheiro de volta com pagamento_da_reserva.` : "",
    charges.some(charge => charge.money === "refund_due" || charge.money === "refunding") ? `Devolução pendente a este cliente: ${charges.filter(charge => charge.money === "refund_due" || charge.money === "refunding").map(charge => reais(charge.amount)).join(" e ")}. A equipe faz a devolução; não prometa data.` : "",
  ].filter(Boolean);

  const held = (bookingId: string) => charges.find(charge => charge.booking_id === bookingId && charge.money === "held");
  /** The customer must have read the price in this conversation; a yes to something never said is not a yes. */
  async function wasTold(total: number) {
    const messages = await client.from("conversation_messages").select("text_content").eq("organization_id", org).eq("conversation_id", input.conversationId).eq("direction", "outbound").order("occurred_at", { ascending: false }).limit(15);
    if (messages.error) return false;
    const whole = Number.isInteger(total) ? String(total) : null, exact = total.toFixed(2).replace(".", ",");
    return ((messages.data ?? []) as Array<{ text_content: string | null }>).some(message => {
      const said = (message.text_content ?? "").replace(/[\s.]/g, "");
      return new RegExp(`(?<!\\d)${exact}(?!\\d)`).test(said) || !!whole && new RegExp(`(?:R\\$${whole}(?![\\d,])|(?<!\\d)${whole}reais)`, "i").test(said);
    });
  }

  async function pay(target: { pool: AgendaResource[]; start: Date; party: number; item: { id: string; title: string } | null; name: string | null; document: unknown; accepted: unknown; alternatives: () => Promise<unknown> }): Promise<Result> {
    const rule = await chargeFor(client, org, target.pool, leadId, target.party);
    if (!rule) return no("Para este cliente a reserva deste serviço não tem cobrança: use agendar_horario.");
    if (!canPay) return no("O pagamento da reserva está indisponível agora. Nada foi reservado; chame o responsável.");
    if (target.accepted !== true || !await wasTold(rule.total)) return no("Antes do Pix, diga ao cliente o valor e a regra de devolução e pergunte se pode gerar. Nada foi reservado.", termsText(rule));
    if (!target.name) return no("Falta o nome do cliente. Pergunte o nome completo; nada foi reservado.");
    const informed = typeof target.document === "string" ? target.document.replace(/\D/g, "") : "";
    if (informed && !validDocument(informed)) return no("O CPF informado não confere. Peça para o cliente conferir os números; nada foi reservado.");
    const document = informed || (known ? payer.customer_document!.replace(/\D/g, "") : "");
    if (!document) return no("Falta o CPF do cliente, que o Pix exige. Peça o CPF; nada foi reservado.");
    if (waiting) {
      if (Date.parse(waiting.starts_at) === target.start.getTime() && target.pool.some(resource => resource.id === waiting.resource_id) && waiting.party_size === target.party) return resend(waiting);
      let dropped: boolean;
      try { dropped = await dropCharge(client, waiting); } catch { return no("Não consegui trocar o Pix anterior agora. Ele continua valendo para o horário antigo. Tente de novo em instantes."); }
      if (!dropped) return no(`O Pix anterior já foi pago: a reserva de ${label(waiting.starts_at)} vale. Se ele quiser outro horário, remarque essa reserva na próxima mensagem.`);
    }
    if (informed && informed !== payer.customer_document) await updateLeadMetadata({ client, organizationId: org, leadId, buildUpdate: metadata => ({ metadata: { ...metadata, customer_document: informed } }) }).catch(() => null);
    let started: Awaited<ReturnType<typeof startCharge>> = { charge: null, error: "SLOT_UNAVAILABLE" };
    for (let attempt = 0; attempt < 3; attempt++) {
      const slot = (await poolAppointments(client, org, target.pool.map(resource => resource.id), target.start, { party: target.party, customer: true, leadId, limit: 1 }))[0];
      if (!slot || Date.parse(slot.starts_at) !== target.start.getTime()) break;
      started = await startCharge(client, { org, leadId, resourceId: slot.resource_id, joined: slot.joined_resources ?? [], start: target.start, party: target.party, item: target.item?.id ?? null, conversationId: input.conversationId, agentId: input.agentId,
        key: `pix:${input.runId}:${target.start.toISOString()}:${attempt}`, timezone: input.timezone, terms: rule, payer: { name: target.name, document, phone: payer.customer_phone, email: payer.customer_email },
        description: `${chargeNames[rule.mode]}: ${target.item?.title ?? target.pool[0].service_name}, ${label(target.start.toISOString())}`.slice(0, 250) });
      if (!started.error?.includes("SLOT_UNAVAILABLE")) break;
    }
    if (!started.charge) {
      const error = started.error;
      if (/SLOT_UNAVAILABLE|OUTSIDE_HOURS|INVALID_APPOINTMENT/.test(error)) return no("Esse horário não está mais livre. Nada foi cobrado.", { alternativas: await target.alternatives() });
      if (error === "INVALID_DOCUMENT") return no("O Asaas não aceitou o CPF. Peça para o cliente conferir; nada foi cobrado.");
      if (error.includes("CHARGE_LIMIT")) return no("Já foram gerados vários Pix sem pagamento hoje. Nada foi reservado; chame o responsável.");
      if (error.includes("CHARGE_WAITING")) return no("Ainda há um Pix aguardando pagamento. Espere um instante e tente de novo.");
      return no("Não foi possível gerar o Pix agora e nada foi cobrado. Peça desculpas e chame o responsável.");
    }
    state.pixChargeId = started.charge.id;
    return { ok: true, pagamento: { servico: target.item?.title ?? target.pool[0].service_name, quando: label(started.charge.starts_at), guardado_ate: clock(started.charge.expires_at), ...termsText(rule) },
      observacao: "Pix criado. O sistema envia o código logo depois da sua mensagem. Diga em uma frase que o horário está guardado até a hora indicada e que a reserva é confirmada quando o Pix cair. Não diga que já está reservado." };
  }

  async function resend(charge: AgendaCharge): Promise<Result> {
    const saved = await client.from("customer_agenda_charges").update({ tell: "pix", tell_tries: 0, tell_after: new Date(Date.now() + 90000).toISOString() }).eq("id", charge.id).eq("status", "waiting").select("id").maybeSingle();
    if (saved.error || !saved.data) return no("Esse Pix não está mais aguardando pagamento.");
    state.pixChargeId = charge.id;
    return { ok: true, observacao: `O código vai em seguida, em outra mensagem. Lembre que o horário está guardado até ${clock(charge.expires_at)}.` };
  }

  async function manage(action: unknown): Promise<Result> {
    if (action === "pedir_devolucao") {
      if (!credit) return no("Não há pagamento sem horário para devolver. Para uma reserva marcada, o caminho é cancelar_agendamento.");
      return await askRefund(client, credit) ? { ok: true, observacao: `Pedido de devolução de ${reais(credit.amount)} registrado para a equipe. Diga que a equipe vai devolver, sem prometer data.` } : no("Não consegui registrar agora.");
    }
    if (!waiting) return no("Não há Pix aguardando pagamento. Veja no contexto as reservas e pagamentos dele.");
    if (action === "reenviar_codigo") return resend(waiting);
    try {
      if (action === "desistir") return await dropCharge(client, waiting) ? { ok: true, observacao: "Horário liberado e código cancelado. Diga que o código não deve mais ser pago." }
        : no("O Pix já foi pago: a reserva está valendo. Para desmarcar, use cancelar_agendamento na próxima mensagem.");
      if (action === "conferir") {
        const connection = await loadAsaasIntegrationSecrets(client, org);
        if (!connection) return no("Não consegui conferir agora.");
        const result = await reconcileCharge(client, waiting, connection);
        if (result === "booked") return { ok: true, pago: true, observacao: `Pagamento confirmado e horário reservado: ${label(waiting.starts_at)}.` };
        if (result === "credit") return { ok: true, pago: true, observacao: "O pagamento chegou, mas o horário não está mais livre. Ofereça outro horário sem pagar de novo ou a devolução." };
        if (result === "expired") return { ok: true, pago: false, observacao: "O prazo terminou sem pagamento e o horário foi liberado. O código não deve mais ser pago. Pergunte se ele ainda quer reservar." };
        return { ok: true, pago: false, observacao: `O pagamento ainda não apareceu. O horário continua guardado até ${clock(waiting.expires_at)} e a confirmação chega por aqui sozinha.` };
      }
    } catch { return no("Não consegui falar com o banco agora. O pagamento é conferido sozinho em instantes; não diga que foi pago nem que não foi."); }
    return no("Ação desconhecida.");
  }

  return {
    active, state, contextLines, pay, manage, credit, waiting,
    declarations: active && !input.voice ? chargeToolDeclarations : [],
    serviceNote: (index: number) => { const rule = terms[index]; return rule ? ` [RESERVA PAGA: ${chargeExplained(rule.mode, rule.amount, rule.perPerson)}. ${refundRule(rule.refundHours)}]` : ""; },
    termsFor: async (pool: AgendaResource[], party: number) => { const rule = await chargeFor(client, org, pool, leadId, party); return rule ? termsText(rule) : {}; },
    bookingNote: (booking: { id: string; starts_at: string }) => {
      const charge = held(booking.id);
      if (!charge) return "";
      const limit = refundDeadline(charge, booking.starts_at);
      return ` (${chargeNames[charge.mode]} de ${reais(charge.amount)} pago; ${limit > Date.now() ? `cancelando até ${label(limit)} o dinheiro é devolvido e até lá também pode remarcar` : "o prazo de devolução já passou: se cancelar, o valor fica com a empresa"})`;
    },
    /** Set when cancelling now makes the customer lose the money. */
    losesMoney: (booking: { id: string; starts_at: string }) => { const charge = held(booking.id); return charge && refundDeadline(charge, booking.starts_at) <= Date.now() ? reais(charge.amount) : null; },
    givesBack: (bookingId: string) => { const charge = held(bookingId); return charge ? reais(charge.amount) : null; },
  };
}
