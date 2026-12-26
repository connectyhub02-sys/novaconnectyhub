import type { AdsenseAccount, AdsenseSite } from "./adsense-service";

export const overviewDays = [7, 28, 90] as const;
export type Metric = { key: string; label: string; value: number; previous: number; kind: "number" | "percent" | "position" };
export type Visits = { metrics: Metric[]; daily: { day: string; visits: number }[]; channels: { name: string; count: number }[]; pages: { name: string; count: number }[]; now: number | null };
export type Search = { metrics: Metric[]; daily: { day: string; clicks: number; impressions: number }[]; queries: { name: string; count: number }[]; pages: { name: string; count: number }[]; until: string };
export type ServiceState = { id: "analytics" | "search" | "ads" | "merchant" | "tagmanager" | "adsense"; label: string; state: "ok" | "waiting" | "action" | "off"; title: string; detail: string };
export type Overview = { days: number; visits: Visits | null; visitsNote: string | null; search: Search | null; searchNote: string | null; services: ServiceState[] };

type GaRow = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
const num = (v?: string) => Number(v || 0);
const channelNames: Record<string, string> = { Direct: "Direto", "Organic Search": "Busca do Google e outras", "Paid Search": "Anúncios na busca", "Organic Social": "Redes sociais", "Paid Social": "Anúncios nas redes", Referral: "Links em outros sites", Email: "E-mail", "Organic Video": "Vídeos", "Paid Video": "Anúncios em vídeo", Unassigned: "Não identificado", "Cross-network": "Campanhas em várias redes", "Organic Shopping": "Shopping", "Paid Shopping": "Anúncios no Shopping", "AI Assistant": "Assistentes de IA", Display: "Banners", Affiliates: "Afiliados", SMS: "SMS" };
/** Every day of the period is on the chart: a day without visits is zero, not a gap. */
export function everyDay(start: string, end: string) {
  const days: string[] = [];
  for (let t = Date.parse(`${start}T12:00:00Z`); t <= Date.parse(`${end}T12:00:00Z`) && days.length < 400; t += 86400000) days.push(new Date(t).toISOString().slice(0, 10));
  return days;
}
const shift = (day: string, by: number) => new Date(Date.parse(`${day}T12:00:00Z`) + by * 86400000).toISOString().slice(0, 10);
const today = (zone: string, now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
async function post(url: string, token: string, body: unknown, name: string) {
  const r = await fetch(url, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status === 403 ? `O Google negou a leitura do ${name}. Confira o acesso desta conta.` : r.status === 429 ? `O ${name} pediu uma pausa. Tente daqui a alguns minutos.` : `O ${name} não respondeu agora.`);
  return r.json();
}

export async function loadVisits(token: string, property: string, days: number, hosts: string[] | null, now = new Date()): Promise<Visits> {
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${property}`;
  // Whole days only: today is still being counted and would look like a drop.
  const end = shift(today("America/Sao_Paulo", now), -1), start = shift(end, 1 - days), before = { startDate: shift(start, -days), endDate: shift(start, -1) }, period = { startDate: start, endDate: end };
  const filter = hosts ? { dimensionFilter: { filter: { fieldName: "hostName", inListFilter: { values: hosts } } } } : {};
  const names = ["sessions", "totalUsers", "screenPageViews", "engagementRate"].map(name => ({ name }));
  const totals = (range: object) => post(`${url}:runReport`, token, { dateRanges: [range], metrics: names, ...filter }, "Analytics");
  const top = (dimension: string, metric: string) => post(`${url}:runReport`, token, { dateRanges: [period], dimensions: [{ name: dimension }], metrics: [{ name: metric }], orderBys: [{ metric: { metricName: metric }, desc: true }], limit: 10, ...filter }, "Analytics");
  const [current, previous, daily, channels, pages, live] = await Promise.all([totals(period), totals(before),
    post(`${url}:runReport`, token, { dateRanges: [period], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }], limit: 400, ...filter }, "Analytics"),
    top("sessionDefaultChannelGroup", "sessions"), top("pagePath", "screenPageViews"),
    post(`${url}:runRealtimeReport`, token, { metrics: [{ name: "activeUsers" }] }, "Analytics").catch(() => null)]);
  const value = (r: { rows?: GaRow[] }, i: number) => num(r.rows?.[0]?.metricValues?.[i]?.value), by = new Map(((daily.rows ?? []) as GaRow[]).map(r => [r.dimensionValues?.[0]?.value ?? "", num(r.metricValues?.[0]?.value)]));
  const list = (r: { rows?: GaRow[] }, name = (v: string) => v) => (r.rows ?? []).map(row => ({ name: name(row.dimensionValues?.[0]?.value || "/"), count: num(row.metricValues?.[0]?.value) }));
  return {
    metrics: [["visits", "Visitas"], ["people", "Pessoas"], ["views", "Páginas vistas"], ["engaged", "Visitas com interesse"]].map(([key, label], i) => ({ key, label, value: value(current, i), previous: value(previous, i), kind: i === 3 ? "percent" as const : "number" as const })),
    daily: everyDay(start, end).map(day => ({ day, visits: by.get(day.replaceAll("-", "")) ?? 0 })), channels: list(channels, v => channelNames[v] ?? v), pages: list(pages), now: live ? num(live.rows?.[0]?.metricValues?.[0]?.value) : null,
  };
}

type ScRow = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
export async function loadSearch(token: string, site: string, days: number, now = new Date()): Promise<Search> {
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  // Google closes the search numbers two to three days later.
  const end = shift(today("America/Los_Angeles", now), -3), start = shift(end, 1 - days);
  const query = async (startDate: string, endDate: string, dimensions: string[], rowLimit = 10): Promise<ScRow[]> => (await post(url, token, { startDate, endDate, dimensions, rowLimit, type: "web", dataState: "final" }, "Search Console")).rows ?? [];
  const [current, previous, daily, queries, pages] = await Promise.all([query(start, end, []), query(shift(start, -days), shift(start, -1), []), query(start, end, ["date"], 400), query(start, end, ["query"]), query(start, end, ["page"])]);
  const a = current[0], b = previous[0], by = new Map(daily.map(r => [r.keys?.[0], r])), short = (u: string) => { try { return new URL(u).pathname; } catch { return u; } };
  return {
    metrics: [{ key: "clicks", label: "Cliques", value: a?.clicks ?? 0, previous: b?.clicks ?? 0, kind: "number" }, { key: "impressions", label: "Vezes que apareceu", value: a?.impressions ?? 0, previous: b?.impressions ?? 0, kind: "number" },
      { key: "ctr", label: "De quem viu, clicou", value: a?.ctr ?? 0, previous: b?.ctr ?? 0, kind: "percent" }, { key: "position", label: "Posição média", value: a?.position ?? 0, previous: b?.position ?? 0, kind: "position" }],
    daily: everyDay(start, end).map(day => ({ day, clicks: by.get(day)?.clicks ?? 0, impressions: by.get(day)?.impressions ?? 0 })),
    queries: queries.map(r => ({ name: r.keys?.[0] ?? "", count: r.clicks })), pages: pages.map(r => ({ name: short(r.keys?.[0] ?? "/"), count: r.clicks })), until: end,
  };
}

/** The account and the site are approved apart by Google. One sentence says which one is missing. */
export function adsenseState(account: Pick<AdsenseAccount, "state">, sites: Pick<AdsenseSite, "domain" | "state">[], domain: string | null): Omit<ServiceState, "id" | "label"> {
  if (account.state === "CLOSED") return { state: "action", title: "Conta encerrada", detail: "O Google encerrou esta conta AdSense." };
  if (account.state !== "READY") return { state: "waiting", title: "Conta em análise", detail: "O Google ainda está analisando a conta. Abra o AdSense para ver se falta algum dado seu." };
  const site = sites.find(s => s.domain === domain) ?? (domain ? undefined : sites[0]);
  if (!site) return { state: "action", title: "Falta incluir o site", detail: "A conta está aprovada. Inclua o site no AdSense para o Google analisar." };
  if (site.state === "READY") return { state: "ok", title: "Pronto para anúncios", detail: `Conta e site ${site.domain} aprovados pelo Google.` };
  if (site.state === "NEEDS_ATTENTION") return { state: "action", title: "O site precisa de ajuste", detail: `A conta está aprovada, mas o Google pediu correção em ${site.domain}. O motivo aparece no AdSense.` };
  if (site.state === "REQUIRES_REVIEW") return { state: "action", title: "Falta pedir a análise do site", detail: `A conta está aprovada. Peça no AdSense a análise de ${site.domain}.` };
  return { state: "waiting", title: "Site em análise pelo Google", detail: `A sua conta está aprovada. O site ${site.domain} ainda está na fila de análise do Google e os anúncios só aparecem depois disso. Não há nada para fazer aqui.` };
}
