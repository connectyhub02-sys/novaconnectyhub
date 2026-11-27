export type ReportColumn = { key: string; label: string; format?: "number" | "percent" | "seconds" | "currency" };
export type ReportDefinition = { label: string; dimensions: ReportColumn[]; metrics: ReportColumn[]; realtime?: boolean };
const d = (key: string, label: string): ReportColumn => ({ key, label });
const m = (key: string, label: string, format: ReportColumn["format"] = "number"): ReportColumn => ({ key, label, format });
const engagement = [m("totalUsers", "Usuários"), m("sessions", "Sessões"), m("engagedSessions", "Sessões engajadas"), m("engagementRate", "Taxa de engajamento", "percent"), m("averageSessionDuration", "Duração média", "seconds"), m("keyEvents", "Eventos principais")];
export const analyticsReports: Record<string, ReportDefinition> = {
  daily: { label: "Evolução diária", dimensions: [d("date", "Data")], metrics: engagement },
  channels: { label: "Canais de aquisição", dimensions: [d("sessionDefaultChannelGroup", "Canal")], metrics: engagement },
  sources: { label: "Origens e mídias", dimensions: [d("sessionSourceMedium", "Origem / mídia")], metrics: engagement },
  campaigns: { label: "Campanhas", dimensions: [d("sessionCampaignName", "Campanha")], metrics: engagement },
  acquisition: { label: "Aquisição de usuários", dimensions: [d("firstUserSourceMedium", "Primeira origem / mídia")], metrics: [m("newUsers", "Novos usuários"), m("totalUsers", "Usuários"), m("keyEvents", "Eventos principais")] },
  pages: { label: "Páginas e telas", dimensions: [d("pagePath", "Página"), d("pageTitle", "Título")], metrics: [m("screenPageViews", "Visualizações"), m("totalUsers", "Usuários"), m("userEngagementDuration", "Engajamento total", "seconds"), m("eventCount", "Eventos")] },
  landing: { label: "Páginas de entrada", dimensions: [d("landingPagePlusQueryString", "Página de entrada")], metrics: engagement },
  events: { label: "Eventos e conversões", dimensions: [d("eventName", "Evento")], metrics: [m("eventCount", "Ocorrências"), m("totalUsers", "Usuários"), m("keyEvents", "Eventos principais")] },
  countries: { label: "Países", dimensions: [d("country", "País")], metrics: engagement },
  cities: { label: "Cidades", dimensions: [d("country", "País"), d("region", "Região"), d("city", "Cidade")], metrics: engagement },
  devices: { label: "Dispositivos", dimensions: [d("deviceCategory", "Dispositivo")], metrics: engagement },
  browsers: { label: "Navegadores e sistemas", dimensions: [d("browser", "Navegador"), d("operatingSystem", "Sistema")], metrics: engagement },
  commerce: { label: "Receita e compras", dimensions: [d("date", "Data")], metrics: [m("totalRevenue", "Receita total", "currency"), m("purchaseRevenue", "Receita de compras", "currency"), m("ecommercePurchases", "Compras"), m("transactions", "Transações")] },
  realtime: { label: "Tempo real · 30 minutos", realtime: true, dimensions: [d("country", "País"), d("deviceCategory", "Dispositivo")], metrics: [m("activeUsers", "Usuários ativos"), m("screenPageViews", "Visualizações"), m("eventCount", "Eventos")] },
};
export type ExplorerReport = { columns: ReportColumn[]; rows: string[][]; rowCount: number; offset: number; limit: number; totals: string[]; previous: string[]; currency?: string; notices: string[]; startDate: string; endDate: string };
export function reportRange(params: URLSearchParams, now = new Date(), maxDays = 366) {
  const today = now.toISOString().slice(0, 10);
  const fallback = new Date(`${today}T12:00:00Z`); fallback.setUTCDate(fallback.getUTCDate() - 29);
  const startDate = params.get("start") || fallback.toISOString().slice(0, 10), endDate = params.get("end") || today;
  const valid = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  if (!valid(startDate) || !valid(endDate) || startDate > endDate || endDate > today) throw new Error("Escolha datas válidas, até hoje, em ordem cronológica.");
  const days = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86400000) + 1;
  if (days > maxDays) throw new Error(`Consulte no máximo ${maxDays} dias por vez.`);
  const previousEnd = new Date(Date.parse(startDate) - 86400000), previousStart = new Date(Date.parse(startDate) - days * 86400000);
  return { startDate, endDate, previousStart: previousStart.toISOString().slice(0, 10), previousEnd: previousEnd.toISOString().slice(0, 10) };
}
export function reportOffset(params: URLSearchParams) {
  const value = params.get("offset") || "0";
  if (!/^\d+$/.test(value) || Number(value) > 100000 || Number(value) % 100 !== 0) throw new Error("Página inválida.");
  return Number(value);
}
export function reportCsv(columns: ReportColumn[], rows: string[][]) {
  const cell = (value: string) => `"${(/^[\s]*[=+@-]/.test(value) ? "'" + value : value).replaceAll('"', '""')}"`;
  return "\ufeff" + [columns.map(col => col.label), ...rows].map(row => row.map(cell).join(";")).join("\r\n");
}
