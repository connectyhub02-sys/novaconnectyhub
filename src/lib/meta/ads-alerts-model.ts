/** Automatic Meta Ads alerts: kinds, the owner's choices and the pure checks (no network). */
export const alertKinds = {
  ad_rejected: { label: "Anúncio reprovado", hint: "A Meta reprovou um anúncio ou apontou um problema nele." },
  account_blocked: { label: "Conta de anúncios bloqueada", hint: "A conta foi desativada, está em análise ou será fechada." },
  payment_failed: { label: "Pagamento recusado", hint: "A cobrança falhou e os anúncios param até pagar." },
  spend_limit: { label: "Limite de gasto da conta", hint: "A conta usou 90% do limite de gasto definido na Meta." },
  budget_ending: { label: "Verba acabando", hint: "Uma campanha com verba total já usou 90% dela." },
  cost_spike: { label: "Custo disparando", hint: "O custo por resultado de hoje passou do dobro da média dos últimos 7 dias." },
} as const;
export type AlertKind = keyof typeof alertKinds;
export const alertKindList = Object.keys(alertKinds) as AlertKind[];
export type AlertSettings = { kinds: Record<AlertKind, boolean>; whatsapp: boolean; spikeFactor: number };
export const defaultAlertSettings: AlertSettings = { kinds: Object.fromEntries(alertKindList.map(k => [k, true])) as Record<AlertKind, boolean>, whatsapp: true, spikeFactor: 2 };

const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function readAlertSettings(raw: unknown): AlertSettings {
  const r = rec(raw), kinds = rec(r.kinds), factor = Number(r.spikeFactor);
  return { kinds: Object.fromEntries(alertKindList.map(k => [k, typeof kinds[k] === "boolean" ? kinds[k] : true])) as Record<AlertKind, boolean>,
    whatsapp: typeof r.whatsapp === "boolean" ? r.whatsapp : true, spikeFactor: Number.isFinite(factor) && factor >= 1.5 && factor <= 5 ? Math.round(factor * 10) / 10 : 2 };
}

export type AccountSnapshot = { id: string; name: string; status: number; disableReason: number; spendCap: number; amountSpent: number; currency: string };
export type NewAlert = { kind: AlertKind; dedupe: string; severity: "info" | "warning" | "critical"; title: string; message: string; objectId: string | null; metadata?: Record<string, unknown> };
const money = (n: number, c: string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: c || "BRL" }).format(n);

/** Account status (Meta's account_status codes): blocked, payment problem, spending limit near. */
export function accountAlerts(a: AccountSnapshot): NewAlert[] {
  const out: NewAlert[] = [];
  if ([2, 100, 101].includes(a.status)) out.push({ kind: "account_blocked", dedupe: `account_blocked:${a.id}:${a.status}`, severity: "critical", objectId: a.id,
    title: a.status === 2 ? "Conta de anúncios desativada" : "Conta de anúncios sendo fechada",
    message: `A conta "${a.name}" ${a.status === 2 ? "foi desativada pela Meta" : "está em fechamento"}. Os anúncios não rodam. Abra a Qualidade da conta na Meta para ver o motivo e pedir revisão.` });
  if (a.status === 7) out.push({ kind: "account_blocked", dedupe: `account_blocked:${a.id}:7`, severity: "warning", objectId: a.id, title: "Conta de anúncios em análise",
    message: `A Meta está analisando a conta "${a.name}". Enquanto isso, os anúncios podem não rodar.` });
  if ([3, 9].includes(a.status)) out.push({ kind: "payment_failed", dedupe: `payment_failed:${a.id}:${a.status}`, severity: "critical", objectId: a.id,
    title: a.status === 3 ? "Pagamento recusado" : "Pagamento pendente (prazo de carência)",
    message: `A cobrança da conta "${a.name}" não passou. ${a.status === 3 ? "Os anúncios pararam" : "Os anúncios param se não pagar logo"}. Confira a forma de pagamento em Pagamento da conta.` });
  if (a.spendCap > 0 && a.amountSpent >= a.spendCap * 0.9) out.push({ kind: "spend_limit", dedupe: `spend_limit:${a.id}:${Math.round(a.spendCap * 100)}`, severity: a.amountSpent >= a.spendCap ? "critical" : "warning", objectId: a.id,
    title: a.amountSpent >= a.spendCap ? "Limite de gasto atingido" : "Limite de gasto quase no fim",
    message: `A conta "${a.name}" já usou ${money(a.amountSpent, a.currency)} de ${money(a.spendCap, a.currency)} do limite de gasto. Quando chegar no limite, todos os anúncios param. Aumente ou zere o limite em Pagamento da conta.` });
  return out;
}

/** Ads Meta rejected or flagged; one alert per ad and status. */
export function adAlerts(ads: { id: string; name: string; status: string; reason: string | null }[]): NewAlert[] {
  return ads.filter(a => ["DISAPPROVED", "WITH_ISSUES"].includes(a.status)).map(a => ({ kind: "ad_rejected" as const, dedupe: `ad_rejected:${a.id}:${a.status}`, severity: a.status === "DISAPPROVED" ? "critical" as const : "warning" as const, objectId: a.id,
    title: a.status === "DISAPPROVED" ? `Anúncio reprovado: ${a.name.slice(0, 100)}` : `Anúncio com problema: ${a.name.slice(0, 100)}`,
    message: `${a.status === "DISAPPROVED" ? "A Meta reprovou" : "A Meta apontou um problema em"} "${a.name}".${a.reason ? ` Motivo: ${a.reason.slice(0, 400)}` : ""} Abra o anúncio no gerenciador para corrigir ou pedir revisão.` }));
}

/** Lifetime budgets almost used (90%). */
export function budgetAlerts(items: { id: string; name: string; lifetime: number; remaining: number; currency: string }[]): NewAlert[] {
  return items.filter(i => i.lifetime > 0 && i.remaining >= 0 && i.remaining <= i.lifetime * 0.1).map(i => ({ kind: "budget_ending" as const, dedupe: `budget_ending:${i.id}:${Math.round(i.lifetime * 100)}`, severity: "warning" as const, objectId: i.id,
    title: `Verba acabando: ${i.name.slice(0, 100)}`, message: `"${i.name}" já usou ${money(i.lifetime - i.remaining, i.currency)} de ${money(i.lifetime, i.currency)}. Faltam ${money(i.remaining, i.currency)}. Se quiser que continue, aumente a verba total.` }));
}

/**
 * Cost per result today against the last 7 days. Fires only with real spend: at least the 7-day average cost per
 * result spent today (so one unlucky hour does not alarm) and at least 3 results in the week to compare with.
 */
export function spikeAlert(c: { id: string; name: string; currency: string; label: string; date: string; todaySpend: number; todayResults: number; weekSpend: number; weekResults: number }, factor: number): NewAlert | null {
  if (c.weekResults < 3 || c.weekSpend <= 0) return null;
  const avg = c.weekSpend / c.weekResults;
  if (c.todaySpend < avg) return null;
  const today = c.todayResults ? c.todaySpend / c.todayResults : null;
  if (today !== null && today < avg * factor) return null;
  if (today === null && c.todaySpend < avg * factor) return null;
  return { kind: "cost_spike", dedupe: `cost_spike:${c.id}:${c.date}`, severity: "warning", objectId: c.id, title: `Custo disparando: ${c.name.slice(0, 100)}`,
    message: today === null ? `"${c.name}" gastou ${money(c.todaySpend, c.currency)} hoje sem nenhum ${c.label.toLowerCase()}. A média dos últimos 7 dias é ${money(avg, c.currency)} por resultado. Vale conferir o anúncio, o público e o destino.`
      : `Hoje cada ${c.label.toLowerCase()} de "${c.name}" está custando ${money(today, c.currency)}, contra ${money(avg, c.currency)} na média dos últimos 7 dias. Vale conferir o anúncio, o público e o destino.`,
    metadata: { today, average: avg } };
}

export function alertWhatsapp(company: string, alerts: { title: string; message: string }[], panelUrl: string) {
  const body = alerts.slice(0, 5).map(a => `• *${a.title}*\n${a.message}`).join("\n\n");
  return `⚠️ *Aviso dos anúncios · ${company}*\n\n${body}${alerts.length > 5 ? `\n\n…e mais ${alerts.length - 5} aviso(s).` : ""}\n\nVer no painel: ${panelUrl}`.slice(0, 3800);
}
