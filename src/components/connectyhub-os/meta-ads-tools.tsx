"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Archive, CalendarClock, Layers, Loader2, Megaphone, Save, Send, SplitSquareHorizontal, X } from "lucide-react";
import type { AdsManagerRow } from "@/lib/meta/ads-manager";
import type { ManagerLevel } from "@/lib/meta/ads-manager-model";
import type { HistoryEntry } from "@/lib/meta/ads-history-model";
import { scheduleLabels, type ReportConfig, type ReportSchedule } from "@/lib/meta/ads-reports-model";
import { datePresetLabels, type DatePreset } from "@/lib/meta/date-presets";

/* Tools of the Ads Manager: change history, bulk edit, full editor and saved reports. */

const drawer = (label: string, onClose: () => void, children: ReactNode, wide = false) =>
  <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className={`flex h-full w-full ${wide ? "max-w-xl" : "max-w-lg"} flex-col bg-white shadow-xl`}>
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 className="text-base font-semibold text-slate-900">{label}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button></header>
      {children}
    </aside>
  </div>;
async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { cache: "no-store", signal }); const d = await r.json();
  if (!r.ok) throw Error(d.error || "Não foi possível carregar."); return d as T;
}
async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json();
  if (!r.ok) throw Error(d.error || "Não foi possível concluir."); return d as T;
}

/* ---------- Change history ("Histórico de atividades") ---------- */
export function HistoryPanel(props: { base: string; names: Record<string, string>; onClose: () => void }) {
  const [source, setSource] = useState<"panel" | "meta">("panel");
  return drawer("Histórico de alterações", props.onClose, <>
    <div role="tablist" aria-label="Origem das mudanças" className="flex border-b border-slate-200 px-4">{([["panel", "Pelo painel"], ["meta", "Direto na Meta"]] as const).map(([id, label]) =>
      <button key={id} type="button" role="tab" aria-selected={source === id} onClick={() => setSource(id)} className={`-mb-px border-b-2 px-3 py-2 text-xs font-semibold ${source === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{label}</button>)}</div>
    <HistoryList key={source} base={props.base} names={props.names} source={source}/></>);
}
function HistoryList({ base, names, source }: { base: string; names: Record<string, string>; source: "panel" | "meta" }) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]), [more, setMore] = useState<string | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(true), [before, setBefore] = useState<string | null>(null), [window, setWindow] = useState(30);
  useEffect(() => {
    const abort = new AbortController();
    const url = source === "meta" ? `${base.replace("/meta-ads-manager", "/meta-ads-planning")}&view=activity${before ? `&after=${encodeURIComponent(before)}` : ""}` : `${base}&view=history${before ? `&before=${encodeURIComponent(before)}` : ""}`;
    getJson<{ entries: HistoryEntry[]; more: string | null; days?: number }>(url, abort.signal)
      .then(d => { if (d.days) setWindow(d.days); setEntries(e => before ? [...e, ...d.entries] : d.entries); setMore(d.more); setError(""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [base, before, source]);
  const days = useMemo(() => {
    const groups: { day: string; items: HistoryEntry[] }[] = [];
    for (const e of entries) { const day = new Date(e.at).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }); const g = groups.at(-1);
      if (g?.day === day) g.items.push(e); else groups.push({ day, items: [e] }); }
    return groups;
  }, [entries]);
  return <div className="flex-1 overflow-y-auto p-4 text-sm">
    <p className="mb-3 text-xs text-slate-500">{source === "meta" ? `O que a Meta registrou nos últimos ${window} dias fora do painel: mudanças feitas no site dela, aprovações, reprovações e cobranças.` : "Tudo o que foi mudado nos anúncios pelo painel, pela API ou pelo Max, com quem fez. O que foi mudado no site da Meta está na outra aba."}</p>
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    {!entries.length && loading && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin"/>Carregando…</p>}
    {!entries.length && !loading && !error && <p className="text-slate-500">Nenhuma alteração registrada ainda.</p>}
    {days.map(g => <section key={g.day} className="mb-4"><h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{g.day}</h3>
      <ol className="space-y-1.5">{g.items.map(e => <li key={e.id} className="rounded-lg border border-slate-200 px-3 py-2">
        <div className="flex items-baseline justify-between gap-2"><p className="font-semibold text-slate-900">{e.title}</p><time className="shrink-0 text-[11px] text-slate-500" dateTime={e.at}>{new Date(e.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</time></div>
        {(e.detail || (e.itemId && names[e.itemId])) && <p className="text-xs text-slate-600">{e.detail ?? `"${names[e.itemId!]}"`}</p>}
        <p className="text-[11px] text-slate-500">Por {e.actor}{e.itemId ? ` · ID ${e.itemId}` : ""}</p>
        {e.uncertain && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-700"><AlertTriangle size={11}/>A Meta não confirmou esta mudança na hora. Confira o item.</p>}
      </li>)}</ol></section>)}
    {more && <button type="button" disabled={loading} onClick={() => { setLoading(true); setBefore(more); }} className="w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{loading ? "Carregando…" : "Ver mais antigas"}</button>}
  </div>;
}

/* ---------- Bulk edit ("Editar em massa") ---------- */
type BulkKind = "pause" | "budget" | "end" | "rename";
export function BulkEditDialog({ base, campaignBase, level, rows, currency, onClose, onDone }: { base: string; campaignBase: string; level: ManagerLevel; rows: AdsManagerRow[]; currency: string; onClose: () => void; onDone: (m: string) => void }) {
  const [kind, setKind] = useState<BulkKind>("pause"), [mode, setMode] = useState<"percent" | "value">("percent"), [amount, setAmount] = useState("10");
  const [end, setEnd] = useState(""), [prefix, setPrefix] = useState(""), [agree, setAgree] = useState(false), [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ name: string; ok: boolean; message: string }[]>([]);
  const money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
  const budgetOf = (r: AdsManagerRow) => level === "campaign" ? r.dailyBudget : r.dailyBudget ?? r.lifetimeBudget;
  const next = (now: number) => Math.max(1, Math.round((mode === "percent" ? now * (1 + Number(amount) / 100) : Number(amount)) * 100) / 100);
  const plan = rows.map(r => {
    if (kind === "budget") {
      const now = budgetOf(r);
      if (level === "ad") return { r, skip: "Anúncio não tem orçamento." };
      if (now == null) return { r, skip: level === "campaign" ? "O orçamento fica nos conjuntos." : "Usa o orçamento da campanha." };
      return { r, from: now, to: next(now) };
    }
    if (kind === "end" && level !== "adset") return { r, skip: "O término fica no conjunto." };
    if (kind === "pause" && r.status !== "ACTIVE") return { r, skip: "Já está desativado." };
    return { r };
  });
  const ready = plan.filter(p => !p.skip);
  const kinds: [BulkKind, string][] = [["pause", "Pausar"], ["budget", "Orçamento"], ["end", "Término"], ["rename", "Nome"]];
  const valid = kind === "budget" ? Number.isFinite(Number(amount)) && (mode === "percent" ? Math.abs(Number(amount)) <= 100 && Number(amount) !== 0 : Number(amount) >= 1)
    : kind === "end" ? !end || Number.isFinite(Date.parse(end)) : kind === "rename" ? prefix.trim().length >= 1 && prefix.length <= 40 : true;
  async function run() {
    setBusy(true); setLog([]);
    const out: { name: string; ok: boolean; message: string }[] = [];
    for (const p of ready) {
      const r = p.r;
      try {
        if (level === "campaign" && kind === "pause") await postJson(campaignBase, { action: "pause", campaignId: r.id });
        else if (level === "campaign" && kind === "budget") await postJson(campaignBase, { action: "budget", campaignId: r.id, expectedDailyMinor: Math.round((p.from ?? 0) * 100), dailyBudget: p.to, confirm: true });
        else if (kind === "pause") await postJson(base, { action: "pause", level, id: r.id });
        else if (kind === "budget") await postJson(base, { action: "budget", level, id: r.id, confirm: true, kind: r.dailyBudget != null ? "daily" : "lifetime", amount: p.to, expectedMinor: Math.round((p.from ?? 0) * 100) });
        else if (kind === "end") await postJson(base, { action: "schedule", level, id: r.id, confirm: true, end: end ? new Date(end).toISOString() : null });
        else await postJson(base, { action: "rename", level, id: r.id, name: `${prefix.trim()} ${r.name}`.slice(0, 200) });
        out.push({ name: r.name, ok: true, message: "Feito" });
      } catch (e) { out.push({ name: r.name, ok: false, message: e instanceof Error ? e.message : "Falhou" }); }
      setLog([...out]);
    }
    setBusy(false);
    const failed = out.filter(x => !x.ok).length;
    if (!failed) onDone(`${out.length} ${out.length === 1 ? "item alterado" : "itens alterados"}.`);
  }
  const field = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
  return drawer(`Editar ${rows.length} ${rows.length === 1 ? "item" : "itens"} de uma vez`, () => { if (!busy) onClose(); }, <>
    <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
      <div role="tablist" aria-label="O que mudar" className="flex border-b border-slate-200">{kinds.map(([id, label]) =>
        <button key={id} type="button" role="tab" aria-selected={kind === id} onClick={() => { setKind(id); setAgree(false); setLog([]); }} className={`-mb-px border-b-2 px-3 py-2 text-xs font-semibold ${kind === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{label}</button>)}</div>
      {kind === "pause" && <p className="text-xs text-slate-600">Pausa todos os marcados que estão ativos. Para ativar, use o botão de cada item: cada ativação mostra quanto pode gastar e pede a sua confirmação.</p>}
      {kind === "budget" && <div className="space-y-2">
        <div className="flex gap-3 text-xs"><label className="flex items-center gap-1.5"><input type="radio" checked={mode === "percent"} onChange={() => setMode("percent")}/>Aumentar ou diminuir em %</label>
          <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "value"} onChange={() => setMode("value")}/>Definir o mesmo valor</label></div>
        <label className="flex items-center gap-2 text-xs text-slate-600">{mode === "percent" ? "Variação (use - para diminuir)" : `Novo valor (${currency})`}
          <input type="number" step={mode === "percent" ? 1 : 0.01} className={`${field} w-32`} value={amount} onChange={e => setAmount(e.target.value)}/>{mode === "percent" && "%"}</label>
        <p className="text-[11px] text-slate-500">Mudanças de até 20% por vez evitam que a Meta reinicie o aprendizado.</p></div>}
      {kind === "end" && <label className="block text-xs text-slate-600">Termina em (vazio = contínuo)<input type="datetime-local" className={`${field} mt-1 w-full`} value={end} onChange={e => setEnd(e.target.value)}/></label>}
      {kind === "rename" && <label className="block text-xs text-slate-600">Texto colocado antes do nome<input className={`${field} mt-1 w-full`} maxLength={40} value={prefix} placeholder="[Black Friday]" onChange={e => setPrefix(e.target.value)}/></label>}
      <table className="w-full text-left text-xs"><thead className="text-slate-500"><tr><th className="py-1 font-semibold">Item</th><th className="py-1 text-right font-semibold">O que acontece</th></tr></thead>
        <tbody>{plan.map(p => { const done = log.find(l => l.name === p.r.name); return <tr key={p.r.id} className="border-t border-slate-100">
          <td className="max-w-0 truncate py-1.5 pr-2" title={p.r.name}>{p.r.name}</td>
          <td className={`py-1.5 text-right ${p.skip ? "text-slate-400" : "text-slate-800"}`}>{done ? <span className={done.ok ? "text-emerald-700" : "text-rose-700"}>{done.message}</span>
            : p.skip ?? (kind === "budget" && p.from != null && p.to != null ? `${money(p.from)} → ${money(p.to)}` : kind === "pause" ? "Pausar" : kind === "end" ? (end ? new Date(end).toLocaleString("pt-BR") : "Contínuo") : `${prefix.trim()} ${p.r.name}`)}</td></tr>; })}</tbody></table>
    </div>
    <footer className="space-y-2 border-t border-slate-200 p-4">
      {kind === "budget" && <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>Confirmo os novos orçamentos da lista acima.</label>}
      <button type="button" disabled={busy || !valid || !ready.length || (kind === "budget" && !agree) || log.length > 0} onClick={run}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy && <Loader2 size={14} className="animate-spin"/>}Aplicar em {ready.length} {ready.length === 1 ? "item" : "itens"}</button>
      {log.some(l => !l.ok) && !busy && <p className="text-xs text-rose-700">Alguns itens não mudaram (veja acima). Os demais foram alterados.</p>}
    </footer>
  </>, true);
}

/* ---------- Full editor (tree · form · preview), like the Ads Manager editor ---------- */
const previewFormats: [string, string][] = [["MOBILE_FEED_STANDARD", "Feed do Facebook"], ["INSTAGRAM_STANDARD", "Feed do Instagram"], ["INSTAGRAM_STORY", "Stories do Instagram"], ["INSTAGRAM_REELS", "Reels do Instagram"], ["FACEBOOK_REELS_MOBILE", "Reels do Facebook"], ["DESKTOP_FEED_STANDARD", "Feed no computador"]];
type Node = { level: ManagerLevel; row: AdsManagerRow };
export function FullEditor({ base, period, start, startLevel, renderFields, onClose }: { base: string; period: { since: string; until: string }; start: AdsManagerRow; startLevel: ManagerLevel; renderFields: (row: AdsManagerRow, level: ManagerLevel, done: (m: string) => void) => ReactNode; onClose: (changed: string | null) => void }) {
  const campaignId = startLevel === "campaign" ? start.id : start.campaignId;
  const [tree, setTree] = useState<{ campaign: AdsManagerRow | null; adsets: AdsManagerRow[]; ads: AdsManagerRow[] } | null>(null);
  const [error, setError] = useState(""), [current, setCurrent] = useState<Node>({ level: startLevel, row: start }), [revision, setRevision] = useState(0), [changed, setChanged] = useState<string | null>(null);
  const [format, setFormat] = useState(previewFormats[0][0]), [frame, setFrame] = useState<{ src: string; width: number; height: number } | null>(null), [frameError, setFrameError] = useState("");
  useEffect(() => {
    if (!campaignId) return;
    const abort = new AbortController();
    const q = (level: ManagerLevel) => `${base}&level=${level}&since=${period.since}&until=${period.until}&archived=1${level === "campaign" ? "" : `&campaign=${campaignId}`}`;
    Promise.all([getJson<{ rows: AdsManagerRow[] }>(q("campaign"), abort.signal), getJson<{ rows: AdsManagerRow[] }>(q("adset"), abort.signal), getJson<{ rows: AdsManagerRow[] }>(q("ad"), abort.signal)])
      .then(([c, s, a]) => {
        const t = { campaign: c.rows.find(r => r.id === campaignId) ?? null, adsets: s.rows, ads: a.rows };
        setTree(t); setError("");
        // The panel shows the item read again, so a saved change appears right away.
        setCurrent(n => { const all = [...(t.campaign ? [t.campaign] : []), ...t.adsets, ...t.ads]; const fresh = all.find(r => r.id === n.row.id); return fresh ? { ...n, row: fresh } : n; });
      })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [base, campaignId, period.since, period.until, revision]);
  const adId = current.level === "ad" ? current.row.id : null;
  useEffect(() => {
    if (!adId) return;
    const abort = new AbortController();
    getJson<{ src: string; width: number; height: number }>(`${base}&view=preview&id=${adId}&format=${format}`, abort.signal)
      .then(d => { setFrame(d); setFrameError(""); })
      .catch(e => { if (!abort.signal.aborted) { setFrame(null); setFrameError(e instanceof Error ? e.message : "Prévia indisponível."); } });
    return () => abort.abort();
  }, [base, adId, format, revision]);
  const done = (m: string) => { setChanged(m); setRevision(n => n + 1); };
  const pick = (level: ManagerLevel, row: AdsManagerRow) => { setFrame(null); setFrameError(""); setCurrent({ level, row }); };
  const item = (level: ManagerLevel, row: AdsManagerRow, depth: number) => { const Icon = level === "campaign" ? Megaphone : level === "adset" ? Layers : SplitSquareHorizontal, on = current.row.id === row.id;
    return <button key={row.id} type="button" onClick={() => pick(level, row)} aria-current={on} style={{ paddingLeft: 8 + depth * 14 }}
      className={`flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-xs ${on ? "bg-blue-50 font-semibold text-blue-800" : "text-slate-700 hover:bg-slate-100"}`}>
      <Icon size={13} className="shrink-0"/><span className="truncate">{row.name}</span>
      <span className={`ml-auto size-1.5 shrink-0 rounded-full ${row.effectiveStatus === "ACTIVE" ? "bg-emerald-500" : "bg-slate-300"}`} aria-label={row.effectiveStatus === "ACTIVE" ? "Ativo" : "Desativado"}/></button>; };
  return <div role="dialog" aria-modal="true" aria-label="Editor" className="fixed inset-0 z-50 flex flex-col bg-[#F0F2F5]">
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">Editar · {tree?.campaign?.name ?? start.name}</h2>
      {changed && <p role="status" className="hidden truncate text-xs text-emerald-700 md:block">{changed}</p>}
      <button type="button" onClick={() => onClose(changed)} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white">Fechar</button>
    </header>
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:grid-cols-[260px_minmax(0,1fr)_380px] lg:overflow-hidden">
      <nav aria-label="Estrutura da campanha" className="min-h-0 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        {!tree && !error && <p className="flex items-center gap-2 p-2 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/>Carregando…</p>}
        {tree?.campaign && item("campaign", tree.campaign, 0)}
        {tree?.adsets.map(s => <div key={s.id}>{item("adset", s, 1)}{tree.ads.filter(a => a.adsetId === s.id).map(a => item("ad", a, 2))}</div>)}
      </nav>
      <main className="min-h-0 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{current.level === "campaign" ? "Campanha" : current.level === "adset" ? "Conjunto de anúncios" : "Anúncio"}</p>
        <h3 className="mb-3 truncate text-base font-semibold text-slate-900">{current.row.name}</h3>
        <div key={`${current.row.id}:${revision}`}>{renderFields(current.row, current.level, done)}</div>
      </main>
      <aside aria-label="Prévia" className="min-h-0 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3">
        {current.level !== "ad" ? <Summary row={current.row} level={current.level} ads={tree?.ads ?? []} onPick={r => pick("ad", r)}/> : <>
          <label className="flex items-center gap-2 text-xs text-slate-600">Prévia<select className="flex-1 rounded-md border border-slate-300 px-2 py-1" value={format} onChange={e => setFormat(e.target.value)}>
            {previewFormats.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <div className="mt-3 flex justify-center">{frame ? <iframe title="Prévia do anúncio" src={frame.src} width={Math.min(frame.width, 340)} height={frame.height} className="rounded-lg border border-slate-200" sandbox="allow-scripts allow-same-origin allow-popups"/>
            : frameError ? <p className="text-xs text-slate-500">{frameError}</p> : <Loader2 size={18} className="animate-spin text-slate-400"/>}</div>
          <p className="mt-2 text-[11px] text-slate-500">Prévia gerada pela própria Meta. Depois de salvar textos, a nova versão aparece quando a Meta termina a análise.</p></>}
      </aside>
    </div>
  </div>;
}
function Summary({ row, level, ads, onPick }: { row: AdsManagerRow; level: ManagerLevel; ads: AdsManagerRow[]; onPick: (r: AdsManagerRow) => void }) {
  const list = ads.filter(a => level === "campaign" ? a.campaignId === row.id : a.adsetId === row.id);
  return <div className="space-y-2 text-xs">
    <p className="font-semibold text-slate-800">Anúncios {level === "campaign" ? "da campanha" : "do conjunto"}</p>
    {!list.length && <p className="text-slate-500">Nenhum anúncio.</p>}
    {list.map(a => <button key={a.id} type="button" onClick={() => onPick(a)} className="flex w-full items-center gap-2 rounded-lg border border-slate-200 p-2 text-left hover:bg-slate-50">
      {a.creative?.thumbnail ? <img src={a.creative.thumbnail} alt="" className="size-10 rounded object-cover"/> : <span className="size-10 rounded bg-slate-100"/>}{/* eslint-disable-line @next/next/no-img-element -- Meta CDN */}
      <span className="min-w-0 flex-1"><span className="block truncate font-medium text-slate-800">{a.name}</span><span className="block truncate text-[11px] text-slate-500">{a.creative?.title || a.creative?.body || "Ver prévia"}</span></span></button>)}
  </div>;
}

/* ---------- Saved reports, sent by WhatsApp ---------- */
type SavedReport = { id: string; name: string; config: ReportConfig; schedule: ReportSchedule; last_sent_at: string | null };
export function ReportsPanel({ base, current, canEdit, onApply, onClose }: { base: string; current: ReportConfig; canEdit: boolean; onApply: (c: ReportConfig) => void; onClose: () => void }) {
  const [data, setData] = useState<{ reports: SavedReport[]; whatsapp: { phone: string | null; enabled: boolean } | null } | null>(null), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  const [name, setName] = useState(""), [schedule, setSchedule] = useState<ReportSchedule>("weekly"), [busy, setBusy] = useState(""), [datePreset, setDatePreset] = useState<DatePreset>(current.datePreset);
  useEffect(() => {
    const abort = new AbortController();
    getJson<NonNullable<typeof data>>(`${base}&view=reports`, abort.signal).then(d => { setData(d); setError(""); }).catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [base, revision]);
  async function call(key: string, body: Record<string, unknown>) {
    setBusy(key); setError("");
    try { await postJson(base, body); setRevision(n => n + 1); if (key === "save") setName(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(""); }
  }
  const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
  const levelWord = { campaign: "Campanhas", adset: "Conjuntos", ad: "Anúncios" };
  const presets = (Object.keys(datePresetLabels) as DatePreset[]).filter(p => p !== "custom");
  return drawer("Relatórios salvos", onClose, <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
    {canEdit && <form className="space-y-2 rounded-xl border border-slate-200 p-3" onSubmit={e => { e.preventDefault(); void call("save", { action: "report_save", name, schedule, config: { ...current, datePreset } }); }}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"><Save size={13} className="text-blue-600"/>Salvar a visão atual</p>
      <p className="text-[11px] text-slate-500">Guarda o nível ({levelWord[current.level]}), as colunas, o detalhamento e o filtro que estão na tabela agora.</p>
      <input className={field} value={name} maxLength={80} placeholder="Ex.: Resumo semanal de vendas" onChange={e => setName(e.target.value)}/>
      <label className="block text-xs text-slate-600">Período ao abrir<select className={`${field} mt-1`} value={datePreset} onChange={e => setDatePreset(e.target.value as DatePreset)}>{presets.map(p => <option key={p} value={p}>{datePresetLabels[p]}</option>)}</select></label>
      <fieldset className="space-y-1"><legend className="text-xs text-slate-600">Enviar resumo por WhatsApp</legend>
        {(Object.keys(scheduleLabels) as ReportSchedule[]).map(s => <label key={s} className="flex items-center gap-2 text-xs text-slate-700"><input type="radio" name="schedule" checked={schedule === s} onChange={() => setSchedule(s)}/>{scheduleLabels[s]}</label>)}</fieldset>
      {schedule !== "none" && data?.whatsapp && <p className="text-[11px] text-slate-500">{data.whatsapp.phone && data.whatsapp.enabled ? `Vai para o WhatsApp do titular da conta (${data.whatsapp.phone}).` : "O titular está sem WhatsApp cadastrado ou desligou os avisos: o relatório fica salvo, mas não é enviado até isso ser ajustado em Configurações."}</p>}
      <button type="submit" disabled={name.trim().length < 2 || Boolean(busy)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">{busy === "save" && <Loader2 size={12} className="animate-spin"/>}Salvar relatório</button>
    </form>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    {!data && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin"/>Carregando…</p>}
    {data && !data.reports.length && <p className="text-xs text-slate-500">Nenhum relatório salvo ainda.</p>}
    <ul className="space-y-2">{data?.reports.map(r => <li key={r.id} className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-semibold text-slate-900">{r.name}</p>
        <p className="text-[11px] text-slate-500">{levelWord[r.config.level] ?? "Campanhas"} · {datePresetLabels[r.config.datePreset] ?? "Últimos 7 dias"}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600">{r.schedule === "none" ? <><CalendarClock size={11}/>Sem envio automático</> : <><Send size={11} className="text-emerald-600"/>{scheduleLabels[r.schedule]}{r.last_sent_at ? ` · último em ${new Date(r.last_sent_at).toLocaleDateString("pt-BR")}` : ""}</>}</p></div>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={() => { onApply(r.config); onClose(); }} className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium">Abrir</button>
          {canEdit && <button type="button" aria-label={`Arquivar ${r.name}`} title="Arquivar" disabled={Boolean(busy)} onClick={() => void call(r.id, { action: "report_archive", id: r.id })} className="rounded-md border border-slate-300 px-2 py-1 text-slate-500 hover:text-amber-700">{busy === r.id ? <Loader2 size={12} className="animate-spin"/> : <Archive size={12}/>}</button>}
        </div></div>
      {canEdit && <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">Envio:<select className="rounded-md border border-slate-300 px-1.5 py-0.5" value={r.schedule} disabled={Boolean(busy)}
        onChange={e => void call(r.id, { action: "report_save", id: r.id, name: r.name, config: r.config, schedule: e.target.value })}>{(Object.keys(scheduleLabels) as ReportSchedule[]).map(s => <option key={s} value={s}>{scheduleLabels[s]}</option>)}</select></label>}
    </li>)}</ul>
  </div>);
}

