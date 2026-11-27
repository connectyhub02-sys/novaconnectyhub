import "server-only";
import { reportOffset, reportRange, type ExplorerReport } from "./report-catalog";
export const searchDimensions = { date: "Evolução diária", query: "Consultas", page: "Páginas", country: "Países", device: "Dispositivos", searchAppearance: "Aparência na pesquisa" };
export type SearchSite = { siteUrl: string; permissionLevel: string };
async function google(token: string, path: string, body?: object) {
  const response = await fetch(path, { method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!response.ok) throw new Error(response.status === 403 ? "O Google negou acesso a esta propriedade ou recurso do Search Console." : `Search Console indisponível (HTTP ${response.status}). Confira a propriedade e tente novamente.`);
  return response.json();
}
export async function searchSites(token: string): Promise<SearchSite[]> {
  const result = await google(token, "https://www.googleapis.com/webmasters/v3/sites");
  return (result.siteEntry ?? []).filter((site: SearchSite) => site.permissionLevel !== "siteUnverifiedUser");
}
export function urlBelongsToSite(value: string, site: string) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false;
    if (site.startsWith("sc-domain:")) { const domain = site.slice(10).toLowerCase(); return url.hostname === domain || url.hostname.endsWith(`.${domain}`); }
    const prefix = new URL(site);
    return url.origin === prefix.origin && url.pathname.startsWith(prefix.pathname);
  } catch { return false; }
}
export async function searchInspect(token: string, site: string, url: string) {
  if (url.length > 2048 || !urlBelongsToSite(url, site)) throw new Error("Informe uma URL pertencente à propriedade selecionada.");
  const result = await google(token, "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", { inspectionUrl: url, siteUrl: site, languageCode: "pt-BR" });
  // Inspection is a read of Google's index, not a live crawl or indexing request.
  return result.inspectionResult ?? {};
}
export async function searchSitemaps(token: string, site: string) {
  const result = await google(token, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps`);
  return result.sitemap ?? [];
}
type SearchRow = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
export async function searchExplorer(token: string, site: string, params: URLSearchParams): Promise<ExplorerReport> {
  const dimension = params.get("report") || "query";
  if (!Object.hasOwn(searchDimensions, dimension)) throw new Error("Relatório de pesquisa inválido.");
  const type = params.get("type") || "web";
  if (!["web", "image", "video", "news", "discover", "googleNews"].includes(type)) throw new Error("Tipo de pesquisa inválido.");
  // Defaults use Pacific dates, the timezone in which Search Console aggregates data.
  const pacific = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const yesterday = new Date(`${pacific}T12:00:00Z`); yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const range = reportRange(params, yesterday), offset = reportOffset(params);
  const filters = ["query", "page"].flatMap(key => { const expression = params.get(key)?.trim(); if (!expression) return []; if (expression.length > 500) throw new Error("Filtro muito longo."); return [{ dimension: key, operator: "contains", expression }]; });
  const common = { type, dataState: "final", ...(filters.length ? { dimensionFilterGroups: [{ filters }] } : {}) };
  const query = async (startDate: string, endDate: string, dimensions: string[], startRow = 0): Promise<{ rows?: SearchRow[] }> => google(token, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, { ...common, startDate, endDate, dimensions, startRow, rowLimit: 100 });
  const [detail, total, previous] = await Promise.allSettled([query(range.startDate, range.endDate, [dimension], offset), query(range.startDate, range.endDate, []), query(range.previousStart, range.previousEnd, [])]);
  if (detail.status === "rejected") throw detail.reason;
  const values = (row?: SearchRow) => row ? [String(row.clicks), String(row.impressions), String(row.ctr), String(row.position)] : ["0", "0", "0", "0"];
  const rows = detail.value.rows ?? [];
  return { columns: [{ key: dimension, label: searchDimensions[dimension as keyof typeof searchDimensions] }, { key: "clicks", label: "Cliques", format: "number" }, { key: "impressions", label: "Impressões", format: "number" }, { key: "ctr", label: "CTR", format: "percent" }, { key: "position", label: "Posição média", format: "number" }], rows: rows.map(row => [...(row.keys ?? [""]), ...values(row)]), rowCount: offset + rows.length + (rows.length === 100 ? 1 : 0), offset, limit: 100, totals: total.status === "fulfilled" ? values(total.value.rows?.[0]) : [], previous: previous.status === "fulfilled" ? values(previous.value.rows?.[0]) : [], startDate: range.startDate, endDate: range.endDate, notices: ["Dados finais no fuso do Pacífico. O Google pode levar dias para consolidar o período e omite consultas por privacidade. As linhas não representam necessariamente todos os acessos.", ...(total.status === "rejected" || previous.status === "rejected" ? ["Totais ou comparação indisponíveis para este tipo de pesquisa."] : [])] };
}
