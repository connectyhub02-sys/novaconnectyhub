/** What the panel, the agent and the notices say about a paid booking. Safe for the browser. */
export type ChargeMode = "free" | "deposit" | "full" | "fee";
export type ChargeAudience = "all" | "new_or_missed" | "missed";
export type ChargeRules = { charge_mode?: ChargeMode; charge_amount?: number | string | null; charge_per_person?: boolean; charge_audience?: ChargeAudience; charge_refund_hours?: number };
export type ChargeMoney = "none" | "held" | "used" | "kept" | "credit" | "refund_due" | "refunding" | "refunded";
export type AgendaCharge = {
  id: string; organization_id: string; lead_id: string; conversation_id: string | null; agent_id: string | null;
  resource_id: string; joined_resources: string[]; party_size: number; catalog_item_id: string | null; starts_at: string; ends_at: string;
  mode: Exclude<ChargeMode, "free">; amount: number | string; refund_hours: number;
  status: "waiting" | "paid" | "expired" | "cancelled"; expires_at: string; paid_at: string | null; booking_id: string | null;
  money: ChargeMoney; refund_reason: "in_time" | "company" | "late" | "team" | null; refunded_at: string | null; problem: string | null; created_at: string;
  lead?: { display_name: string | null; phone_number?: string | null } | null;
};

export const minimumCharge = 5;
export const chargeModes: Array<{ id: ChargeMode; label: string; help: string }> = [
  { id: "free", label: "Reserva grátis", help: "O cliente reserva sem pagar nada." },
  { id: "deposit", label: "Sinal", help: "Paga uma parte agora. O valor é descontado no dia." },
  { id: "full", label: "Reserva vendida", help: "Paga o valor inteiro para reservar." },
  { id: "fee", label: "Taxa de reserva", help: "Paga só para garantir o lugar. Não desconta da conta." },
];
export const chargeNames: Record<ChargeMode, string> = { free: "Reserva grátis", deposit: "Sinal", full: "Pagamento da reserva", fee: "Taxa de reserva" };
const meaning: Record<Exclude<ChargeMode, "free">, string> = {
  deposit: "é descontado do valor no dia do atendimento", full: "é o valor inteiro, nada mais a pagar por este atendimento", fee: "garante o lugar e não é descontada da conta",
};

export const reais = (value: number | string | null | undefined) => Number(value ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
export const hoursText = (hours: number) => hours && hours % 24 === 0 ? `${hours / 24} ${hours === 24 ? "dia" : "dias"}` : `${hours} ${hours === 1 ? "hora" : "horas"}`;

/** "hoje, às 09:59": with a booking on another day, the hour alone sounds like that day. */
export function heldUntil(at: string, timeZone: string, now = Date.now()) {
  const day = (value: string | number) => new Date(value).toLocaleDateString("pt-BR", { timeZone, day: "2-digit", month: "2-digit" });
  return `${day(at) === day(now) ? "hoje" : day(at)}, às ${new Date(at).toLocaleTimeString("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit" })}`;
}

/** The refund rule in one sentence, the same one the customer accepts. */
export function refundRule(hours: number) {
  return hours ? `Cancelando até ${hoursText(hours)} antes, o dinheiro é devolvido. Depois disso ou se não comparecer, o valor fica com a empresa.`
    : "Cancelando antes do horário, o dinheiro é devolvido. Se não comparecer, o valor fica com a empresa.";
}
export const chargeExplained = (mode: Exclude<ChargeMode, "free">, amount: number | string, perPerson = false) => `${chargeNames[mode]} de ${reais(amount)}${perPerson ? " por pessoa" : ""}: ${meaning[mode]}`;
/** Until this moment the customer gets the money back by cancelling. */
export const refundDeadline = (charge: Pick<AgendaCharge, "starts_at" | "refund_hours">, startsAt?: string) => Date.parse(startsAt ?? charge.starts_at) - charge.refund_hours * 3600000;

/** The rules of the service: one priced table or person prices the whole group. */
export function chargeRules(pool: readonly ChargeRules[]) {
  const rule = pool.find(r => r.charge_mode && r.charge_mode !== "free" && Number(r.charge_amount) >= minimumCharge);
  return rule ? { mode: rule.charge_mode as Exclude<ChargeMode, "free">, amount: Number(rule.charge_amount), perPerson: rule.charge_per_person === true,
    audience: rule.charge_audience ?? "all", refundHours: rule.charge_refund_hours ?? 24 } : null;
}
export const chargeTotal = (rule: { amount: number; perPerson: boolean }, party: number) => Math.round(rule.amount * 100 * (rule.perPerson ? Math.max(1, party) : 1)) / 100;

export const refundReasons: Record<string, string> = { in_time: "Cliente cancelou no prazo", company: "A empresa cancelou", late: "Pagou depois do prazo e pediu o dinheiro", team: "Decisão da equipe" };
/** One line about the money of a booking or a charge. */
export function chargeState(charge: Pick<AgendaCharge, "status" | "money" | "mode" | "amount">) {
  const what = `${chargeNames[charge.mode]} de ${reais(charge.amount)}`;
  if (charge.status === "waiting") return `${what} · aguardando o Pix`;
  if (charge.status !== "paid") return `${what} · ${charge.status === "expired" ? "não pago" : "cancelado"}`;
  const states: Record<ChargeMoney, string> = { none: "pago", held: "pago", used: "pago, atendimento realizado", kept: "pago, ficou com a empresa", credit: "pago, falta escolher outro horário",
    refund_due: "a devolver", refunding: "devolução em andamento", refunded: "devolvido" };
  return `${what} · ${states[charge.money]}`;
}

/** What happens to the money of a cancelled booking, said to the customer. */
export function moneyAfterCancel(charge: Pick<AgendaCharge, "money" | "amount"> | null) {
  if (!charge) return "";
  if (charge.money === "refund_due") return `A empresa vai devolver o valor pago, ${reais(charge.amount)}.`;
  return charge.money === "kept" ? `Como passou do prazo combinado, o valor de ${reais(charge.amount)} não é devolvido.` : "";
}
