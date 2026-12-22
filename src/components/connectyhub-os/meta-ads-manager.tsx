"use client";
import { Fragment, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BoostSection, RoasFields, SpendLimitFields } from "./meta-ads-planning";
import { AlertTriangle, Archive, BarChart3, Building2, Columns3, FilePenLine, MessageSquare, Copy, Download, ExternalLink, FileBarChart, FlaskConical, History, Layers, Lightbulb, Maximize2, Zap, Loader2, Megaphone, Pencil, Plus, RefreshCw, Search, ShieldCheck, SplitSquareHorizontal, SquareStack, X } from "lucide-react";
import type { AdsManagerReport, AdsManagerRow } from "@/lib/meta/ads-manager";
import { attributionWindows, windowLabels, type AttributionWindow, breakdownLabels, delivery, deliveryColors, resultOf, statusLabels, sumManager, toCsv, type Breakdown, type ManagerLevel, type ManagerMetrics } from "@/lib/meta/ads-manager-model";
import { CampaignControlDialog, CampaignSwitch, type ControlRequest } from "./meta-campaign-controls";
import { PlacementPicker, initialPlacements, toPlacements, type PlacementState } from "./meta-placements";
import { AbTestDialog, RulesPanel } from "./meta-ads-rules";
import { RecommendationsPanel, RowChart } from "./meta-ads-insights";
import { BASE_URL_TAGS, extraUrlTags, parseExtraUrlTags } from "@/lib/meta/ad-options";
import type { DayPart } from "@/lib/meta/ad-structure";
import { DaypartEditor } from "./meta-daypart-editor";
import { MediaGallery, type GalleryMedia } from "./meta-ad-parts";
import { bidStrategies, objectiveChoices } from "@/lib/meta/ad-structure";
import type { AdDestination } from "@/lib/meta/ad-options";
import type { DatePreset } from "@/lib/meta/date-presets";
import type { ReportConfig } from "@/lib/meta/ads-reports-model";
import { BulkEditDialog, FullEditor, HistoryPanel, ReportsPanel } from "./meta-ads-tools";
import { AccountsOverview, AdComments, DraftContext, DraftReview, FormulaEditor, FrequencyFields, type DraftItem } from "./meta-ads-extras";
import { compileFormula, readFormulaColumns, type FormulaColumn } from "@/lib/meta/ads-formula";

/* ---------- Columns, as the Ads Manager presets ---------- */
type BaseColumnId = "results" | "costPerResult" | "spend" | "reach" | "impressions" | "frequency" | "cpm" | "clicks" | "linkClicks" | "ctr" | "cpc" | "conversations" | "leads" | "costPerLead" | "purchases" | "purchaseValue" | "roas" | "thruplays" | "budget" | "ends";
/** Base columns, formula columns ("f:…") made by the owner and attribution window columns ("w:…"). */
type ColumnId = BaseColumnId | `f:${string}` | `w:${string}`;
type Fmt = { money: (n: number | null | undefined) => string; num: (n: number | null | undefined, d?: number) => string };
type Column = { label: string; value: (r: AdsManagerRow | null, m: ManagerMetrics | null) => number | null; show: (v: number | null, f: Fmt, r: AdsManagerRow | null) => string; lowerIsBetter?: boolean };
const pct = (n: number | null | undefined) => n == null ? "—" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const columns: Record<BaseColumnId, Column> = {
  results: { label: "Resultados", value: (r, m) => resultOf(m, r?.goal ?? null)?.value ?? null, show: (v, f) => f.num(v) },
  costPerResult: { label: "Custo por resultado", value: (r, m) => { const x = resultOf(m, r?.goal ?? null); return m && x?.value ? m.spend / x.value : null; }, show: (v, f) => f.money(v), lowerIsBetter: true },
  spend: { label: "Valor usado", value: (_r, m) => m?.spend ?? null, show: (v, f) => f.money(v) },
  reach: { label: "Alcance", value: (_r, m) => m?.reach ?? null, show: (v, f) => f.num(v) },
  impressions: { label: "Impressões", value: (_r, m) => m?.impressions ?? null, show: (v, f) => f.num(v) },
  frequency: { label: "Frequência", value: (_r, m) => m?.frequency || null, show: (v, f) => f.num(v, 2) },
  cpm: { label: "CPM (custo por mil)", value: (_r, m) => m?.cpm ?? null, show: (v, f) => f.money(v), lowerIsBetter: true },
  clicks: { label: "Cliques (todos)", value: (_r, m) => m?.clicks ?? null, show: (v, f) => f.num(v) },
  linkClicks: { label: "Cliques no link", value: (_r, m) => m?.linkClicks ?? null, show: (v, f) => f.num(v) },
  ctr: { label: "CTR", value: (_r, m) => m?.ctr ?? null, show: v => pct(v) },
  cpc: { label: "CPC", value: (_r, m) => m?.cpc ?? null, show: (v, f) => f.money(v), lowerIsBetter: true },
  conversations: { label: "Conversas iniciadas", value: (_r, m) => m?.conversations ?? null, show: (v, f) => f.num(v) },
  leads: { label: "Leads", value: (_r, m) => m?.leads ?? null, show: (v, f) => f.num(v) },
  costPerLead: { label: "Custo por lead", value: (_r, m) => m && m.leads ? m.spend / m.leads : null, show: (v, f) => f.money(v), lowerIsBetter: true },
  purchases: { label: "Compras", value: (_r, m) => m?.purchases ?? null, show: (v, f) => f.num(v) },
  purchaseValue: { label: "Valor de compras", value: (_r, m) => m?.purchaseValue ?? null, show: (v, f) => f.money(v) },
  roas: { label: "ROAS (retorno)", value: (_r, m) => m?.roas ?? null, show: v => v == null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x` },
  thruplays: { label: "ThruPlays (vídeo)", value: (_r, m) => m?.thruplays ?? null, show: (v, f) => f.num(v) },
  budget: { label: "Orçamento", value: r => r?.dailyBudget ?? r?.lifetimeBudget ?? null, show: (v, f, r) => v == null ? "Usa o da campanha" : `${f.money(v)} ${r?.dailyBudget != null ? "/dia" : "total"}` },
  ends: { label: "Termina em", value: r => r?.end ? Date.parse(r.end) : null, show: v => v == null ? "Contínuo" : new Date(v).toLocaleDateString("pt-BR") },
};
/** Results counted in each attribution window ("Comparar janelas de atribuição"). */
const windowColumns = Object.fromEntries(attributionWindows.map(w => [`w:${w}`, { label: `Resultados · ${windowLabels[w]}`, value: (r: AdsManagerRow | null) => r?.windows ? resultOf(r.windows[w as AttributionWindow] ?? null, r.goal)?.value ?? null : null, show: (v: number | null, f: Fmt) => f.num(v) } as Column]));
function formulaColumn(c: FormulaColumn): Column {
  const run = compileFormula(c.expr);
  return { label: c.label, value: (r, m) => m ? run({ gasto: m.spend, impressoes: m.impressions, alcance: m.reach, cliques: m.clicks, cliques_link: m.linkClicks, resultados: resultOf(m, r?.goal ?? null)?.value ?? 0,
      leads: m.leads, compras: m.purchases, valor_compras: m.purchaseValue, conversas: m.conversations, thruplays: m.thruplays }) : null,
    show: (v, f) => c.format === "money" ? f.money(v) : c.format === "percent" ? pct(v == null ? null : v * 100) : f.num(v, 2) };
}
const presets: Record<string, { label: string; cols: ColumnId[] }> = {
  performance: { label: "Desempenho", cols: ["results", "costPerResult", "budget", "spend", "reach", "impressions", "frequency", "ends"] },
  delivery: { label: "Veiculação", cols: ["budget", "spend", "reach", "impressions", "frequency", "cpm", "ends"] },
  engagement: { label: "Engajamento", cols: ["clicks", "linkClicks", "ctr", "cpc", "conversations", "thruplays", "spend"] },
  sales: { label: "Vendas e leads", cols: ["purchases", "purchaseValue", "roas", "leads", "costPerLead", "conversations", "spend"] },
};
const levelLabel: Record<ManagerLevel, string> = { campaign: "Campanhas", adset: "Conjuntos de anúncios", ad: "Anúncios" };
type Filter = "all" | "active" | "off" | "issues" | "learning";
const filterLabels: Record<Filter, string> = { all: "Todos", active: "Ativos", off: "Desativados", issues: "Com problemas", learning: "Em aprendizado" };
/** Fixed widths of the frozen columns (checkbox, switch); the name and metric widths are dragged by the owner. */
const FROZEN = { check: 36, toggle: 52 };
const defaultWidths: Record<string, number> = { name: 300, delivery: 170, metric: 128 };
const btn = "inline-flex items-center gap-1 rounded-md border border-[#CED0D4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C2B33] hover:bg-[#F2F2F2] disabled:opacity-40";

export function MetaAdsManager({ companyId, period, compare = false, datePreset = "last_30d", onCreate, onDatePreset }: { companyId?: string; period: { since: string; until: string }; compare?: boolean; datePreset?: DatePreset; onCreate: () => void; onDatePreset?: (p: DatePreset) => void }) {
  const base = `/api/dashboard/meta-ads-manager${companyId ? `?companyId=${encodeURIComponent(companyId)}` : "?"}`;
  const campaignBase = "/api/dashboard/meta-campaign-control" + (companyId ? `?companyId=${encodeURIComponent(companyId)}` : "");
  const [level, setLevel] = useState<ManagerLevel>("campaign");
  const [picked, setPicked] = useState<Record<ManagerLevel, string[]>>({ campaign: [], adset: [], ad: [] });
  const [report, setReport] = useState<AdsManagerReport | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  const [preset, setPreset] = useState("performance"), [custom, setCustom] = useState<ColumnId[]>(presets.performance.cols), [picker, setPicker] = useState(false);
  const [breakdown, setBreakdown] = useState<Breakdown>("none"), [archived, setArchived] = useState(false);
  const [filter, setFilter] = useState<Filter>("all"), [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ col: ColumnId | "name"; desc: boolean }>({ col: "spend", desc: true });
  const [editing, setEditing] = useState<AdsManagerRow | null>(null), [control, setControl] = useState<ControlRequest | null>(null), [confirm, setConfirm] = useState<{ row: AdsManagerRow; kind: "activate" | "archive" } | null>(null);
  const [notice, setNotice] = useState(""), [busy, setBusy] = useState(""), [rulesOpen, setRulesOpen] = useState(false), [abTest, setAbTest] = useState(false);
  const [tips, setTips] = useState(false), [chart, setChart] = useState<AdsManagerRow | null>(null);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [formulas, setFormulas] = useState<FormulaColumn[]>([]), [drafts, setDrafts] = useState<DraftItem[] | null>(null), [reviewOpen, setReviewOpen] = useState(false);
  const [commentsFor, setCommentsFor] = useState<AdsManagerRow | null>(null), [accountsOpen, setAccountsOpen] = useState(false);
  const allColumns = useMemo<Record<string, Column>>(() => ({ ...columns, ...windowColumns, ...Object.fromEntries(formulas.map(c => [c.id, formulaColumn(c)])) }), [formulas]);
  const [historyOpen, setHistoryOpen] = useState(false), [bulk, setBulk] = useState(false), [full, setFull] = useState<AdsManagerRow | null>(null), [reportsOpen, setReportsOpen] = useState(false);

  useEffect(() => {
    let saved: FormulaColumn[] = [];
    try { saved = readFormulaColumns(JSON.parse(localStorage.getItem("ch-meta-formulas") || "null")); setFormulas(saved); } catch { /* no formulas */ }
    const known = new Set([...Object.keys(columns), ...Object.keys(windowColumns), ...saved.map(c => c.id)]);
    try { const cols = JSON.parse(localStorage.getItem("ch-meta-columns") || "null"); if (Array.isArray(cols) && cols.length && cols.every(c => known.has(c))) setCustom(cols); } catch { /* default columns */ }
    try { const w = JSON.parse(localStorage.getItem("ch-meta-widths") || "null"); if (w && typeof w === "object") setWidths(Object.fromEntries(Object.entries(w).filter(([, v]) => typeof v === "number" && v >= 60 && v <= 800)) as Record<string, number>); } catch { /* default widths */ }
  }, []);
  const cols = (preset === "custom" ? custom : presets[preset].cols).filter(c => c in allColumns);
  const attribution = cols.some(c => c.startsWith("w:"));
  const query = useMemo(() => {
    const p = new URLSearchParams({ level, since: period.since, until: period.until, breakdown, ...(compare ? { compare: "1" } : {}), ...(archived ? { archived: "1" } : {}), ...(attribution ? { attribution: "1" } : {}) });
    if (level !== "campaign") picked.campaign.forEach(id => p.append("campaign", id));
    if (level === "ad") picked.adset.forEach(id => p.append("adset", id));
    return p.toString();
  }, [level, period.since, period.until, breakdown, compare, archived, attribution, picked.campaign, picked.adset]);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true); setError("");
    fetch(`${base}&${query}`, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Gerenciador indisponível."); setReport(d); })
      .catch(e => { if (!abort.signal.aborted) { setError(e instanceof Error ? e.message : "Falha de conexão."); setReport(null); } })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [base, query, revision]);

  const f: Fmt = {
    money: n => n == null ? "—" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: report?.account.currency || "BRL" }).format(n),
    num: (n, d = 0) => n == null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: d }),
  };
  const matches = (r: AdsManagerRow, x: Filter) => x === "all" || (x === "active" ? r.effectiveStatus === "ACTIVE" : x === "issues" ? ["DISAPPROVED", "WITH_ISSUES"].includes(r.effectiveStatus) || r.review.length > 0
    : x === "learning" ? r.effectiveStatus === "ACTIVE" && (r.learning?.status === "LEARNING" || r.learning?.status === "FAIL") : r.effectiveStatus !== "ACTIVE");
  const rows = (report?.rows ?? [])
    .filter(r => matches(r, filter))
    .filter(r => !search.trim() || r.name.toLowerCase().includes(search.trim().toLowerCase()) || r.id.includes(search.trim()))
    .sort((a, b) => {
      const va = sort.col === "name" ? a.name : allColumns[sort.col]?.value(a, a.metrics) ?? -Infinity, vb = sort.col === "name" ? b.name : allColumns[sort.col]?.value(b, b.metrics) ?? -Infinity;
      return (va === vb ? 0 : va > vb ? 1 : -1) * (sort.desc ? -1 : 1);
    });
  const total = sumManager(rows.map(r => r.metrics).filter((m): m is ManagerMetrics => Boolean(m)));
  const selected = picked[level];
  const toggle = (id: string) => setPicked(p => ({ ...p, [level]: p[level].includes(id) ? p[level].filter(x => x !== id) : [...p[level], id] }));
  const drill = (r: AdsManagerRow) => {
    if (level === "campaign") { setPicked(p => ({ ...p, campaign: [r.id], adset: [] })); setLevel("adset"); }
    else if (level === "adset") { setPicked(p => ({ ...p, adset: [r.id] })); setLevel("ad"); }
    else setEditing(r);
  };
  const reload = (message?: string) => { if (message) setNotice(message); setRevision(n => n + 1); };
  async function act(body: Record<string, unknown>, done: string) {
    setBusy(String(body.id ?? "")); setNotice("");
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível concluir.");
      reload(done);
      return d;
    } catch (e) { setNotice(e instanceof Error ? e.message : "Não foi possível concluir."); return null; } finally { setBusy(""); }
  }
  function onSwitch(r: AdsManagerRow) {
    if (level === "campaign") { setControl({ kind: r.status === "ACTIVE" ? "pause" : "activate", campaignId: r.id, name: r.name }); return; }
    if (r.status === "ACTIVE") void act({ action: "pause", level, id: r.id }, `"${r.name}" pausado.`);
    else setConfirm({ row: r, kind: "activate" });
  }
  async function duplicate() {
    for (const id of selected) await act({ action: "duplicate", level, id }, `Cópia criada pausada. Ela aparece na lista.`);
  }
  function exportCsv() {
    const head = ["Nome", "ID", "Veiculação", ...(level !== "campaign" ? ["Campanha"] : []), ...(level === "ad" ? ["Conjunto"] : []), ...(breakdown !== "none" ? [breakdownLabels[breakdown]] : []), ...cols.map(c => allColumns[c].label)];
    const line = (r: AdsManagerRow, m: ManagerMetrics | null, key?: string) => [r.name, r.id, delivery(r.effectiveStatus, r.learning).label, ...(level !== "campaign" ? [r.campaignName ?? ""] : []), ...(level === "ad" ? [r.adsetName ?? ""] : []),
      ...(breakdown !== "none" ? [key ?? "Total"] : []), ...cols.map(c => { const v = allColumns[c].value(r, m); return v == null ? "" : Math.round(v * 100) / 100; })];
    const data = rows.flatMap(r => [line(r, r.metrics), ...r.breakdown.map(b => line(r, b.metrics, b.key))]);
    const url = URL.createObjectURL(new Blob([toCsv(head, data)], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `meta-${level}-${period.since}-a-${period.until}.csv` });
    a.click(); URL.revokeObjectURL(url);
  }
  const delta = (now: number | null, before: number | null | undefined, lower?: boolean) => {
    if (now == null || before == null || !before) return null;
    const change = (now - before) / Math.abs(before) * 100, good = lower ? change < 0 : change > 0;
    return <span className={`block text-[10px] ${Math.abs(change) < 0.5 ? "text-slate-400" : good ? "text-emerald-600" : "text-rose-600"}`}>{change > 0 ? "▲" : "▼"} {Math.abs(change).toFixed(0)}%</span>;
  };

  /* ---------- Column widths: drag the right edge of a header, as in Meta ---------- */
  const width = (key: string) => widths[key] ?? (key === "name" || key === "delivery" ? defaultWidths[key] : defaultWidths.metric);
  const drag = useRef<{ key: string; x: number; w: number } | null>(null);
  function startResize(e: React.PointerEvent, key: string) {
    e.preventDefault(); e.stopPropagation();
    drag.current = { key, x: e.clientX, w: width(key) };
    const move = (ev: PointerEvent) => { const d = drag.current; if (d) setWidths(w => ({ ...w, [d.key]: Math.max(60, Math.min(800, d.w + ev.clientX - d.x)) })); };
    const up = () => { drag.current = null; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      setWidths(w => { try { localStorage.setItem("ch-meta-widths", JSON.stringify(w)); } catch { /* not saved */ } return w; }); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  const resizer = (key: string) => <span role="separator" aria-orientation="vertical" aria-label="Ajustar largura" onPointerDown={e => startResize(e, key)} onDoubleClick={() => setWidths(w => { const n = { ...w }; delete n[key]; return n; })}
    className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-blue-400/60"/>;
  const th = (id: ColumnId | "name", label: string, right = true) => <th scope="col" className={`relative whitespace-nowrap px-3 py-2 font-semibold ${right ? "text-right" : ""}`}>
    <button type="button" className="inline-flex max-w-full items-center gap-1 truncate hover:text-[#1C2B33]" title={label} onClick={() => setSort(s => ({ col: id, desc: s.col === id ? !s.desc : true }))}><span className="truncate">{label}</span>{sort.col === id ? <span aria-hidden>{sort.desc ? "↓" : "↑"}</span> : null}</button>
    {resizer(id)}</th>;
  const tableWidth = FROZEN.check + FROZEN.toggle + width("name") + width("delivery") + cols.reduce((n, c) => n + width(c), 0);
  // Frozen columns: solid background so the scrolled metrics pass under them; the name column draws the divider.
  const stick = (left: number, zIndex = 1) => ({ position: "sticky" as const, left, zIndex });
  const rowBg = (r: AdsManagerRow) => selected.includes(r.id) ? "bg-[#EBF5FF]" : "bg-white group-hover:bg-[#F5F9FF]";
  const names = Object.fromEntries((report?.rows ?? []).map(r => [r.id, r.name]));

  const draftApi = useMemo(() => drafts === null ? null : { add: (item: DraftItem) => setDrafts(d => [...(d ?? []).filter(x => x.key !== item.key), item]) }, [drafts]);
  return <DraftContext.Provider value={draftApi}><section aria-label="Gerenciador de anúncios" className="overflow-hidden rounded-xl border border-[#DADDE1] bg-white shadow-sm">
    {/* Search and filters, the first line of Meta's Ads Manager */}
    <div className="flex flex-wrap items-center gap-2 border-b border-[#E4E6EB] px-3 py-2">
      <label className="flex min-w-56 flex-1 items-center gap-2 rounded-md border border-[#CED0D4] bg-white px-2.5 py-1.5 text-xs focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100"><Search size={14} className="text-[#65676B]"/><span className="sr-only">Pesquisar</span>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar por nome ou ID" className="w-full bg-transparent outline-none"/>{search && <button type="button" aria-label="Limpar pesquisa" onClick={() => setSearch("")}><X size={13} className="text-slate-400"/></button>}</label>
      <div role="group" aria-label="Filtrar" className="flex flex-wrap gap-1">
        {(Object.keys(filterLabels) as Filter[]).map(id => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`rounded-full px-2.5 py-1 text-xs ${filter === id ? "bg-[#EBF5FF] font-semibold text-[#0A78BE] ring-1 ring-[#0A78BE]/30" : "text-[#1C2B33] hover:bg-[#F2F2F2]"}`}>{filterLabels[id]}</button>)}
      </div>
      <label className="flex items-center gap-1.5 text-xs text-[#1C2B33]"><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)}/>Ver arquivados</label>
    </div>
    {/* Level tabs, with the selection that narrows the next level */}
    <div role="tablist" aria-label="Nível" className="grid grid-cols-3 border-b border-[#E4E6EB] bg-[#F5F6F7]">
      {(["campaign", "adset", "ad"] as const).map(id => { const Icon = id === "campaign" ? Megaphone : id === "adset" ? Layers : SplitSquareHorizontal;
        const count = picked[id].length, active = level === id;
        const hint = id === "adset" && !picked.adset.length && picked.campaign.length ? `de ${picked.campaign.length} campanha(s)` : id === "ad" && !picked.ad.length && (picked.adset.length || picked.campaign.length) ? "da seleção" : "";
        return <div key={id} className={`flex min-w-0 items-center gap-1 border-r border-[#E4E6EB] px-3 last:border-r-0 ${active ? "-mb-px border-b-2 border-b-[#0A78BE] bg-white" : ""}`}>
          <button type="button" role="tab" aria-selected={active} onClick={() => setLevel(id)} className={`flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left text-sm ${active ? "font-semibold text-[#0A78BE]" : "text-[#1C2B33] hover:text-[#0A78BE]"}`}>
            <Icon size={16} className="shrink-0"/><span className="truncate">{levelLabel[id]}</span>{hint && <span className="hidden truncate text-[11px] font-normal text-[#65676B] md:inline">{hint}</span>}</button>
          {count > 0 && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0A78BE] px-2 py-0.5 text-[11px] font-semibold text-white">{count} selecionado(s)
            <button type="button" aria-label="Limpar seleção" onClick={() => setPicked(p => ({ ...p, [id]: [], ...(id === "campaign" ? { adset: [], ad: [] } : id === "adset" ? { ad: [] } : {}) }))}><X size={11}/></button></span>}
        </div>; })}
    </div>
    {/* Actions on the left, view tools on the right */}
    <div className="flex flex-wrap items-center gap-1.5 px-3 py-2">
      <button type="button" onClick={onCreate} className="inline-flex items-center gap-1 rounded-md bg-[#42B72A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#36A420]"><Plus size={14}/>Criar</button>
      <button type="button" disabled={!selected.length || Boolean(busy) || !report?.canEdit} onClick={duplicate} className={btn}><Copy size={13} className="text-sky-600"/>Duplicar</button>
      <button type="button" disabled={selected.length !== 1 || !report?.canEdit} onClick={() => setEditing(rows.find(r => r.id === selected[0]) ?? null)} className={btn}><Pencil size={13} className="text-blue-600"/>Editar</button>
      <button type="button" disabled={selected.length < 2 || !report?.canEdit} onClick={() => setBulk(true)} title="Marque dois ou mais itens" className={btn}><SquareStack size={13} className="text-blue-600"/>Editar em massa</button>
      <button type="button" disabled={selected.length !== 1} onClick={() => setFull(rows.find(r => r.id === selected[0]) ?? null)} title="Campanha, conjuntos e anúncios lado a lado, com prévia" className={btn}><Maximize2 size={13} className="text-blue-600"/>Editor completo</button>
      <button type="button" disabled={selected.length !== 1} onClick={() => setChart(rows.find(r => r.id === selected[0]) ?? null)} className={btn}><BarChart3 size={13} className="text-indigo-600"/>Gráficos</button>
      <button type="button" disabled={selected.length !== 1 || !report?.canEdit} onClick={() => { const r = rows.find(x => x.id === selected[0]); if (r) setConfirm({ row: r, kind: "archive" }); }} className={btn}><Archive size={13} className="text-amber-600"/>Arquivar</button>
      <button type="button" disabled={level === "ad" || selected.length < 2 || selected.length > 5 || !report?.canEdit} onClick={() => setAbTest(true)} title="Marque de 2 a 5 campanhas ou conjuntos" className={btn}><FlaskConical size={13} className="text-violet-600"/>Teste A/B</button>
      <button type="button" onClick={() => setRulesOpen(true)} className={btn}><Zap size={13} className="text-amber-500"/>Regras</button>
      <button type="button" onClick={() => setTips(true)} className={btn}><Lightbulb size={13} className="text-amber-500"/>Recomendações</button>
      <button type="button" onClick={() => setHistoryOpen(true)} className={btn}><History size={13} className="text-slate-600"/>Histórico</button>
      <button type="button" disabled={level !== "ad" || selected.length !== 1} onClick={() => setCommentsFor(rows.find(r => r.id === selected[0]) ?? null)} title="Marque um anúncio" className={btn}><MessageSquare size={13} className="text-sky-600"/>Comentários</button>
      <button type="button" onClick={() => setAccountsOpen(true)} className={btn}><Building2 size={13} className="text-slate-600"/>Todas as contas</button>
      <button type="button" aria-pressed={drafts !== null} disabled={!report?.canEdit} onClick={() => { if (drafts === null) setDrafts([]); else if (drafts.length) setReviewOpen(true); else setDrafts(null); }}
        title="Guarda as edições e publica todas juntas, depois de revisar" className={`${btn} ${drafts !== null ? "border-amber-400 bg-amber-50" : ""}`}><FilePenLine size={13} className="text-amber-600"/>{drafts === null ? "Modo rascunho" : drafts.length ? `Revisar e publicar (${drafts.length})` : "Sair do rascunho"}</button>
      <span className="flex-1"/>
      <label className="flex items-center gap-1 text-xs text-[#1C2B33]"><Columns3 size={14} className="text-violet-600"/><span className="sr-only sm:not-sr-only">Colunas:</span>
        <select className="rounded-md border border-[#CED0D4] bg-white px-1.5 py-1 font-semibold" value={preset} onChange={e => { setPreset(e.target.value); if (e.target.value === "custom") setPicker(true); }}>
          {Object.entries(presets).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}<option value="custom">Personalizar…</option></select></label>
      <label className="flex items-center gap-1 text-xs text-[#1C2B33]"><span className="sr-only sm:not-sr-only">Detalhamento:</span>
        <select className="rounded-md border border-[#CED0D4] bg-white px-1.5 py-1 font-semibold" value={breakdown} onChange={e => setBreakdown(e.target.value as Breakdown)}>
          {(Object.keys(breakdownLabels) as Breakdown[]).map(b => <option key={b} value={b}>{breakdownLabels[b]}</option>)}</select></label>
      <button type="button" onClick={() => setReportsOpen(true)} className={btn}><FileBarChart size={13} className="text-emerald-600"/>Relatórios</button>
      <button type="button" disabled={!rows.length} onClick={exportCsv} className={btn}><Download size={13} className="text-emerald-600"/>Exportar</button>
      <button type="button" aria-label="Atualizar" title="Atualizar" onClick={() => reload()} className={btn}><RefreshCw size={13} className={loading ? "animate-spin text-blue-600" : "text-blue-600"}/></button>
    </div>
    {picker && <ColumnPicker value={custom} all={allColumns} formulas={formulas} onFormulas={v => { setFormulas(v); try { localStorage.setItem("ch-meta-formulas", JSON.stringify(v)); } catch { /* not saved */ } }} onClose={() => setPicker(false)} onSave={v => { setCustom(v); setPreset("custom"); setPicker(false); try { localStorage.setItem("ch-meta-columns", JSON.stringify(v)); } catch { /* not saved */ } }}/>}
    {drafts !== null && <p className="mx-3 my-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Modo rascunho: as edições de conjuntos e anúncios ficam guardadas aqui e só vão para a Meta em Revisar e publicar. Orçamento e ligar ou pausar a campanha continuam imediatos.</p>}
    {notice && <p role="status" className="mx-3 my-2 flex items-center justify-between gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">{notice}<button type="button" className="underline" onClick={() => setNotice("")}>OK</button></p>}
    {report && !report.canEdit && <p className="mx-3 my-2 text-[11px] text-slate-500">Para editar, reconecte a Meta com permissão de gerenciar anúncios.</p>}
    {error ? <p role="alert" className="m-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
    : !report && loading ? <p className="flex items-center gap-2 px-3 py-6 text-sm text-slate-500"><Loader2 size={16} className="animate-spin"/>Consultando a Meta…</p>
    : !rows.length ? <p className="px-3 py-6 text-sm text-slate-500">{report?.rows.length ? "Nada com esse filtro." : `Nenhum item em ${levelLabel[level].toLowerCase()} ${picked.campaign.length ? "da seleção" : "nesta conta"}.`}</p>
    : <div className={`max-h-[600px] overflow-auto border-t border-[#E4E6EB] ${loading ? "opacity-60" : ""}`}><table className="table-fixed border-separate border-spacing-0 text-left text-xs text-[#1C2B33]" style={{ width: tableWidth }}>
      <colgroup><col style={{ width: FROZEN.check }}/><col style={{ width: FROZEN.toggle }}/><col style={{ width: width("name") }}/><col style={{ width: width("delivery") }}/>{cols.map(c => <col key={c} style={{ width: width(c) }}/>)}</colgroup>
      <thead className="sticky top-0 z-[2] bg-[#F5F6F7] text-[#65676B] [&_th]:border-b [&_th]:border-[#DADDE1] [&_th]:bg-[#F5F6F7]"><tr>
        <th scope="col" className="px-3 py-2" style={stick(0, 3)}><input type="checkbox" aria-label="Selecionar todos" checked={rows.length > 0 && rows.every(r => selected.includes(r.id))} onChange={e => setPicked(p => ({ ...p, [level]: e.target.checked ? rows.map(r => r.id) : [] }))}/></th>
        <th scope="col" className="px-2 py-2" style={stick(FROZEN.check, 3)}><span className="sr-only">Ligar ou desligar</span></th>
        <th scope="col" className="relative whitespace-nowrap px-3 py-2 font-semibold shadow-[1px_0_0_#DADDE1]" style={stick(FROZEN.check + FROZEN.toggle, 3)}>
          <button type="button" className="inline-flex items-center gap-1 hover:text-[#1C2B33]" onClick={() => setSort(s => ({ col: "name", desc: s.col === "name" ? !s.desc : false }))}>{level === "campaign" ? "Campanha" : level === "adset" ? "Conjunto de anúncios" : "Anúncio"}{sort.col === "name" ? <span aria-hidden>{sort.desc ? "↓" : "↑"}</span> : null}</button>{resizer("name")}</th>
        <th scope="col" className="relative px-3 py-2 font-semibold">Veiculação{resizer("delivery")}</th>
        {cols.map(c => <Fragment key={c}>{th(c, allColumns[c].label)}</Fragment>)}
      </tr></thead>
      <tbody>{rows.map(r => { const d = delivery(r.effectiveStatus, r.learning), bg = rowBg(r); return <Fragment key={r.id}>
        <tr className="group [&>td]:border-b [&>td]:border-[#E4E6EB]">
          <td className={`px-3 py-2 ${bg}`} style={stick(0)}><input type="checkbox" aria-label={`Selecionar ${r.name}`} checked={selected.includes(r.id)} onChange={() => toggle(r.id)}/></td>
          <td className={`px-2 py-2 ${bg}`} style={stick(FROZEN.check)}>{busy === r.id ? <Loader2 size={14} className="animate-spin text-blue-600"/> : <CampaignSwitch on={r.status === "ACTIVE"} disabled={!report?.canEdit || ["ARCHIVED", "DELETED"].includes(r.status)} label={r.status === "ACTIVE" ? `Pausar ${r.name}` : `Ativar ${r.name}`} onClick={() => onSwitch(r)}/>}</td>
          <td className={`px-3 py-2 shadow-[1px_0_0_#DADDE1] ${bg}`} style={stick(FROZEN.check + FROZEN.toggle)}><div className="flex items-center gap-2">
            {r.creative?.thumbnail && <AdThumb src={r.creative.thumbnail} alt="" className="size-9 shrink-0 rounded border border-slate-200 object-cover"/>}
            <div className="min-w-0 flex-1"><button type="button" onClick={() => drill(r)} className="block max-w-full truncate text-left font-semibold text-[#0A78BE] hover:underline" title={r.name}>{r.name}</button>
              <p className="truncate text-[10px] text-[#65676B]">{r.advantage && <span className="mr-1 rounded bg-violet-100 px-1 font-semibold text-violet-700">Advantage+</span>}{level === "adset" ? r.campaignName : level === "ad" ? `${r.campaignName ?? ""} › ${r.adsetName ?? ""}` : r.id}</p>
              <span className="flex gap-2 text-[10px] text-[#65676B] opacity-70 group-hover:opacity-100">
                <button type="button" onClick={() => setChart(r)} className="inline-flex items-center gap-0.5 hover:text-[#0A78BE]"><BarChart3 size={10}/>Gráficos</button>
                {report?.canEdit && <button type="button" onClick={() => setEditing(r)} className="inline-flex items-center gap-0.5 hover:text-[#0A78BE]"><Pencil size={10}/>Editar</button>}
                <button type="button" onClick={() => setFull(r)} className="inline-flex items-center gap-0.5 hover:text-[#0A78BE]"><Maximize2 size={10}/>Abrir editor</button>
                {r.previewLink && <a href={r.previewLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-[#0A78BE]">Ver anúncio<ExternalLink size={10}/></a>}
              </span></div></div></td>
          <td className={`px-3 py-2 ${bg}`}><span className="inline-flex items-center gap-1.5" title={d.hint}><span className={`size-2 shrink-0 rounded-full ${deliveryColors[d.tone]}`}/>{d.label}</span>
            {d.hint && <p className="mt-0.5 text-[10px] text-[#65676B]">{d.tone === "learning" ? "A Meta está aprendendo" : "Veja como resolver ao passar o mouse"}</p>}
            {r.review.length > 0 && <p className="mt-0.5 flex items-start gap-1 whitespace-normal text-[10px] text-rose-700" title={r.review.join("\n")}><AlertTriangle size={11} className="mt-px shrink-0"/><span className="line-clamp-2">{r.review[0]}</span></p>}</td>
          {cols.map(c => { const v = allColumns[c].value(r, r.metrics); return <td key={c} className={`truncate px-3 py-2 text-right tabular-nums ${bg}`}>{allColumns[c].show(v, f, r)}
            {c === "results" && resultOf(r.metrics, r.goal) && <span className="block text-[10px] text-[#65676B]">{resultOf(r.metrics, r.goal)?.label}</span>}
            {compare && delta(v, allColumns[c].value(r, r.previous ?? null), allColumns[c].lowerIsBetter)}</td>; })}
        </tr>
        {r.breakdown.map(b => <tr key={r.id + b.key} className="text-[#65676B] [&>td]:border-b [&>td]:border-[#F0F2F5] [&>td]:bg-[#FAFBFC]">
          <td style={stick(0)}/><td style={stick(FROZEN.check)}/><td className="px-3 py-1.5 pl-8 text-[11px] shadow-[1px_0_0_#DADDE1]" style={stick(FROZEN.check + FROZEN.toggle)}>{b.key}</td><td/>
          {cols.map(c => <td key={c} className="truncate px-3 py-1.5 text-right text-[11px] tabular-nums">{["budget", "ends"].includes(c) || c.startsWith("w:") ? "" : allColumns[c].show(allColumns[c].value(r, b.metrics), f, r)}</td>)}
        </tr>)}
      </Fragment>; })}</tbody>
      <tfoot className="sticky bottom-0 z-[2] font-semibold [&_td]:border-t [&_td]:border-[#DADDE1] [&_td]:bg-white"><tr>
        <td style={stick(0, 3)}/><td style={stick(FROZEN.check, 3)}/>
        <td className="px-3 py-2 shadow-[1px_0_0_#DADDE1]" style={stick(FROZEN.check + FROZEN.toggle, 3)}>Resultados de {rows.length} {rows.length === 1 ? "item" : "itens"}<span className="block text-[10px] font-normal text-[#65676B]">Alcance total é estimado: pessoas podem aparecer em mais de um item.</span></td><td/>
        {cols.map(c => <td key={c} className="truncate px-3 py-2 text-right tabular-nums">{["budget", "ends", "results", "costPerResult"].includes(c) || c.startsWith("w:") ? "" : allColumns[c].show(allColumns[c].value(null, total), f, null)}</td>)}
      </tr></tfoot>
    </table></div>}
    {editing && report && <EditPanel row={editing} level={level} currency={report.account.currency} base={base} companyId={companyId} onClose={() => setEditing(null)} onDone={m => { setEditing(null); reload(m); }}
      onCampaign={kind => setControl({ kind, campaignId: editing.id, name: editing.name })}/>}
    {rulesOpen && <RulesPanel base={base} canEdit={Boolean(report?.canEdit)} onClose={() => setRulesOpen(false)}/>}
    {tips && <RecommendationsPanel base={base} canEdit={Boolean(report?.canEdit)} names={names} onClose={() => setTips(false)} onApplied={m => reload(m)}/>}
    {chart && <RowChart base={base} level={level} row={chart} goal={chart.goal} period={period} currency={report?.account.currency || "BRL"} onClose={() => setChart(null)}/>}
    {abTest && level !== "ad" && <AbTestDialog base={base} level={level} items={selected.map(id => ({ id, name: rows.find(r => r.id === id)?.name ?? (report?.rows.find(r => r.id === id)?.name ?? id) }))} onClose={() => setAbTest(false)} onDone={m => { setAbTest(false); reload(m); }}/>}
    {historyOpen && <HistoryPanel base={base} names={names} onClose={() => setHistoryOpen(false)}/>}
    {bulk && report && <BulkEditDialog base={base} campaignBase={campaignBase} level={level} rows={rows.filter(r => selected.includes(r.id))} currency={report.account.currency} onClose={() => setBulk(false)} onDone={m => { setBulk(false); reload(m); }}/>}
    {full && report && <FullEditor base={base} period={period} start={full} startLevel={level} onClose={m => { setFull(null); if (m) reload(m); }}
      renderFields={(row, lv, done) => report.canEdit ? <EditFields row={row} level={lv} currency={report.account.currency} base={base} companyId={companyId} onDone={done} onCampaign={kind => setControl({ kind, campaignId: row.id, name: row.name })}/>
        : <p className="text-xs text-slate-500">Para editar, reconecte a Meta com permissão de gerenciar anúncios.</p>}/>}
    {reviewOpen && drafts && <DraftReview base={base} items={drafts} onRemove={k => setDrafts(d => d ? d.filter(x => x.key !== k) : d)} onClose={() => setReviewOpen(false)}
      onDone={(sent, m) => { const left = drafts.filter(x => !sent.includes(x.key)); setDrafts(left.length ? left : null); if (!left.length) setReviewOpen(false); reload(m); }}/>}
    {commentsFor && <AdComments base={base} companyId={companyId} adId={commentsFor.id} adName={commentsFor.name} onClose={() => setCommentsFor(null)}/>}
    {accountsOpen && <AccountsOverview companyId={companyId} period={period} onClose={() => setAccountsOpen(false)}/>}
    {reportsOpen && <ReportsPanel base={base} canEdit={Boolean(report?.canEdit)} current={{ level, preset, columns: preset === "custom" ? custom : [], breakdown, datePreset, filter } as ReportConfig}
      onApply={c => { setLevel(c.level); if (c.preset === "custom" && c.columns.length) { setCustom(c.columns.filter((x): x is ColumnId => x in allColumns)); setPreset("custom"); } else if (c.preset in presets) setPreset(c.preset);
        setBreakdown((c.breakdown in breakdownLabels ? c.breakdown : "none") as Breakdown); setFilter((c.filter in filterLabels ? c.filter : "all") as Filter); onDatePreset?.(c.datePreset); }} onClose={() => setReportsOpen(false)}/>}
    {confirm && <ConfirmDialog request={confirm} level={level} currency={report?.account.currency || "BRL"} base={base} onClose={() => setConfirm(null)} onDone={m => { setConfirm(null); reload(m); }}/>}
    {control && <CampaignControlDialog request={control} companyId={companyId} onClose={() => setControl(null)} onDone={m => { setControl(null); reload(m); if (full) setFull({ ...full }); }}/>}
  </section></DraftContext.Provider>;
}

function AdThumb({ src, className }: { src: string; alt?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- ad image served by Meta's CDN
  return <img src={src} alt="" className={className}/>;
}
function ColumnPicker({ value, all, formulas, onFormulas, onClose, onSave }: { value: ColumnId[]; all: Record<string, Column>; formulas: FormulaColumn[]; onFormulas: (f: FormulaColumn[]) => void; onClose: () => void; onSave: (v: ColumnId[]) => void }) {
  const [list, setList] = useState(value);
  const group = (title: string, ids: ColumnId[], removable = false) => ids.length ? <div className="mt-2"><p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</p>
    <div className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-5">{ids.map(c => <label key={c} className="flex items-center gap-2 text-slate-700">
      <input type="checkbox" checked={list.includes(c)} onChange={() => setList(l => l.includes(c) ? l.filter(x => x !== c) : [...l, c])}/><span className="min-w-0 flex-1 truncate" title={all[c]?.label}>{all[c]?.label}</span>
      {removable && <button type="button" aria-label="Excluir coluna" title="Tirar esta métrica da lista" onClick={() => { onFormulas(formulas.filter(f => f.id !== c)); setList(l => l.filter(x => x !== c)); }} className="text-slate-400 hover:text-rose-600"><X size={12}/></button>}</label>)}</div></div> : null;
  return <div className="border-t border-slate-100 bg-white px-3 py-3 text-xs">
    <p className="mb-2 font-semibold text-slate-800">Escolha as colunas <span className="font-normal text-slate-500">(na ordem em que você marcar)</span></p>
    {group("Métricas", Object.keys(columns) as ColumnId[])}
    {group("Comparar janelas de atribuição", Object.keys(windowColumns) as ColumnId[])}
    {group("Suas métricas com fórmula", formulas.map(f => f.id as ColumnId), true)}
    <FormulaEditor onAdd={c => { onFormulas([...formulas, c].slice(-20)); setList(l => [...l, c.id as ColumnId]); }}/>
    <div className="mt-2 flex gap-2"><button type="button" disabled={!list.length} onClick={() => onSave(list)} className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40">Aplicar</button>
      <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-slate-600 hover:bg-slate-100">Cancelar</button></div>
  </div>;
}

/** Turning on an ad set or ad, or archiving: the exact spend read from Meta now, approved by the owner. */
function ConfirmDialog({ request, level, currency, base, onClose, onDone }: { request: { row: AdsManagerRow; kind: "activate" | "archive" }; level: ManagerLevel; currency: string; base: string; onClose: () => void; onDone: (m: string) => void }) {
  const [spend, setSpend] = useState<{ dailyMinor: number; lifetimeMinor: number; campaignActive: boolean } | null>(null), [agree, setAgree] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const money = (minor: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(minor / 100);
  useEffect(() => {
    if (request.kind !== "activate") return;
    fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", level, id: request.row.id }) })
      .then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setSpend(d.spend); }).catch(e => setError(e instanceof Error ? e.message : "Consulta indisponível."));
  }, [base, level, request]);
  async function run() {
    setBusy(true); setError("");
    try {
      const body = request.kind === "archive" ? { action: "archive", level, id: request.row.id, confirm: true }
        : { action: "activate", level, id: request.row.id, approvedDailyMinor: spend?.dailyMinor ?? 0, approvedLifetimeMinor: spend?.lifetimeMinor ?? 0, confirm: true };
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível concluir.");
      onDone(request.kind === "archive" ? `"${request.row.name}" arquivado. Ele continua guardado na Meta, em Ver arquivados.` : `"${request.row.name}" ativado. A Meta revisa antes de entregar.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir."); } finally { setBusy(false); }
  }
  const ready = agree && (request.kind === "archive" || (spend && (spend.dailyMinor > 0 || spend.lifetimeMinor > 0)));
  return <div role="dialog" aria-modal="true" aria-label={request.kind === "archive" ? "Arquivar" : "Ativar"} className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-4 shadow-xl">
      <div className="flex items-start justify-between gap-2"><div><h2 className="text-base font-semibold text-slate-900">{request.kind === "archive" ? "Arquivar" : "Ativar"}</h2><p className="truncate text-xs text-slate-500">{request.row.name}</p></div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={16}/></button></div>
      {request.kind === "archive" ? <p className="text-sm text-slate-700">Para de veicular e sai da lista principal. Nada é apagado: o histórico e os resultados continuam na Meta, em &quot;Ver arquivados&quot;. A Meta não deixa reativar um item arquivado; para usar de novo, duplique.</p>
        : !spend && !error ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin"/>Consultando o orçamento na Meta…</p>
        : spend && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          {spend.dailyMinor > 0 && <p>Orçamento por dia que passa a ser usado: <b>{money(spend.dailyMinor)}</b></p>}
          {spend.lifetimeMinor > 0 && <p>Orçamento total: <b>{money(spend.lifetimeMinor)}</b></p>}
          {!spend.campaignActive && <p className="mt-1 text-xs">A campanha está pausada: nada é gasto até você ativar a campanha também.</p>}
        </div>}
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>{request.kind === "archive" ? "Entendi e quero arquivar." : "Revisei e autorizo este gasto na minha conta de anúncios."}</label>
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Cancelar</button>
        <button type="button" disabled={!ready || busy} onClick={run} className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${request.kind === "archive" ? "bg-amber-600" : "bg-blue-600"}`}>{busy && <Loader2 size={14} className="animate-spin"/>}{request.kind === "archive" ? "Arquivar" : "Ativar"}</button></div>
      <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><ShieldCheck size={13} className="text-emerald-600"/>A mudança fica registrada com o seu usuário.</p>
    </div>
  </div>;
}

/** Side panel to edit one item, like the Ads Manager editor: each section saves on its own and asks for confirmation. */
function EditPanel({ row, level, currency, base, companyId, onClose, onDone, onCampaign }: { row: AdsManagerRow; level: ManagerLevel; currency: string; base: string; companyId?: string; onClose: () => void; onDone: (m: string) => void; onCampaign: (k: "budget" | "activate" | "pause") => void }) {
  return <div role="dialog" aria-modal="true" aria-label="Editar" className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
      <header className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3"><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Editar {level === "campaign" ? "campanha" : level === "adset" ? "conjunto de anúncios" : "anúncio"}</p>
        <h2 className="truncate text-base font-semibold text-slate-900">{row.name}</h2><p className="text-[11px] text-slate-400">ID {row.id} · {statusLabels[row.effectiveStatus] ?? row.effectiveStatus}</p></div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button></header>
      <div className="flex-1 overflow-y-auto p-4"><EditFields row={row} level={level} currency={currency} base={base} companyId={companyId} onDone={onDone} onCampaign={onCampaign}/></div>
      <p className="flex items-center gap-1.5 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500"><ShieldCheck size={13} className="text-emerald-600"/>Cada mudança fica registrada com o seu usuário. Nada é apagado.</p>
    </aside>
  </div>;
}

/** The editing sections of one item; used by the side panel and by the full editor. */
export function EditFields({ row, level, currency, base, companyId, onDone, onCampaign }: { row: AdsManagerRow; level: ManagerLevel; currency: string; base: string; companyId?: string; onDone: (m: string) => void; onCampaign: (k: "budget" | "activate" | "pause") => void }) {
  const [name, setName] = useState(row.name), [error, setError] = useState(""), [busy, setBusy] = useState(""), [agree, setAgree] = useState(false);
  const [budget, setBudget] = useState(String(row.dailyBudget ?? row.lifetimeBudget ?? "")), [end, setEnd] = useState(row.end ? row.end.slice(0, 16) : "");
  const [ageMin, setAgeMin] = useState(row.audience?.ageMin ?? 18), [ageMax, setAgeMax] = useState(row.audience?.ageMax ?? 65), [gender, setGender] = useState(row.audience?.genders.length === 1 ? String(row.audience.genders[0]) : "all");
  const [changePlacements, setChangePlacements] = useState(false), [placements, setPlacements] = useState<PlacementState>(initialPlacements);
  const [message, setMessage] = useState(row.creative?.body ?? ""), [headline, setHeadline] = useState(row.creative?.title ?? "");
  const startTags = extraUrlTags(row.creative?.urlTags), [tags, setTags] = useState(startTags);
  const [parts, setParts] = useState<DayPart[]>(row.dayparts ?? []);
  const [newMedia, setNewMedia] = useState<GalleryMedia[]>([]), [mediaAgree, setMediaAgree] = useState(false), [mediaMode, setMediaMode] = useState<"image" | "video">("image");
  const [goal, setGoal] = useState(row.goal ?? ""), [bid, setBid] = useState(row.bidStrategy ?? "LOWEST_COST_WITHOUT_CAP"), [bidAmount, setBidAmount] = useState(String(row.bidAmount ?? ""));
  // Goals this ad set can switch to: same objective and destination, without changing the Pixel event.
  const destination = (({ WEBSITE: "WEBSITE", WHATSAPP: "WHATSAPP", ON_AD: "LEAD_FORM", MESSENGER: "MESSENGER", INSTAGRAM_DIRECT: "INSTAGRAM_DIRECT", PHONE_CALL: "PHONE_CALL" } as Record<string, AdDestination>)[row.destinationType ?? ""] ?? "WEBSITE");
  const choice = objectiveChoices[destination].find(c => c.objective === row.objective);
  const goals = choice && !choice.goals.find(g => g.value === row.goal)?.pixelEvent ? [...new Map(choice.goals.filter(g => !g.pixelEvent).map(g => [g.value, g])).values()] : [];
  const ownBudget = row.dailyBudget != null || row.lifetimeBudget != null;
  const bidHere = level === "campaign" ? ownBudget : level === "adset" && ownBudget;
  const valueGoal = level === "adset" && row.goal === "VALUE", campaignRoas = level === "campaign" && row.bidStrategy === "LOWEST_COST_WITH_MIN_ROAS";
  const bidChanged = bid !== (row.bidStrategy ?? "LOWEST_COST_WITHOUT_CAP") || (bid !== "LOWEST_COST_WITHOUT_CAP" && Number(bidAmount) !== row.bidAmount);
  async function swapMedia() {
    const media = newMedia[0]; if (!media) return;
    setBusy("media"); setError("");
    try {
      const tools = "/api/dashboard/meta-tools?" + new URLSearchParams({ ...(companyId ? { companyId } : {}), action: "upload_ad_media" });
      const up = await fetch(tools, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ media_id: media.id }) });
      const file = await up.json(); if (!up.ok) throw Error(file.error || "Não foi possível enviar a mídia à Meta.");
      const video = media.contentType.startsWith("video/");
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level, id: row.id, confirm: true, action: "media", kind: video ? "video" : "image", mediaId: video ? file.video_id : file.image_hash, receipt: file.receipt }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível trocar a mídia.");
      onDone("Mídia trocada. O anúncio volta para análise da Meta.");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível trocar a mídia."); } finally { setBusy(""); }
  }
  const money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
  const draft = useContext(DraftContext);
  async function save(key: string, body: Record<string, unknown>, done: string) {
    // Draft mode: the change waits in "Revisar e publicar" with the same confirmed payload.
    if (draft && !["media"].includes(String(body.action))) {
      draft.add({ key: `${level}:${row.id}:${key}`, label: `${row.name} — ${done}`, body: { level, id: row.id, confirm: true, ...body } });
      onDone("Guardado no rascunho. Publique em Revisar e publicar.");
      return;
    }
    setBusy(key); setError("");
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level, id: row.id, confirm: true, ...body }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível salvar.");
      onDone(done);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(""); }
  }
  const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
  const saveBtn = (key: string, disabled: boolean, onClick: () => void, label = "Salvar") => <button type="button" disabled={disabled || Boolean(busy)} onClick={onClick} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">{busy === key && <Loader2 size={12} className="animate-spin"/>}{label}</button>;
  const section = "space-y-2 rounded-xl border border-slate-200 p-3";
  const budgetKind = row.dailyBudget != null ? "daily" : "lifetime";
  const site = Boolean(row.creative?.link && /^https:\/\//.test(row.creative.link) && !/(facebook\.com|fb\.me|wa\.me|instagram\.com)\//i.test(row.creative.link));
  let tagProblem = "";
  try { parseExtraUrlTags(tags); } catch (e) { tagProblem = e instanceof Error ? e.message : "Parâmetros inválidos."; }
  const partsChanged = JSON.stringify(parts) !== JSON.stringify(row.dayparts ?? []);
  const goalLabel = (v: string) => goals.find(g => g.value === v)?.label ?? v;
  const deliverySection = () => <div className={section}><p className="text-xs font-semibold text-slate-800">Meta e lance</p>
    {level === "adset" && (goals.length > 1 ? <label className="block text-xs text-slate-600">Meta de otimização<select className={field} value={goal} onChange={e => setGoal(e.target.value)}>
        {goals.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}</select></label>
      : <p className="text-xs text-slate-600">Meta: {goalLabel(row.goal ?? "")}. {goals.length ? "Este objetivo só tem esta meta." : "Esta meta só muda no Gerenciador da Meta (ela usa o evento do Pixel)."}</p>)}
    {level === "adset" && goals.length > 1 && <>
      <p className="text-[11px] text-amber-800">Mudar a meta reinicia o aprendizado da Meta por alguns dias.</p>
      {saveBtn("goal", goal === row.goal, () => save("goal", { action: "delivery", goal }, `Meta alterada para ${goalLabel(goal)}.`))}</>}
    {valueGoal ? (ownBudget || row.campaignMinRoas ? <RoasFields current={row.minRoas} required={row.campaignMinRoas} saving={busy === "roas"} onSave={v => save("roas", { action: "roas", minRoas: v }, v === null ? "Retorno mínimo retirado." : `Retorno mínimo: ${v.toLocaleString("pt-BR")}.`)}/>
        : <p className="text-xs text-slate-600">A verba e o lance ficam na campanha, que usa o lance automático.</p>)
      : campaignRoas ? <p className="text-xs text-slate-600">Esta campanha usa retorno mínimo. O valor fica em cada conjunto de anúncios.</p>
      : bidHere ? <>
      <label className="block text-xs text-slate-600">Estratégia de lance<select className={field} value={bid} onChange={e => setBid(e.target.value)}>{bidStrategies.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}</select></label>
      {bid !== "LOWEST_COST_WITHOUT_CAP" && <label className="block text-xs text-slate-600">{bid === "COST_CAP" ? "Custo-alvo por resultado" : "Lance máximo"} ({currency})<input type="number" min={0.01} step="0.01" className={field} value={bidAmount} onChange={e => setBidAmount(e.target.value)}/></label>}
      <p className="text-[11px] text-slate-500">Com custo-alvo ou lance máximo, a Meta pode gastar menos que a verba se não achar resultados nesse preço.</p>
      {saveBtn("bid", !bidChanged || (bid !== "LOWEST_COST_WITHOUT_CAP" && !(Number(bidAmount) > 0)), () => save("bid", { action: "delivery", bidStrategy: bid, ...(bid !== "LOWEST_COST_WITHOUT_CAP" ? { bidAmount: Number(bidAmount) } : {}) }, "Lance atualizado."))}
    </> : level === "adset" && <p className="text-xs text-slate-600">O lance fica na campanha, porque a verba está nela.</p>}
  </div>;
  return <div className="space-y-3 text-sm">
    {row.review.length > 0 && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"><p className="mb-1 flex items-center gap-1 font-semibold"><AlertTriangle size={13}/>O que a Meta apontou</p><ul className="list-disc space-y-0.5 pl-4">{row.review.map(m => <li key={m}>{m}</li>)}</ul>
      <p className="mt-1">Corrija o texto ou a imagem abaixo e salve: o anúncio volta para análise.</p></div>}
    <div className={section}><p className="text-xs font-semibold text-slate-800">Nome</p><input className={field} value={name} maxLength={200} onChange={e => setName(e.target.value)}/>
      {saveBtn("name", name.trim().length < 2 || name.trim() === row.name, () => save("name", { action: "rename", name: name.trim() }, "Nome atualizado."))}</div>
    {level === "campaign" && <div className={section}><p className="text-xs font-semibold text-slate-800">Orçamento e veiculação</p>
      {row.advantage && <p className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">Campanha Advantage+</p>}
      <p className="text-xs text-slate-600">{row.dailyBudget != null ? `${money(row.dailyBudget)} por dia (orçamento da campanha)` : row.lifetimeBudget != null ? `${money(row.lifetimeBudget)} no total` : "O orçamento fica em cada conjunto de anúncios."}</p>
      <div className="flex flex-wrap gap-2">{row.dailyBudget != null && <button type="button" onClick={() => onCampaign("budget")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium">Mudar orçamento</button>}
        <button type="button" onClick={() => onCampaign(row.status === "ACTIVE" ? "pause" : "activate")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium">{row.status === "ACTIVE" ? "Pausar campanha" : "Ativar campanha"}</button></div></div>}
    {level === "campaign" && ownBudget && deliverySection()}
    {level === "campaign" && row.dailyBudget != null && <BoostSection companyId={companyId} level="campaign" id={row.id} name={row.name} currency={currency}/>}
    {level === "adset" && <>
      <div className={section}><p className="text-xs font-semibold text-slate-800">Orçamento</p>
        {row.dailyBudget == null && row.lifetimeBudget == null ? <p className="text-xs text-slate-600">Este conjunto usa o orçamento da campanha (CBO). Mude pela campanha.</p> : <>
          <label className="block text-xs text-slate-600">{budgetKind === "daily" ? "Por dia" : "Total do período"} ({currency})<input type="number" min={1} step="0.01" className={field} value={budget} onChange={e => setBudget(e.target.value)}/></label>
          <p className="text-[11px] text-slate-500">Hoje: {money(row.dailyBudget ?? row.lifetimeBudget ?? 0)}. Mudar muito de uma vez reinicia o aprendizado da Meta; prefira até 20% por vez.</p>
          <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>Confirmo o novo orçamento.</label>
          {saveBtn("budget", !agree || !(Number(budget) >= 1) || Number(budget) === (row.dailyBudget ?? row.lifetimeBudget), () => save("budget", { action: "budget", kind: budgetKind, amount: Number(budget), expectedMinor: Math.round((row.dailyBudget ?? row.lifetimeBudget ?? 0) * 100) }, "Orçamento atualizado."))}</>}
      </div>
      {row.dailyBudget != null && <BoostSection companyId={companyId} level="adset" id={row.id} name={row.name} currency={currency}/>}
      {row.spendLimits && <div className={section}><p className="text-xs font-semibold text-slate-800">Gasto mínimo e máximo</p>
        <SpendLimitFields limits={row.spendLimits} currency={currency} saving={busy === "limits"} onSave={(min, max) => save("limits", { action: "limits", min, max }, "Limites de gasto atualizados.")}/></div>}
      {deliverySection()}
      {["REACH", "THRUPLAY"].includes(row.goal ?? "") && <div className={section}><p className="text-xs font-semibold text-slate-800">Limite de frequência</p>
        <p className="text-[11px] text-slate-500">Evita mostrar o anúncio demais para a mesma pessoa. A Meta aceita só em conjuntos de alcance ou ThruPlay.</p>
        <FrequencyFields current={row.frequencyCap ?? null} saving={busy === "frequency"} onSave={v => save("frequency", { action: "frequency", ...v }, v.intervalDays ? `Limite: até ${v.maxFrequency} vez(es) a cada ${v.intervalDays} dia(s).` : "Limite de frequência removido.")}/>
      </div>}
      <div className={section}><p className="text-xs font-semibold text-slate-800">Programação</p>
        <p className="text-xs text-slate-600">Início: {row.start ? new Date(row.start).toLocaleString("pt-BR") : "—"}</p>
        <label className="block text-xs text-slate-600">Termina em (deixe vazio para contínuo)<input type="datetime-local" className={field} value={end} onChange={e => setEnd(e.target.value)}/></label>
        {saveBtn("end", (end || "") === (row.end ? row.end.slice(0, 16) : ""), () => save("end", { action: "schedule", end: end ? new Date(end).toISOString() : null }, "Programação atualizada."))}</div>
      <div className={section}><p className="text-xs font-semibold text-slate-800">Dias e horários de veiculação</p>
        {row.lifetimeBudget == null ? <p className="text-xs text-slate-600">A Meta só permite escolher dias e horários em conjuntos com verba total do período. Este usa verba diária, então anuncia o dia todo.</p> : <>
          <DaypartEditor value={parts} onChange={setParts}/>
          {saveBtn("parts", !partsChanged || parts.some(p => !p.days.length || p.endHour - p.startHour < 1), () => save("parts", { action: "dayparting", parts }, parts.length ? "Dias e horários atualizados." : "O conjunto volta a anunciar o dia todo."))}</>}
      </div>
      <div className={section}><p className="text-xs font-semibold text-slate-800">Público</p>
        {row.audience && <p className="text-[11px] text-slate-500">{[...row.audience.countries, ...row.audience.cities].join(", ") || "Localização definida na criação"}. A localização é mantida.</p>}
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-slate-600">Idade mínima<input type="number" min={18} max={65} className={field} value={ageMin} onChange={e => setAgeMin(Number(e.target.value))}/></label>
          <label className="text-xs text-slate-600">Idade máxima<input type="number" min={18} max={65} className={field} value={ageMax} onChange={e => setAgeMax(Number(e.target.value))}/></label>
          <label className="text-xs text-slate-600">Gênero<select className={field} value={gender} onChange={e => setGender(e.target.value)}><option value="all">Todos</option><option value="1">Homens</option><option value="2">Mulheres</option></select></label>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={changePlacements} onChange={e => setChangePlacements(e.target.checked)}/>Mudar também os posicionamentos</label>
        {changePlacements && <PlacementPicker value={placements} onChange={setPlacements}/>}
        {saveBtn("audience", ageMin < 18 || ageMax > 65 || ageMin > ageMax, () => save("audience", { action: "audience", ageMin, ageMax, genders: gender === "all" ? [] : [Number(gender)], ...(changePlacements ? { placements: toPlacements(placements) } : {}) }, "Público atualizado. A Meta pode reiniciar o aprendizado."))}</div>
    </>}
    {level === "ad" && row.creative?.editable !== false && <div className={section}><p className="text-xs font-semibold text-slate-800">Trocar foto ou vídeo</p>
      <p className="text-[11px] text-slate-500">Os textos e o destino continuam. A Meta cria um criativo novo e o anúncio volta para análise; os resultados seguem no mesmo anúncio.</p>
      <div role="tablist" aria-label="Tipo de mídia" className="flex border-b border-slate-200">{(["image", "video"] as const).map(m =>
        <button key={m} type="button" role="tab" aria-selected={mediaMode === m} onClick={() => { setMediaMode(m); setNewMedia([]); }} className={`-mb-px border-b-2 px-3 py-1.5 text-xs font-semibold ${mediaMode === m ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600"}`}>{m === "image" ? "Foto" : "Vídeo"}</button>)}</div>
      <MediaGallery key={mediaMode} companyId={companyId} mode={mediaMode} picked={newMedia} onChange={setNewMedia}/>
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={mediaAgree} onChange={e => setMediaAgree(e.target.checked)}/>Confirmo a troca da mídia deste anúncio.</label>
      {saveBtn("media", !newMedia.length || !mediaAgree, () => void swapMedia(), "Trocar mídia")}
    </div>}
    {level === "ad" && <div className={section}><p className="text-xs font-semibold text-slate-800">Textos do anúncio</p>
      {row.creative?.thumbnail && <AdThumb src={row.creative.thumbnail} alt="" className="max-h-40 rounded-lg border border-slate-200 object-contain"/>}
      {row.creative?.editable === false ? <p className="text-xs text-slate-600">Este formato (textos dinâmicos ou catálogo) só pode ser editado no Gerenciador da Meta.</p> : <>
        <label className="block text-xs text-slate-600">Texto principal<textarea rows={5} className={field} value={message} maxLength={2200} onChange={e => setMessage(e.target.value)}/></label>
        <label className="block text-xs text-slate-600">Título<input className={field} value={headline} maxLength={120} onChange={e => setHeadline(e.target.value)}/></label>
        {site && <label className="block text-xs text-slate-600">Parâmetros de URL extras (opcional)
          <span className="mt-1 block rounded-md bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-500">{BASE_URL_TAGS}</span>
          <input className={`${field} font-mono text-xs`} value={tags} placeholder="utm_term=verao&cupom=PROMO10" onChange={e => setTags(e.target.value)}/>
          <span className="mt-0.5 block text-[11px] text-slate-500">Os quatro primeiros ficam sempre: identificam a campanha e o anúncio de cada visita. Use {"{{ad.name}}"} ou {"{{adset.name}}"} para o nome.</span>
          {tagProblem && <span className="mt-0.5 block text-[11px] text-rose-700">{tagProblem}</span>}</label>}
        <p className="text-[11px] text-amber-800">Ao salvar, a Meta cria um criativo novo com estes textos e o anúncio volta para análise (os resultados continuam no mesmo anúncio).</p>
        {saveBtn("texts", message.trim().length < 10 || Boolean(tagProblem) || (message === (row.creative?.body ?? "") && headline === (row.creative?.title ?? "") && tags === startTags),
          () => save("texts", { action: "texts", message, headline, ...(site && tags !== startTags ? { urlTags: tags } : {}) }, "Alterações enviadas. O anúncio volta para análise da Meta."))}</>}
    </div>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
  </div>;
}
