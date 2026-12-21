/** Saved Ads Manager reports and their WhatsApp summary. Pure. */
import { datePresetLabels, type DatePreset } from "./date-presets";
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};

export type ReportSchedule = "none" | "daily" | "weekly";
export const scheduleLabels: Record<ReportSchedule, string> = { none: "Não enviar", daily: "Todo dia às 8h (dados de ontem)", weekly: "Toda segunda às 8h (últimos 7 dias)" };
export type ReportConfig = { level: "campaign" | "adset" | "ad"; preset: string; columns: string[]; breakdown: string; datePreset: DatePreset; filter: string };
export function parseReport(raw: unknown) {
  const b = rec(raw), c = rec(b.config);
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (name.length < 2 || name.length > 80) throw Error("Dê um nome de 2 a 80 letras ao relatório.");
  const schedule = (["none", "daily", "weekly"] as const).find(s => s === b.schedule) ?? "none";
  const level = (["campaign", "adset", "ad"] as const).find(l => l === c.level) ?? "campaign";
  const word = (v: unknown, fallback: string) => typeof v === "string" && /^[a-z_]{1,30}$/.test(v) ? v : fallback;
  const columns = (Array.isArray(c.columns) ? c.columns : []).filter((x): x is string => typeof x === "string" && /^[a-zA-Z]{1,30}$/.test(x)).slice(0, 25);
  const datePreset = (Object.keys(datePresetLabels) as DatePreset[]).find(p => p === c.datePreset && p !== "custom") ?? "last_7d";
  const config: ReportConfig = { level, preset: word(c.preset, "performance"), columns, breakdown: word(c.breakdown, "none"), datePreset, filter: word(c.filter, "all") };
  return { name, schedule, config };
}
/** Which period a scheduled report covers when it runs now (São Paulo hour 8), or null when it is not due. */
export function duePeriod(schedule: ReportSchedule, now: Date, lastPeriod: string | null) {
  if (schedule === "none") return null;
  const local = new Date(now.getTime() - 3 * 3600000); // São Paulo (no daylight saving since 2019)
  if (local.getUTCHours() < 8) return null;
  if (schedule === "weekly" && local.getUTCDay() !== 1) return null;
  const today = local.toISOString().slice(0, 10), day = 86400000;
  const until = new Date(Date.parse(today) - day).toISOString().slice(0, 10);
  const since = schedule === "daily" ? until : new Date(Date.parse(today) - 7 * day).toISOString().slice(0, 10);
  const key = `${since}:${until}`;
  return key === lastPeriod ? null : { since, until, key };
}
type Totals = { spend: number; results: number; resultLabel: string; impressions: number; linkClicks: number };
/** The WhatsApp text: totals and the best items of the period, in plain words. */
export function reportMessage(input: { reportName: string; company: string; since: string; until: string; totals: Totals; top: { name: string; spend: number; results: number; label: string }[]; panelUrl: string }) {
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const d = (s: string) => s.split("-").reverse().slice(0, 2).join("/");
  const period = input.since === input.until ? `de ${d(input.since)}` : `de ${d(input.since)} a ${d(input.until)}`;
  const t = input.totals;
  const lines = [`📊 *${input.reportName}* — ${input.company}`, `Meta Ads ${period}`, "",
    `Investido: *${brl(t.spend)}*`, `${t.resultLabel}: *${t.results.toLocaleString("pt-BR")}*${t.results ? ` (${brl(t.spend / t.results)} cada)` : ""}`,
    `Impressões: ${t.impressions.toLocaleString("pt-BR")} · Cliques no link: ${t.linkClicks.toLocaleString("pt-BR")}`];
  if (input.top.length) {
    lines.push("", "Destaques:");
    for (const r of input.top.slice(0, 5)) lines.push(`• ${r.name.slice(0, 60)}: ${brl(r.spend)} · ${r.results.toLocaleString("pt-BR")} ${r.label.toLowerCase()}`);
  }
  if (!t.spend) lines.push("", "Nenhum gasto no período: as campanhas estavam pausadas ou sem entrega.");
  lines.push("", `Ver no painel: ${input.panelUrl}`);
  return lines.join("\n").slice(0, 2900);
}
