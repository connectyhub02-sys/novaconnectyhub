"use client";
import { useEffect, useState } from "react";
import { analyticsReports, reportCsv, type ExplorerReport, type ReportColumn } from "@/lib/analytics/report-catalog";
export function reportValue(value: string, column: ReportColumn, currency = "BRL") {
  if (!column.format) return column.key === "date" && /^\d{8}$/.test(value) ? `${value.slice(6,8)}/${value.slice(4,6)}/${value.slice(0,4)}` : value;
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  if (column.format === "percent") return `${(number * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  if (column.format === "seconds") return `${number.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`;
  if (column.format === "currency") return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(number);
  return number.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}
export function ExportReport({ report, name }: { report: ExplorerReport; name: string }) {
  return <button type="button" className="ch-link" onClick={() => {
    const url = URL.createObjectURL(new Blob([reportCsv(report.columns, report.rows)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `${name}-${report.startDate}-${report.endDate}.csv`; link.click(); URL.revokeObjectURL(url);
  }}>Exportar esta página (CSV)</button>;
}
export function ReportTable({ report }: { report: ExplorerReport }) {
  return <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{report.columns.map(column => <th key={column.key} className="whitespace-nowrap px-3 py-3 font-medium">{column.label}</th>)}</tr></thead><tbody>{report.rows.map((row, index) => <tr key={index} className="border-t border-slate-100">{report.columns.map((column, columnIndex) => <td key={column.key} className="max-w-md break-words px-3 py-3 align-top">{reportValue(row[columnIndex] ?? "", column, report.currency)}</td>)}</tr>)}</tbody></table>{!report.rows.length && <p className="p-4 text-sm text-slate-600">Nenhum dado retornado para os filtros escolhidos. Eventos e compras dependem da instrumentação do site.</p>}</div>;
}
export function AnalyticsExplorerConsole({ endpoint, propertyId }: { endpoint: string; propertyId?: string }) {
  const [kind, setKind] = useState("daily"), [start, setStart] = useState(""), [end, setEnd] = useState("");
  const [applied, setApplied] = useState({ start: "", end: "", revision: 0 }), [offset, setOffset] = useState(0);
  const [state, setState] = useState<{ key: string; report?: ExplorerReport; error?: string }>({ key: "" });
  const params = new URLSearchParams({ report: kind, offset: String(offset) });
  if (applied.start) params.set("start", applied.start); if (applied.end) params.set("end", applied.end);
  const url = `${endpoint}${endpoint.includes("?") ? "&" : "?"}${params}`, key = `${url}:${applied.revision}:${propertyId}`;
  const busy = state.key !== key, report = !busy ? state.report : undefined;
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Relatório indisponível.");
      if (!controller.signal.aborted) setState({ key, report: data.report });
    }).catch(error => { if (!controller.signal.aborted) setState({ key, error: error instanceof Error ? error.message : "Relatório indisponível." }); });
    return () => controller.abort();
  }, [url, key]);
  const definition = analyticsReports[kind];
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6" aria-label="Relatórios completos do Analytics">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Relatórios do Google Analytics</h2><p className="text-sm text-slate-500">Dados da propriedade {propertyId || "da ConnectyHub"}. Até 100 linhas por página.</p></div>{report && <ExportReport report={report} name={`analytics-${kind}`}/>}</div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); setOffset(0); setApplied({ start, end, revision: applied.revision + 1 }); }}>
      <label className="min-w-52 flex-1 text-sm">Relatório<select className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" value={kind} onChange={event => { setKind(event.target.value); setOffset(0); }}>{Object.entries(analyticsReports).map(([id, value]) => <option key={id} value={id}>{value.label}</option>)}</select></label>
      {!definition.realtime && <><label className="text-sm">De<input aria-label="Data inicial" className="mt-1 block min-h-11 rounded-lg border border-slate-300 px-3" type="date" value={start} onChange={e => setStart(e.target.value)}/></label><label className="text-sm">Até<input aria-label="Data final" className="mt-1 block min-h-11 rounded-lg border border-slate-300 px-3" type="date" value={end} onChange={e => setEnd(e.target.value)}/></label></>}
      <button disabled={busy} className="min-h-11 rounded-lg bg-blue-700 px-4 text-sm text-white disabled:opacity-50">{busy ? "Consultando…" : "Aplicar / atualizar"}</button>
    </form>
    {!busy && state.error && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{state.error}</p>}
    {busy && <p role="status" className="py-8 text-sm text-slate-500">Consultando os relatórios no Google…</p>}
    {report && <><p className="text-xs text-slate-500">{definition.realtime ? "Últimos 30 minutos" : `${report.startDate} a ${report.endDate}`} · {report.rowCount.toLocaleString("pt-BR")} linhas disponíveis</p>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{definition.metrics.map((metric, index) => <div key={metric.key} className="rounded-xl border border-slate-200 p-3"><p className="text-xs text-slate-500">{metric.label}</p><p className="my-1 text-xl font-semibold">{report.totals[index] === undefined ? "—" : reportValue(report.totals[index], metric, report.currency)}</p>{report.previous[index] !== undefined && <p className="text-xs text-slate-500">Anterior: {reportValue(report.previous[index], metric, report.currency)}</p>}</div>)}</div>
      <ReportTable report={report}/>
      {!definition.realtime && <div className="flex items-center gap-4 text-sm"><button className="ch-link disabled:opacity-40" disabled={!offset} onClick={() => setOffset(offset - 100)}>Anterior</button><span>Página {offset / 100 + 1}</span><button className="ch-link disabled:opacity-40" disabled={offset + 100 >= report.rowCount || offset >= 100000} onClick={() => setOffset(offset + 100)}>Próxima</button></div>}
      {report.notices.map(note => <p key={note} className="text-xs text-slate-500">{note}</p>)}
      <p className="text-xs text-slate-500">Receita, eventos principais e campanhas aparecem conforme o rastreamento configurado na propriedade. Não há substituição de valores ausentes por estimativas.</p></>}
  </section>;
}
