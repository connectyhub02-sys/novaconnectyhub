"use client";
import { useState } from "react";
import { Ban, EyeOff, FileText, Globe, Images, Loader2, type LucideIcon } from "lucide-react";
import type { AssetRow, Loss, PageRow, PlacementRow } from "@/lib/google-ads/insights";
import { assetFieldLabels, kindLabels, lossAdvice, rates, shareText, type Metrics } from "@/lib/google-ads/model";
import { ListPages } from "./list-pages";
import { Busy, Dialog, Done, Pill, Problem, btn, card, money, num, small, useView, type Api } from "./google-ads-kit";

export type InsightTab = "losses" | "assets" | "pages" | "placements";
export const insightTabs: { id: InsightTab; label: string; icon: LucideIcon; iconColor: string }[] = [{ id: "losses", label: "Por que não aparece mais", icon: EyeOff, iconColor: "#DC2626" }, { id: "assets", label: "Textos e imagens", icon: Images, iconColor: "#7C3AED" }, { id: "pages", label: "Páginas", icon: FileText, iconColor: "#0284C7" }, { id: "placements", label: "Sites e aplicativos", icon: Globe, iconColor: "#059669" }];
export const isInsight = (v: string): v is InsightTab => insightTabs.some(t => t.id === v);
type Range = { since: string; until: string };
const about: Record<InsightTab, string> = {
  losses: "De cada 100 vezes que o seu anúncio podia aparecer, quantas ele apareceu e o que impediu as outras.",
  assets: "Quanto cada título, descrição, imagem e vídeo participou. O anúncio mostra vários juntos, então não some as linhas.",
  pages: "Quais páginas do seu site recebem os cliques e trazem resultado.",
  placements: "Onde os anúncios visuais apareceram. Bloqueie o que gasta sem trazer cliente.",
};
const numbers = (m: Metrics) => { const x = rates(m); return `${money(m.cost)} · ${num(m.clicks)} cliques · ${num(m.conversions, 1)} conversões${x.cpa ? ` · ${money(x.cpa)} cada` : ""}`; };
export function Insight({ api, range, tab }: { api: Api; range: Range; tab: InsightTab }) {
  const view = useView<{ rows: unknown[] }>(api, tab, range), [page, setPage] = useState(1), [field, setField] = useState("all"), rows = view.loading ? [] : view.data?.rows ?? [];
  const fields = tab === "assets" ? [...new Set((rows as AssetRow[]).map(r => r.field))] : [], list = tab === "assets" && field !== "all" ? (rows as AssetRow[]).filter(r => r.field === field) : rows, at = Math.min(page, Math.max(1, Math.ceil(list.length / 10))), shown = list.slice((at - 1) * 10, at * 10);
  return <div className="space-y-3"><p className="text-sm text-slate-700">{about[tab]}</p>{fields.length > 1 && <div className="flex flex-wrap gap-1.5">{["all", ...fields].map(f => <button key={f} type="button" aria-pressed={field === f} className={`${field === f ? btn.blue : btn.line} ${small}`} onClick={() => { setField(f); setPage(1); }}>{f === "all" ? "Todos" : assetFieldLabels[f]}</button>)}</div>}
    <Problem>{view.error}</Problem>{view.loading && <Busy/>}{!view.loading && !view.error && !rows.length && <p className={`${card} p-6 text-center text-sm text-slate-700`}>Sem exibições neste período. Os números aparecem depois que os anúncios rodam.</p>}
    {shown.length > 0 && <>{tab === "losses" ? <Losses rows={shown as Loss[]}/> : tab === "assets" ? <Assets rows={shown as AssetRow[]}/> : tab === "pages" ? <Pages rows={shown as PageRow[]}/> : <Placements api={api} rows={shown as PlacementRow[]}/>}<ListPages page={at} perPage={10} count={list.length} noun="linhas" onChange={setPage}/></>}</div>;
}
/** The part shown and the two reasons for the rest, always written beside the bar. */
function Losses({ rows }: { rows: Loss[] }) {
  const parts = [["shown", "Apareceu", "bg-blue-600"], ["budget", "Faltou verba", "bg-amber-500"], ["rank", "Posição baixa", "bg-rose-500"]] as const;
  return <ul className="space-y-2">{rows.map(r => { const tip = lossAdvice(r); return <li key={r.id} className={`${card} space-y-2 p-4`}><div className="flex flex-wrap items-baseline justify-between gap-x-3"><b className="break-words text-sm text-slate-900">{r.name}</b><span className="text-xs text-slate-600">{kindLabels[r.kind] ?? ""} · {numbers(r.metrics)}</span></div>
    {tip ? <><div className="flex h-2.5 gap-0.5 overflow-hidden rounded bg-slate-100">{parts.map(([k, l, c]) => (r[k] ?? 0) > 0 && <div key={k} title={`${l}: ${shareText(r[k])}`} className={c} style={{ width: `${Math.min(100, r[k] ?? 0)}%` }}/>)}</div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">{parts.map(([k, l, c]) => <div key={k} className="flex items-center gap-1.5"><span aria-hidden className={`size-2.5 rounded-sm ${c}`}/><dt className="text-slate-700">{l}</dt><dd className="font-semibold tabular-nums text-slate-900">{shareText(r[k])}</dd></div>)}{r.top !== null && <div className="flex items-center gap-1.5"><dt className="text-slate-700">No topo da busca</dt><dd className="font-semibold tabular-nums text-slate-900">{shareText(r.top)}</dd></div>}</dl>
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-800"><Pill tone={tip.tone}>{tip.tone === "good" ? "Bom" : "Melhorar"}</Pill>{tip.text}</p></> : <p className="text-sm text-slate-700">O Google não informa este dado para este tipo de campanha ou com poucas exibições.</p>}</li>; })}</ul>;
}
const labels: Record<string, ["good" | "wait" | "bad" | "off", string]> = { BEST: ["good", "Melhor"], GOOD: ["good", "Bom"], LOW: ["bad", "Fraco: troque"], LEARNING: ["wait", "Aprendendo"], PENDING: ["off", "Em análise"] };
function Assets({ rows }: { rows: AssetRow[] }) {
  return <ul className={`${card} divide-y divide-slate-100`}>{rows.map(r => { const x = rates(r.metrics), l = r.label ? labels[r.label] : null, img = r.image || (r.youtube ? `https://i.ytimg.com/vi/${r.youtube}/mqdefault.jpg` : ""); return <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">{img && /* eslint-disable-next-line @next/next/no-img-element -- picture stored at Google */
    <img src={img} alt={assetFieldLabels[r.field]} className="h-14 w-20 rounded object-contain"/>}<div className="min-w-48 flex-1">{r.text && <p className="break-words text-sm font-semibold text-slate-900">{r.text}</p>}<p className="text-xs text-slate-600">{assetFieldLabels[r.field]} · {r.campaign}</p></div><p className="text-sm tabular-nums text-slate-800">{num(r.metrics.impressions)} exibições · {num(r.metrics.clicks)} cliques{x.ctr === null ? "" : ` (${num(x.ctr, 1)}%)`} · {num(r.metrics.conversions, 1)} conversões</p>{l && <Pill tone={l[0]}>{l[1]}</Pill>}</li>; })}</ul>;
}
function Pages({ rows }: { rows: PageRow[] }) {
  const max = Math.max(1, ...rows.map(r => r.metrics.clicks));
  return <ul className={`${card} space-y-3 p-4`}>{rows.map(r => <li key={r.url}><div className="flex flex-wrap items-baseline justify-between gap-x-3">{/^https?:/.test(r.url) ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all text-sm font-medium text-blue-700 hover:underline">{r.url.replace(/^https?:\/\/(www\.)?/, "")}</a> : <b className="text-sm">{r.url}</b>}<span className="text-xs tabular-nums text-slate-700">{numbers(r.metrics)}</span></div><div className="mt-1 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-blue-600" style={{ width: `${r.metrics.clicks / max * 100}%` }}/></div></li>)}</ul>;
}
function Placements({ api, rows }: { api: Api; rows: PlacementRow[] }) {
  const [ask, setAsk] = useState<PlacementRow | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState<string[]>([]);
  async function block(r: PlacementRow) { setBusy(true); setError(""); try { await api.post("places_block", { items: [`${r.block!.kind}:${r.block!.value}`] }); setDone(d => [...d, r.key]); setAsk(null); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível bloquear."); } finally { setBusy(false); } }
  return <><Done>{done.length ? "Bloqueado em todas as campanhas. Dá para liberar em Campanhas, Bloqueios." : ""}</Done><ul className={`${card} divide-y divide-slate-100`}>{rows.map(r => <li key={r.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"><div className="min-w-48 flex-1"><p className="break-words text-sm font-semibold text-slate-900">{r.name}</p><p className="text-xs text-slate-600">{r.type}</p></div><p className="text-sm tabular-nums text-slate-800">{num(r.metrics.impressions)} exibições · {numbers(r.metrics)}</p>{done.includes(r.key) ? <Pill tone="info">Bloqueado</Pill> : r.block && <button type="button" className={`${btn.red} ${small}`} onClick={() => { setError(""); setAsk(r); }}><Ban size={13}/>Bloquear</button>}</li>)}</ul>
    {ask && <Dialog title="Bloquear em todas as campanhas?" onClose={() => setAsk(null)} footer={<><button type="button" className={btn.line} onClick={() => setAsk(null)}>Cancelar</button><button type="button" className={btn.red} disabled={busy} onClick={() => block(ask)}>{busy ? <Loader2 size={15} className="animate-spin"/> : <Ban size={15}/>}Bloquear</button></>}><p>Seus anúncios deixam de aparecer em <b className="text-slate-900">{ask.name}</b>, em toda a conta.</p><Problem>{error}</Problem></Dialog>}</>;
}
