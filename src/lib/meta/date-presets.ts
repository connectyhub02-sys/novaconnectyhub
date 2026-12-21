/**
 * Date ranges as Meta's Ads Manager offers them. "Últimos N dias" ends yesterday, like Meta; "Hoje" is today
 * so far. Pure: dates are YYYY-MM-DD and "today" comes from the caller (the account's day).
 */
export type DatePreset = "today" | "yesterday" | "last_7d" | "last_14d" | "last_28d" | "last_30d" | "this_week" | "last_week" | "this_month" | "last_month" | "last_90d" | "custom";
export const datePresetLabels: Record<DatePreset, string> = {
  today: "Hoje", yesterday: "Ontem", last_7d: "Últimos 7 dias", last_14d: "Últimos 14 dias", last_28d: "Últimos 28 dias", last_30d: "Últimos 30 dias",
  this_week: "Esta semana", last_week: "Semana passada", this_month: "Este mês", last_month: "Mês passado", last_90d: "Últimos 90 dias", custom: "Personalizado",
};
const day = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
/** Today in São Paulo (where the panel's accounts run), as YYYY-MM-DD. */
export function todayIn(timezone = "America/Sao_Paulo", now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function presetRange(preset: Exclude<DatePreset, "custom">, today: string): { since: string; until: string } {
  const t = Date.parse(today), yesterday = t - day, weekday = new Date(t).getUTCDay(); // 0 = Sunday, as Meta's week
  const last = (n: number) => ({ since: iso(yesterday - (n - 1) * day), until: iso(yesterday) });
  switch (preset) {
    case "today": return { since: today, until: today };
    case "yesterday": return { since: iso(yesterday), until: iso(yesterday) };
    case "last_7d": return last(7);
    case "last_14d": return last(14);
    case "last_28d": return last(28);
    case "last_30d": return last(30);
    case "last_90d": return last(90);
    case "this_week": return { since: iso(t - weekday * day), until: today };
    case "last_week": return { since: iso(t - (weekday + 7) * day), until: iso(t - (weekday + 1) * day) };
    case "this_month": return { since: today.slice(0, 8) + "01", until: today };
    case "last_month": { const first = Date.parse(today.slice(0, 8) + "01"), end = first - day; return { since: iso(end).slice(0, 8) + "01", until: iso(end) }; }
  }
}
/** The same checks the server makes: real dates, no future, at most 90 days. */
export function rangeProblem(since: string, until: string, today: string) {
  const ok = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(Date.parse(d)) === d;
  if (!ok(since) || !ok(until)) return "Escolha as duas datas.";
  if (since > until) return "A data inicial vem depois da final.";
  if (until > today) return "Não use datas futuras.";
  if ((Date.parse(until) - Date.parse(since)) / day > 89) return "Escolha até 90 dias.";
  return null;
}
/** "1 de dez. de 2026 – 21 de dez. de 2026", or one date. */
export function rangeText(since: string, until: string) {
  const f = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return since === until ? f(since) : `${f(since)} – ${f(until)}`;
}
