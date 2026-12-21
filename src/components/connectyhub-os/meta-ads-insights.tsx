"use client";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Lightbulb, Loader2, ShieldCheck, Table2, BarChart3, X } from "lucide-react";
import type { ManagerDaily } from "@/lib/meta/ads-manager";
import type { MetaRecommendation } from "@/lib/meta/ads-recommendations-model";
import { resultOf, type ManagerLevel, type ManagerMetrics } from "@/lib/meta/ads-manager-model";
import { PanelTabs } from "./panel-tabs";

const drawer = "fixed inset-0 z-50 flex justify-end bg-slate-900/40";

/** Meta's recommendations for the account, with "Aplicar" for the ones that do not change money or material. */
export function RecommendationsPanel({ base, canEdit, names, onClose, onApplied }: { base: string; canEdit: boolean; names: Record<string, string>; onClose: () => void; onApplied: (m: string) => void }) {
  const [list, setList] = useState<MetaRecommendation[] | null>(null), [available, setAvailable] = useState(true), [error, setError] = useState("");
  const [confirm, setConfirm] = useState<MetaRecommendation | null>(null), [agree, setAgree] = useState(false), [busy, setBusy] = useState(false), [revision, setRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`${base}&view=recommendations`, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Recomendações indisponíveis."); setList(d.recommendations); setAvailable(d.available !== false); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Recomendações indisponíveis."); });
    return () => abort.abort();
  }, [base, revision]);
  async function apply() {
    if (!confirm) return;
    setBusy(true); setError("");
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "recommendation_apply", signature: confirm.signature, confirm: true }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível aplicar.");
      setConfirm(null); setAgree(false); setList(null); setRevision(n => n + 1); onApplied("Recomendação aplicada na Meta. Ela pode recomeçar o aprendizado dos itens afetados.");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível aplicar."); } finally { setBusy(false); }
  }
  return <div role="dialog" aria-modal="true" aria-label="Recomendações da Meta" className={drawer} onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <aside className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
      <header className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3"><div><h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900"><Lightbulb size={17} className="text-amber-500"/>Recomendações da Meta</h2>
        <p className="text-xs text-slate-500">Dicas que a própria Meta calcula para esta conta, com o ganho que ela estima.</p></div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button></header>
      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        {!list && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={15} className="animate-spin"/>Consultando a Meta…</p>}
        {list && !list.length && <p className="rounded-xl bg-slate-50 p-3 text-slate-600">{available ? "Nenhuma recomendação agora. A Meta sugere mudanças quando as campanhas têm dados suficientes." : "A Meta ainda não oferece recomendações para esta conta."}</p>}
        {list?.map(r => <article key={r.signature} className="space-y-2 rounded-xl border border-slate-200 p-3">
          <div className="flex items-start justify-between gap-2"><p className="font-semibold text-slate-900">{r.label}</p>{r.score != null && <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">+{r.score} pts</span>}</div>
          {r.body && <p className="text-xs text-slate-600">{r.body}</p>}
          {r.lift && <p className="text-xs text-emerald-700">Ganho estimado pela Meta: {r.lift}</p>}
          {r.objectIds.length > 0 && <p className="text-[11px] text-slate-500">Vale para: {r.objectIds.map(id => names[id] ?? id).join(", ")}</p>}
          <div className="flex flex-wrap gap-2">
            {r.applicable && canEdit && <button type="button" onClick={() => { setConfirm(r); setAgree(false); }} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">Aplicar</button>}
            {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Ver na Meta<ExternalLink size={11}/></a>}
          </div>
          {!r.applicable && <p className="text-[11px] text-slate-500">Esta muda verba ou material: aplique pela Meta, onde você vê a mudança exata.</p>}
          {confirm?.signature === r.signature && <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
            <p>A Meta vai mudar a configuração dos itens indicados. A verba não muda, mas o aprendizado pode recomeçar.</p>
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>Entendi e quero aplicar.</label>
            <div className="flex gap-2"><button type="button" disabled={!agree || busy} onClick={apply} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40">{busy && <Loader2 size={12} className="animate-spin"/>}Aplicar agora</button>
              <button type="button" onClick={() => setConfirm(null)} className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-white">Cancelar</button></div>
          </div>}
        </article>)}
      </div>
      <p className="flex items-center gap-1.5 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500"><ShieldCheck size={13} className="text-emerald-600"/>Cada aplicação fica registrada com o seu usuário.</p>
    </aside>
  </div>;
}

type Metric = "results" | "spend" | "cost" | "impressions" | "reach" | "linkClicks" | "ctr" | "cpm";
const metricLabels: Record<Metric, string> = { results: "Resultados", spend: "Valor usado", cost: "Custo por resultado", impressions: "Impressões", reach: "Alcance", linkClicks: "Cliques no link", ctr: "CTR", cpm: "CPM" };

/** "Ver gráficos" of one row: the chosen metric day by day, with hover values and a table view. */
export function RowChart({ base, level, row, goal, period, currency, onClose }: { base: string; level: ManagerLevel; row: { id: string; name: string }; goal: string | null; period: { since: string; until: string }; currency: string; onClose: () => void }) {
  const [data, setData] = useState<ManagerDaily | null>(null), [error, setError] = useState(""), [metric, setMetric] = useState<Metric>("results"), [table, setTable] = useState(false), [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    const q = new URLSearchParams({ view: "daily", level, id: row.id, since: period.since, until: period.until });
    fetch(`${base}&${q}`, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Gráfico indisponível."); setData(d); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Gráfico indisponível."); });
    return () => abort.abort();
  }, [base, level, row.id, period.since, period.until]);
  const money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
  const value = (m: ManagerMetrics): number | null => {
    const res = resultOf(m, goal)?.value ?? 0;
    switch (metric) {
      case "results": return res; case "spend": return m.spend; case "cost": return res ? m.spend / res : null; case "impressions": return m.impressions;
      case "reach": return m.reach; case "linkClicks": return m.linkClicks; case "ctr": return m.ctr; case "cpm": return m.cpm;
    }
  };
  const show = (v: number | null) => v == null ? "—" : ["spend", "cost", "cpm"].includes(metric) ? money(v) : metric === "ctr" ? `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%` : v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  const points = useMemo(() => (data?.days ?? []).map(d => ({ date: d.date, v: value(d.metrics) })), [data, metric]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(0, ...points.map(p => p.v ?? 0)) || 1;
  const W = 640, H = 220, pad = { l: 8, r: 8, t: 12, b: 26 }, step = (W - pad.l - pad.r) / Math.max(1, points.length), bar = Math.max(2, Math.min(28, step - 2));
  const y = (v: number) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  const day = (d: string) => d.slice(8, 10) + "/" + d.slice(5, 7);
  const label = goal ? resultOf(data?.days[0]?.metrics ?? null, goal)?.label : null;
  return <div role="dialog" aria-modal="true" aria-label="Gráfico" className={drawer} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl">
      <header className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3"><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Gráficos</p>
        <h2 className="truncate text-base font-semibold text-slate-900">{row.name}</h2><p className="text-[11px] text-slate-400">{day(period.since)} a {day(period.until)}{label ? ` · resultado: ${label.toLowerCase()}` : ""}</p></div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button></header>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <PanelTabs variant="sub" label="Métrica" value={metric} onChange={v => setMetric(v as Metric)} items={(Object.keys(metricLabels) as Metric[]).map(id => ({ id, label: metricLabels[id] }))}/>
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {!data && !error && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin"/>Consultando a Meta…</p>}
        {data && <>
          <div className="flex items-center justify-between text-xs text-slate-600"><span>Total no período: <b className="text-slate-900">{show(["cost", "ctr", "cpm"].includes(metric) ? null : points.reduce((n, p) => n + (p.v ?? 0), 0))}</b></span>
            <button type="button" onClick={() => setTable(t => !t)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 hover:bg-slate-50">{table ? <><BarChart3 size={13}/>Ver gráfico</> : <><Table2 size={13}/>Ver tabela</>}</button></div>
          {table ? <table className="w-full text-left text-xs"><thead className="text-slate-500"><tr><th className="py-1 font-medium">Dia</th><th className="py-1 text-right font-medium">{metricLabels[metric]}</th></tr></thead>
            <tbody>{points.map(p => <tr key={p.date} className="border-t border-slate-100"><td className="py-1">{day(p.date)}</td><td className="py-1 text-right">{show(p.v)}</td></tr>)}</tbody></table>
          : <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${metricLabels[metric]} por dia`} onMouseLeave={() => setHover(null)}>
              {[0.25, 0.5, 0.75, 1].map(f => <line key={f} x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} stroke="#E4E6EB" strokeWidth={1}/>)}
              <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="#BCC0C4" strokeWidth={1}/>
              {points.map((p, i) => { const x = pad.l + i * step + (step - bar) / 2, v = p.v ?? 0, top = y(v), h = H - pad.b - top;
                return <g key={p.date} onMouseEnter={() => setHover(i)}>
                  <rect x={pad.l + i * step} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent"/>
                  {h > 0 && <path d={`M${x},${H - pad.b} V${top + Math.min(4, h)} Q${x},${top} ${x + Math.min(4, bar / 2)},${top} H${x + bar - Math.min(4, bar / 2)} Q${x + bar},${top} ${x + bar},${top + Math.min(4, h)} V${H - pad.b} Z`} fill={hover === i ? "#0B5FCC" : "#1877F2"}/>}
                  {(points.length <= 10 || i % Math.ceil(points.length / 8) === 0) && <text x={x + bar / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="#65676B">{day(p.date)}</text>}
                </g>; })}
            </svg>
            {hover != null && points[hover] && <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow" style={{ left: `${Math.min(80, (hover + 0.5) / points.length * 100)}%` }}>
              <p className="text-slate-500">{day(points[hover].date)}</p><p className="font-semibold text-slate-900">{show(points[hover].v)}</p></div>}
          </div>}
          <p className="text-[11px] text-slate-500">Dias sem entrega aparecem zerados. Resultados contam pela data da conversão, como na Meta.</p>
        </>}
      </div>
    </aside>
  </div>;
}
