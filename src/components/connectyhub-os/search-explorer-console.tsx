"use client";
import { useEffect, useState } from "react";
import { ExportReport, ReportTable, reportValue } from "./analytics-explorer-console";
import type { ExplorerReport } from "@/lib/analytics/report-catalog";
type Site = { siteUrl: string; permissionLevel: string };
type Sitemap = { path: string; lastSubmitted?: string; lastDownloaded?: string; errors?: string; warnings?: string; isPending?: boolean; contents?: { type: string; submitted?: string }[] };
type Inspection = { indexStatusResult?: { verdict?: string; coverageState?: string; robotsTxtState?: string; indexingState?: string; pageFetchState?: string; lastCrawlTime?: string; googleCanonical?: string; userCanonical?: string; crawledAs?: string; sitemap?: string[]; referringUrls?: string[] }; richResultsResult?: { verdict?: string } };
const reports = { date: "Evolução diária", query: "Consultas", page: "Páginas", country: "Países", device: "Dispositivos", searchAppearance: "Aparência na pesquisa", sitemaps: "Sitemaps", inspect: "Inspeção de URL" };
export function SearchExplorerConsole({ endpoint, admin = false }: { endpoint: string; admin?: boolean }) {
  const [setup, setSetup] = useState<{ site: string; sites: Site[]; canManage: boolean } | null>(null), [selection, setSelection] = useState("");
  const [kind, setKind] = useState("query"), [offset, setOffset] = useState(0), [revision, setRevision] = useState(0);
  const [filters, setFilters] = useState({ start: "", end: "", type: "web", query: "", page: "", url: "" }), [applied, setApplied] = useState(filters);
  const [state, setState] = useState<{ key: string; report?: ExplorerReport; sitemaps?: Sitemap[]; inspection?: Inspection; error?: string }>({ key: "" });
  const [setupError, setSetupError] = useState(""), [saving, setSaving] = useState(false);
  const separator = endpoint.includes("?") ? "&" : "?";
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${endpoint}${separator}action=setup`, { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      if (!controller.signal.aborted) { setSetup(data); setSelection(data.site); }
    }).catch(error => { if (!controller.signal.aborted) setSetupError(error instanceof Error ? error.message : "Falha ao consultar a conexão."); });
    return () => controller.abort();
  }, [endpoint, separator]);
  const params = new URLSearchParams({ ...Object.fromEntries(Object.entries(applied).filter(([,value]) => value)), report: kind, offset: String(offset) });
  if (kind === "sitemaps" || kind === "inspect") params.set("action", kind);
  const url = `${endpoint}${separator}${params}`, key = `${url}:${revision}:${setup?.site}`;
  const enabled = Boolean(setup?.site) && (kind !== "inspect" || Boolean(applied.url));
  const busy = enabled && state.key !== key, report = !busy && enabled ? state.report : undefined;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Consulta indisponível.");
      if (!controller.signal.aborted) setState({ key, ...data });
    }).catch(error => { if (!controller.signal.aborted) setState({ key, error: error instanceof Error ? error.message : "Consulta indisponível." }); });
    return () => controller.abort();
  }, [url, key, enabled]);
  async function save() {
    setSaving(true); setSetupError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ site: selection }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setSetup(current => current ? { ...current, site: data.site } : current); setOffset(0);
    } catch (error) { setSetupError(error instanceof Error ? error.message : "Falha ao selecionar a propriedade."); }
    finally { setSaving(false); }
  }
  const field = "mt-1 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";
  const inspection = !busy && state.key === key ? state.inspection : undefined;
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <div><h2 className="text-lg font-semibold">Google Search Console</h2><p className="text-sm text-slate-500">{setup?.site || "Conecte e selecione a propriedade verificada desta empresa."}</p></div>
    {setup?.canManage && <div className="flex flex-wrap items-end gap-3"><label className="min-w-0 flex-1 text-sm">Propriedade<select className={field} value={selection} onChange={e => setSelection(e.target.value)}><option value="">Escolha a propriedade</option>{setup.sites.map(site => <option key={site.siteUrl} value={site.siteUrl}>{site.siteUrl}</option>)}</select></label><button disabled={saving || !selection || selection === setup.site} onClick={() => void save()} className="min-h-11 rounded-lg bg-blue-700 px-4 text-sm text-white disabled:opacity-50">{saving ? "Salvando…" : "Usar esta propriedade"}</button></div>}
    {setupError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{setupError}</p>}
    {!admin && <a className="ch-link inline-block" href="/dashboard/integracoes#google-ads-guiado">Gerenciar conexão Google</a>}
    {setup && !setup.site && <p className="text-sm text-slate-600">Um gestor precisa escolher uma propriedade verificada da conta Google. Publicar uma página não garante indexação nem cria automaticamente uma propriedade no Google.</p>}
    {setup?.site && <><form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); setOffset(0); setApplied(filters); setRevision(revision + 1); }}>
      <label className="min-w-48 flex-1 text-sm">Relatório<select className={field} value={kind} onChange={e => { setKind(e.target.value); setOffset(0); }}>{Object.entries(reports).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {!["sitemaps", "inspect"].includes(kind) && <><label className="text-sm">Pesquisa<select className={field} value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })}>{Object.entries({ web: "Web", image: "Imagens", video: "Vídeos", news: "Notícias", discover: "Discover", googleNews: "Google Notícias" }).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>{(["start", "end"] as const).map(id => <label className="text-sm" key={id}>{id === "start" ? "De" : "Até"}<input className={field} type="date" value={filters[id]} onChange={e => setFilters({ ...filters, [id]: e.target.value })}/></label>)}{(["query", "page"] as const).map(id => <label className="text-sm" key={id}>{id === "query" ? "Consulta contém" : "Página contém"}<input className={field} maxLength={500} value={filters[id]} onChange={e => setFilters({ ...filters, [id]: e.target.value })}/></label>)}</>}
      {kind === "inspect" && <label className="min-w-56 flex-1 text-sm">URL desta propriedade<input type="url" required maxLength={2048} className={field} placeholder="https://seu-dominio.com/pagina" value={filters.url} onChange={e => setFilters({ ...filters, url: e.target.value })}/></label>}
      <button className="min-h-11 rounded-lg bg-blue-700 px-4 text-sm text-white disabled:opacity-50" disabled={busy}>{busy ? "Consultando…" : kind === "inspect" ? "Inspecionar" : "Aplicar / atualizar"}</button>
    </form>
    {busy && <p role="status" className="py-6 text-sm text-slate-500">Consultando o Google…</p>}
    {!busy && enabled && state.key === key && state.error && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{state.error}</p>}
    {report && <><div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500"><span>{report.startDate} a {report.endDate}</span><ExportReport report={report} name={`google-search-${kind}`}/></div><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{report.columns.slice(1).map((metric,index) => <div className="rounded-xl border border-slate-200 p-3" key={metric.key}><p className="text-xs text-slate-500">{metric.label}</p><p className="my-1 text-xl font-semibold">{report.totals[index] === undefined ? "—" : metric.key === "position" && !Number(report.totals[1]) ? "—" : reportValue(report.totals[index], metric)}</p>{report.previous[index] !== undefined && <p className="text-xs text-slate-500">Anterior: {metric.key === "position" && !Number(report.previous[1]) ? "—" : reportValue(report.previous[index], metric)}</p>}</div>)}</div><ReportTable report={report}/><div className="flex items-center gap-4 text-sm"><button className="ch-link disabled:opacity-40" disabled={!offset} onClick={() => setOffset(offset - 100)}>Anterior</button><span>Página {offset / 100 + 1}</span><button className="ch-link disabled:opacity-40" disabled={report.rows.length < 100 || offset >= 100000} onClick={() => setOffset(offset + 100)}>Próxima</button></div>{report.notices.map(note => <p className="text-xs text-slate-500" key={note}>{note}</p>)}</>}
    {!busy && state.key === key && kind === "sitemaps" && state.sitemaps && <div className="space-y-3">{state.sitemaps.map(map => <article className="rounded-xl border border-slate-200 p-4 text-sm" key={map.path}><p className="break-all font-medium">{map.path}</p><p className="mt-2 text-slate-600">{map.isPending ? "Processamento pendente" : "Processado"} · Erros: {map.errors ?? "0"} · Avisos: {map.warnings ?? "0"}</p><p className="text-slate-500">Último envio: {map.lastSubmitted || "—"} · Última leitura: {map.lastDownloaded || "—"}</p>{map.contents?.map(content => <p key={content.type}>{content.type}: {content.submitted ?? "—"} URLs enviadas</p>)}</article>)}{!state.sitemaps.length && <p className="text-sm text-slate-600">Nenhum sitemap retornado para esta propriedade.</p>}</div>}
    {inspection && kind === "inspect" && <dl className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">{Object.entries({ "Situação no índice": inspection.indexStatusResult?.coverageState, "Veredito": inspection.indexStatusResult?.verdict, "Robots.txt": inspection.indexStatusResult?.robotsTxtState, "Indexação permitida": inspection.indexStatusResult?.indexingState, "Busca da página": inspection.indexStatusResult?.pageFetchState, "Último rastreamento": inspection.indexStatusResult?.lastCrawlTime, "Canônica escolhida pelo Google": inspection.indexStatusResult?.googleCanonical, "Canônica declarada": inspection.indexStatusResult?.userCanonical, "Rastreador": inspection.indexStatusResult?.crawledAs, "Resultados avançados": inspection.richResultsResult?.verdict, "Sitemaps": inspection.indexStatusResult?.sitemap?.join(", "), "Páginas de referência": inspection.indexStatusResult?.referringUrls?.join(", ") }).map(([label,value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="break-all text-sm">{value || "Não informado pelo Google"}</dd></div>)}</dl>}
    {kind === "inspect" && <p className="text-xs text-slate-500">Consulta a versão conhecida pelo índice do Google. Não faz teste ao vivo nem solicita indexação.</p>}
    <a className="ch-link inline-block" href={`https://search.google.com/search-console?resource_id=${encodeURIComponent(setup.site)}`} target="_blank" rel="noreferrer">Abrir no Search Console</a></>}
  </section>;
}
