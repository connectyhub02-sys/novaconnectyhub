import "server-only";
import { analyticsReports, reportOffset, reportRange, type ExplorerReport } from "./report-catalog";
type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type GoogleReport = { rows?: Row[]; rowCount?: number; metadata?: { currencyCode?: string; subjectToThresholding?: boolean; dataLossFromOtherRow?: boolean; samplingMetadatas?: unknown[] } };
export async function analyticsExplorer(token: string, propertyId: string, params: URLSearchParams, hosts?: string[]): Promise<ExplorerReport> {
  if (!/^\d{1,20}$/.test(propertyId)) throw new Error("Selecione a propriedade do Analytics.");
  const key = params.get("report") || "daily", definition = Object.hasOwn(analyticsReports, key) ? analyticsReports[key] : null;
  if (!definition) throw new Error("Relatório inválido.");
  const range = reportRange(params), offset = reportOffset(params);
  const metrics = definition.metrics.map(col => ({ name: col.key }));
  const run = async (body: object): Promise<GoogleReport> => {
    const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${definition.realtime ? "runRealtimeReport" : "runReport"}`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(response.status === 403 ? "O Google negou acesso à propriedade ou à Analytics Data API." : response.status === 429 ? "Limite temporário do Google. Tente novamente em alguns minutos." : `Relatório temporariamente indisponível no Google (HTTP ${response.status}).`);
    return response.json();
  };
  const common = { metrics, ...(!definition.realtime && hosts?.length ? { dimensionFilter: { filter: { fieldName: "hostName", inListFilter: { values: hosts } } } } : {}) };
  const current = { ...common, ...(!definition.realtime ? { dateRanges: [{ startDate: range.startDate, endDate: range.endDate }] } : {}) };
  const [detail, total, previous] = await Promise.allSettled([
    run({ ...current, dimensions: definition.dimensions.map(col => ({ name: col.key })), orderBys: key === "daily" || key === "commerce" ? [{ dimension: { dimensionName: "date" } }] : [{ metric: { metricName: definition.metrics[0].key }, desc: true }], limit: 100, ...(!definition.realtime ? { offset } : {}) }),
    run(current),
    definition.realtime ? Promise.resolve(null) : run({ ...common, dateRanges: [{ startDate: range.previousStart, endDate: range.previousEnd }] }),
  ]);
  if (detail.status === "rejected") throw detail.reason;
  const report = detail.value;
  const notices = [definition.realtime ? "Últimos 30 minutos de toda a propriedade; o tempo real não aceita filtro por domínio." : "Dados consolidados podem levar 24–48 horas. Comparação com o período anterior de mesma duração."];
  if (report.metadata?.subjectToThresholding) notices.push("O Google aplicou limiares de privacidade a estes dados.");
  if (report.metadata?.dataLossFromOtherRow) notices.push("O Google agrupou parte dos dados em uma linha ‘outros’.");
  if (report.metadata?.samplingMetadatas?.length) notices.push("O Google retornou uma amostra dos dados.");
  if (total.status === "rejected" || previous.status === "rejected") notices.push("Totais ou comparação temporariamente indisponíveis.");
  return { columns: [...definition.dimensions, ...definition.metrics], rows: (report.rows ?? []).map(row => [...(row.dimensionValues ?? []).map(v => v.value), ...(row.metricValues ?? []).map(v => v.value)]), rowCount: report.rowCount ?? 0, offset: definition.realtime ? 0 : offset, limit: 100,
    totals: total.status === "fulfilled" ? total.value.rows?.[0]?.metricValues?.map(v => v.value) ?? metrics.map(() => "0") : [], previous: previous.status === "fulfilled" && previous.value ? previous.value.rows?.[0]?.metricValues?.map(v => v.value) ?? metrics.map(() => "0") : [], currency: report.metadata?.currencyCode, notices, startDate: range.startDate, endDate: range.endDate };
}
