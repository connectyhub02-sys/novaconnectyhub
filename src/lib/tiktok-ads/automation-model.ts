/** Alerts of TikTok Ads and the examples of rules (pure code). Rules themselves are the same of Google Ads. */
import type { RuleConfig } from "@/lib/google-ads/automation-model";
import { accountState, type ManagerRow, type Overview } from "./model";

const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}, brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const alertKinds = {
  account: { label: "Conta parada", hint: "O TikTok bloqueou ou fechou a conta de anúncios." }, no_balance: { label: "Sem saldo", hint: "Os anúncios pararam porque o saldo acabou." }, ad_rejected: { label: "Anúncio reprovado", hint: "O TikTok reprovou um anúncio." },
  cost_spike: { label: "Custo disparando", hint: "O custo por resultado de hoje passou muito da média dos últimos 7 dias." }, tired: { label: "Vídeo cansado", hint: "As pessoas estão clicando bem menos do que na semana anterior." }, not_running: { label: "Campanha não está rodando", hint: "Ligada, mas o TikTok não consegue mostrar." },
} as const;
export type AlertKind = keyof typeof alertKinds;
export const alertKindList = Object.keys(alertKinds) as AlertKind[];
export type AlertSettings = { kinds: Record<AlertKind, boolean>; whatsapp: boolean; spikeFactor: number };
export function readAlertSettings(raw: unknown): AlertSettings { const r = rec(raw), k = rec(r.kinds), f = Number(r.spikeFactor); return { kinds: Object.fromEntries(alertKindList.map(a => [a, k[a] !== false])) as Record<AlertKind, boolean>, whatsapp: r.whatsapp !== false, spikeFactor: f >= 1.5 && f <= 5 ? Math.round(f * 10) / 10 : 2 }; }
export type NewAlert = { kind: AlertKind; dedupe: string; severity: "info" | "warning" | "critical"; title: string; message: string; objectId: string | null };
export function findAlerts(x: { account: Overview["account"]; campaigns: ManagerRow[]; ads: ManagerRow[]; week: ManagerRow[]; before: ManagerRow[]; date: string; month: string }, s: AlertSettings): NewAlert[] {
  const out: NewAlert[] = [], running = x.campaigns.filter(c => c.status === "ENABLED" && !c.ended), state = accountState(x.account.status), week = new Map(x.week.map(c => [c.id, c.metrics])), before = new Map(x.before.map(c => [c.id, c.metrics]));
  if (state.tone === "bad") out.push({ kind: "account", dedupe: `account:${x.account.id}:${x.account.status}`, severity: "critical", objectId: x.account.id, title: `Conta do TikTok Ads: ${state.label.toLowerCase()}`, message: `Nenhum anúncio está rodando.${x.account.reason ? ` Motivo informado: ${x.account.reason}.` : ""} Abra o TikTok Ads para ver e pedir a revisão.` });
  // The balance says nothing by itself: accounts paid afterwards, by card, always show zero.
  const empty = [...running, ...x.ads].some(r => r.state.label === "Sem saldo");
  if (empty) out.push({ kind: "no_balance", dedupe: `no_balance:${x.account.id}:${x.date}`, severity: "critical", objectId: x.account.id, title: "Sem saldo no TikTok Ads", message: "Há campanha ligada, mas ela parou porque a conta está sem saldo. Coloque crédito no TikTok Ads para voltar a aparecer." });
  for (const a of x.ads.filter(a => a.status === "ENABLED" && a.state.label === "Reprovado")) out.push({ kind: "ad_rejected", dedupe: `ad_rejected:${a.id}`, severity: "critical", objectId: a.campaignId, title: `Anúncio reprovado: ${a.name.slice(0, 90)}`, message: `O TikTok reprovou um anúncio da campanha "${a.campaignName}". No painel, toque em Ver motivo para saber o que corrigir.` });
  for (const c of running) {
    if (c.state.tone === "bad" && c.state.label !== "Sem saldo") out.push({ kind: "not_running", dedupe: `not_running:${c.id}:${x.month}`, severity: "warning", objectId: c.id, title: `Não está rodando: ${c.name.slice(0, 90)}`, message: `A campanha está ligada, mas o TikTok não está mostrando. ${c.reasons.join(". ") || c.state.label}.` });
    const w = week.get(c.id), old = before.get(c.id);
    if (w && w.conversions >= 3 && w.cost > 0) {
      const avg = w.cost / w.conversions, now = c.metrics.conversions ? c.metrics.cost / c.metrics.conversions : c.metrics.cost;
      if (c.metrics.cost >= avg && now >= avg * s.spikeFactor) out.push({ kind: "cost_spike", dedupe: `cost_spike:${c.id}:${x.date}`, severity: "warning", objectId: c.id, title: `Custo disparando: ${c.name.slice(0, 90)}`, message: c.metrics.conversions ? `Hoje cada resultado está custando ${brl(now)}, contra ${brl(avg)} na média dos últimos 7 dias.` : `A campanha gastou ${brl(c.metrics.cost)} hoje sem resultado. A média é ${brl(avg)} por resultado.` });
    }
    // Videos wear out fast on TikTok: a real drop in the click rate, over enough views on both weeks.
    if (w && old && w.impressions >= 3000 && old.impressions >= 3000 && old.clicks >= 30) { const now = w.clicks / w.impressions, was = old.clicks / old.impressions; if (now < was * 0.65) out.push({ kind: "tired", dedupe: `tired:${c.id}:${x.month}`, severity: "info", objectId: c.id, title: `Vídeo cansado: ${c.name.slice(0, 90)}`, message: `De cada 100 pessoas que veem, ${(now * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} clicam. Na semana anterior eram ${(was * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}. Um vídeo novo costuma resolver.` }); }
  }
  return out.filter(a => s.kinds[a.kind]);
}
export const ruleExamples: { name: string; config: RuleConfig }[] = [
  { name: "Parar anúncio que gasta e não traz resultado", config: { level: "ad", campaigns: [], days: 7, conditions: [{ metric: "cost", op: ">", value: 100 }, { metric: "conversions", op: "<", value: 1 }], action: "pause", percent: 0, limit: null } },
  { name: "Aumentar a verba do que vende barato", config: { level: "campaign", campaigns: [], days: 7, conditions: [{ metric: "conversions", op: ">", value: 5 }, { metric: "cpa", op: "<", value: 20 }], action: "budget_up", percent: 20, limit: 150 } },
  { name: "Segurar campanha cara", config: { level: "campaign", campaigns: [], days: 7, conditions: [{ metric: "cost", op: ">", value: 150 }, { metric: "cpa", op: ">", value: 60 }], action: "budget_down", percent: 20, limit: 50 } },
  { name: "Avisar quando gastar sem resultado", config: { level: "campaign", campaigns: [], days: 3, conditions: [{ metric: "cost", op: ">", value: 100 }, { metric: "conversions", op: "<", value: 1 }], action: "notify", percent: 0, limit: null } },
];
