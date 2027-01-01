/** Alerts, automatic rules and scheduled reports of Google Ads (pure code). */
import { kindLabels, rates, type ManagerRow, type Metrics } from "./model";

const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const alertKinds = {
  account: { label: "Conta parada", hint: "A conta foi suspensa, cancelada ou está sem forma de pagamento." }, ad_rejected: { label: "Anúncio reprovado", hint: "O Google reprovou um anúncio." }, budget_limited: { label: "Verba limita o alcance", hint: "A campanha poderia aparecer mais com a verba atual maior." },
  cost_spike: { label: "Custo disparando", hint: "O custo por conversão de hoje passou muito da média dos últimos 7 dias." }, wasted: { label: "Dinheiro em busca ruim", hint: "Termos pesquisados gastaram sem trazer resultado." }, not_running: { label: "Campanha não está rodando", hint: "Ativa, mas o Google não consegue mostrar." },
} as const;
export type AlertKind = keyof typeof alertKinds;
export const alertKindList = Object.keys(alertKinds) as AlertKind[];
export type AlertSettings = { kinds: Record<AlertKind, boolean>; whatsapp: boolean; spikeFactor: number };
export function readAlertSettings(raw: unknown): AlertSettings {
  const r = rec(raw), k = rec(r.kinds), f = Number(r.spikeFactor);
  return { kinds: Object.fromEntries(alertKindList.map(a => [a, k[a] !== false])) as Record<AlertKind, boolean>, whatsapp: r.whatsapp !== false, spikeFactor: f >= 1.5 && f <= 5 ? Math.round(f * 10) / 10 : 2 };
}
export type NewAlert = { kind: AlertKind; dedupe: string; severity: "info" | "warning" | "critical"; title: string; message: string; objectId: string | null };
export function findAlerts(x: { account: { id: string; status: string; billing: string }; campaigns: ManagerRow[]; ads: ManagerRow[]; today: ManagerRow[]; week: ManagerRow[]; wasted: { terms: number; cost: number; top: string[] }; date: string; month: string }, s: AlertSettings): NewAlert[] {
  const out: NewAlert[] = [], running = x.campaigns.filter(c => c.status === "ENABLED" && !c.ended);
  if (["SUSPENDED", "CANCELED", "CLOSED"].includes(x.account.status)) out.push({ kind: "account", dedupe: `account:${x.account.id}:${x.account.status}`, severity: "critical", objectId: x.account.id, title: x.account.status === "SUSPENDED" ? "Conta do Google Ads suspensa" : "Conta do Google Ads encerrada", message: "Nenhum anúncio está rodando. Abra o Google Ads para ver o motivo e pedir a revisão." });
  else if (x.account.billing === "missing" && running.length) out.push({ kind: "account", dedupe: `account:${x.account.id}:billing`, severity: "critical", objectId: x.account.id, title: "Falta a forma de pagamento no Google Ads", message: "Há campanha ativa, mas a conta não tem pagamento aprovado. Cadastre a forma de pagamento no Google para os anúncios aparecerem." });
  for (const a of x.ads.filter(a => a.status === "ENABLED" && a.state.label === "Reprovado")) out.push({ kind: "ad_rejected", dedupe: `ad_rejected:${a.id}`, severity: "critical", objectId: a.campaignId, title: `Anúncio reprovado: ${a.name.slice(0, 90)}`, message: `O Google reprovou um anúncio da campanha "${a.campaignName}".${a.reasons.length ? ` ${a.reasons.join(". ")}.` : ""} Edite o texto ou a página para ele voltar.` });
  for (const c of running) {
    if (c.state.tone === "bad") out.push({ kind: "not_running", dedupe: `not_running:${c.id}:${x.month}`, severity: "warning", objectId: c.id, title: `Não está rodando: ${c.name.slice(0, 90)}`, message: `A campanha está ligada, mas o Google não está mostrando.${c.reasons.length ? ` Motivo: ${c.reasons.join(", ")}.` : ""}` });
    if (c.reasons.includes("Verba limita o alcance")) out.push({ kind: "budget_limited", dedupe: `budget_limited:${c.id}:${x.month}`, severity: "info", objectId: c.id, title: `Verba no limite: ${c.name.slice(0, 90)}`, message: `Com ${c.daily ? brl(c.daily) : "a verba atual"} por dia, a campanha deixa de aparecer em parte das buscas. Aumente a verba se o resultado estiver bom.` });
  }
  const week = new Map(x.week.map(c => [c.id, c.metrics]));
  for (const t of x.today) {
    const w = week.get(t.id); if (!w || w.conversions < 3 || w.cost <= 0) continue;
    const avg = w.cost / w.conversions, now = t.metrics.conversions ? t.metrics.cost / t.metrics.conversions : t.metrics.cost;
    if (t.metrics.cost < avg || now < avg * s.spikeFactor) continue;
    out.push({ kind: "cost_spike", dedupe: `cost_spike:${t.id}:${x.date}`, severity: "warning", objectId: t.id, title: `Custo disparando: ${t.name.slice(0, 90)}`, message: t.metrics.conversions ? `Hoje cada conversão está custando ${brl(now)}, contra ${brl(avg)} na média dos últimos 7 dias.` : `A campanha gastou ${brl(t.metrics.cost)} hoje sem conversão. A média é ${brl(avg)} por conversão.` });
  }
  if (x.wasted.terms >= 3 && x.wasted.cost >= 20) out.push({ kind: "wasted", dedupe: `wasted:${x.account.id}:${x.month}`, severity: "warning", objectId: null, title: `${brl(x.wasted.cost)} em buscas sem resultado`, message: `${x.wasted.terms} termos gastaram sem trazer conversão nos últimos 30 dias, como: ${x.wasted.top.slice(0, 4).join(", ")}. Bloqueie em Termos pesquisados.` });
  return out.filter(a => s.kinds[a.kind]);
}

/* ---------- Rules: Google has no rules in its API, so the panel runs its own, once a day ---------- */
export const ruleMetrics = { cost: "Gasto (R$)", clicks: "Cliques", conversions: "Conversões", cpa: "Custo por conversão (R$)", cpc: "Custo por clique (R$)", ctr: "Taxa de cliques (%)", roas: "Retorno (x)", impressions: "Exibições" } as const;
export const ruleActions = { notify: "Só me avisar", pause: "Pausar", enable: "Ativar de novo", budget_up: "Aumentar a verba", budget_down: "Diminuir a verba" } as const;
export const ruleLevels = { campaign: "Campanhas", ad_group: "Grupos de anúncios", keyword: "Palavras-chave", ad: "Anúncios" } as const;
export type RuleConfig = { level: keyof typeof ruleLevels; campaigns: string[]; days: 1 | 3 | 7 | 14 | 30; conditions: { metric: keyof typeof ruleMetrics; op: ">" | "<"; value: number }[]; action: keyof typeof ruleActions; percent: number; limit: number | null };
export function parseRule(raw: unknown): { name: string; config: RuleConfig } {
  const b = rec(raw), c = rec(b.config), name = typeof b.name === "string" ? b.name.trim().slice(0, 100) : "", key = <T extends object>(o: T, v: unknown) => (Object.keys(o) as (keyof T)[]).find(k => k === v);
  if (name.length < 2) throw Error("Dê um nome à regra.");
  const level = key(ruleLevels, c.level) ?? "campaign", action = key(ruleActions, c.action), days = ([1, 3, 7, 14, 30] as const).find(d => d === Number(c.days)) ?? 7;
  if (!action) throw Error("Escolha o que a regra faz.");
  const conditions = (Array.isArray(c.conditions) ? c.conditions : []).map(rec).flatMap(x => { const metric = key(ruleMetrics, x.metric), value = Number(x.value); return metric && (x.op === ">" || x.op === "<") && Number.isFinite(value) && value >= 0 ? [{ metric, op: x.op as ">" | "<", value }] : []; }).slice(0, 4);
  if (!conditions.length) throw Error("Defina pelo menos uma condição.");
  if ((action === "budget_up" || action === "budget_down") && level !== "campaign") throw Error("A verba só muda na campanha.");
  // Without any spend or clicks in the condition, a rule could stop something that has just started.
  if (action === "pause" && !conditions.some(x => x.op === ">" && ["cost", "clicks", "cpa", "cpc", "impressions"].includes(x.metric))) throw Error("Para pausar, inclua uma condição de gasto, cliques ou custo acima de um valor. Assim a regra não para algo que acabou de começar.");
  const percent = Math.round(Number(c.percent)), limit = Number(c.limit) > 0 ? Math.round(Number(c.limit) * 100) / 100 : null;
  if (action.startsWith("budget_") && !(percent >= 5 && percent <= 50)) throw Error("Use um ajuste de 5% a 50%.");
  if (action.startsWith("budget_") && !limit) throw Error(action === "budget_up" ? "Defina a verba máxima por dia. A regra nunca passa dela." : "Defina a verba mínima por dia.");
  return { name, config: { level, action, days, conditions, campaigns: (Array.isArray(c.campaigns) ? c.campaigns.map(String) : []).filter(i => /^\d{1,20}$/.test(i)).slice(0, 100), percent: action.startsWith("budget_") ? percent : 0, limit: action.startsWith("budget_") ? limit : null } };
}
export function ruleMatches(c: RuleConfig, m: Metrics) {
  const x = rates(m), value = (k: keyof typeof ruleMetrics) => k === "cpa" ? x.cpa ?? (m.cost > 0 ? m.cost : null) : k === "cpc" || k === "ctr" || k === "roas" ? x[k] ?? (k === "roas" && m.cost > 0 ? 0 : null) : m[k];
  return c.conditions.every(({ metric, op, value: limit }) => { const v = value(metric); return v !== null && (op === ">" ? v > limit : v < limit); });
}
/** What a rule needs to know about an item, whichever the network. */
export type RuleRow = { id: string; name: string; status: "ENABLED" | "PAUSED"; ended: boolean; campaignId: string; campaignName: string; daily: number | null; sharedBudget: boolean; metrics: Metrics };
export function ruleTargets<T extends RuleRow>(c: RuleConfig, rows: T[]) {
  return rows.filter(r => !r.ended && (!c.campaigns.length || c.campaigns.includes(r.campaignId)) && (c.action === "enable" ? r.status === "PAUSED" : r.status === "ENABLED") && ruleMatches(c, r.metrics)).slice(0, 50);
}
export function nextBudget(c: RuleConfig, daily: number) {
  const raw = Math.round(daily * (1 + (c.action === "budget_up" ? c.percent : -c.percent) / 100) * 100) / 100, value = c.action === "budget_up" ? Math.min(raw, c.limit!) : Math.max(raw, c.limit!);
  return c.action === "budget_up" ? value > daily ? value : null : value < daily ? value : null;
}
export function describeRule(c: RuleConfig) {
  const op = { ">": "maior que", "<": "menor que" }, what = c.action.startsWith("budget_") ? `${ruleActions[c.action].toLowerCase()} em ${c.percent}% (${c.action === "budget_up" ? "máximo" : "mínimo"} ${brl(c.limit ?? 0)} por dia)` : ruleActions[c.action].toLowerCase();
  return `${ruleLevels[c.level]}: se ${c.conditions.map(x => `${ruleMetrics[x.metric].replace(/ \((R\$|x|%)\)/, "").toLowerCase()} for ${op[x.op]} ${/R\$/.test(ruleMetrics[x.metric]) ? brl(x.value) : `${x.value.toLocaleString("pt-BR")}${/%/.test(ruleMetrics[x.metric]) ? "%" : ""}`}`).join(" e ")} nos últimos ${c.days} ${c.days === 1 ? "dia" : "dias"}, ${what}.`;
}
export const ruleExamples: { name: string; config: RuleConfig }[] = [
  { name: "Parar palavra que gasta e não converte", config: { level: "keyword", campaigns: [], days: 30, conditions: [{ metric: "cost", op: ">", value: 50 }, { metric: "conversions", op: "<", value: 1 }], action: "pause", percent: 0, limit: null } },
  { name: "Aumentar a verba do que vende barato", config: { level: "campaign", campaigns: [], days: 7, conditions: [{ metric: "conversions", op: ">", value: 5 }, { metric: "cpa", op: "<", value: 20 }], action: "budget_up", percent: 20, limit: 100 } },
  { name: "Segurar campanha cara", config: { level: "campaign", campaigns: [], days: 7, conditions: [{ metric: "cost", op: ">", value: 70 }, { metric: "cpa", op: ">", value: 60 }], action: "budget_down", percent: 20, limit: 10 } },
  { name: "Avisar quando gastar sem conversão", config: { level: "campaign", campaigns: [], days: 3, conditions: [{ metric: "cost", op: ">", value: 60 }, { metric: "conversions", op: "<", value: 1 }], action: "notify", percent: 0, limit: null } },
];

export function reportText(x: { name: string; company: string; since: string; until: string; totals: Metrics; top: { name: string; kind: string; metrics: Metrics }[]; url: string; brand?: string }) {
  const d = (s: string) => s.split("-").reverse().slice(0, 2).join("/"), r = rates(x.totals), n = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return [`📊 *${x.name}* · ${x.company}`, `${x.brand ?? "Google Ads"} ${x.since === x.until ? `de ${d(x.since)}` : `de ${d(x.since)} a ${d(x.until)}`}`, "", `Investido: *${brl(x.totals.cost)}*`, `Conversões: *${n(x.totals.conversions)}*${r.cpa ? ` (${brl(r.cpa)} cada)` : ""}`, `Cliques: ${n(x.totals.clicks)}${r.cpc ? ` (${brl(r.cpc)} cada)` : ""} · Exibições: ${n(x.totals.impressions)}`,
    ...(x.top.length ? ["", "Destaques:", ...x.top.slice(0, 5).map(t => `• ${t.name.slice(0, 60)} (${kindLabels[t.kind] ?? (x.brand ? t.kind : "Campanha")}): ${brl(t.metrics.cost)} · ${n(t.metrics.clicks)} cliques · ${n(t.metrics.conversions)} conversões`)] : []),
    ...(x.totals.cost ? [] : ["", "Nenhum gasto no período: as campanhas estavam pausadas ou sem exibição."]), "", `Ver no painel: ${x.url}`].join("\n").slice(0, 2900);
}
