"use client";
import { useEffect, useState } from "react";
import { Archive, Bookmark, CalendarPlus, Gauge, Loader2 } from "lucide-react";
import type { AdsManagerRow } from "@/lib/meta/ads-manager";
import { forecastDay, MIN_FORECAST_RESULTS, outcomeLabels, outcomeOf, presetSummary, type AudiencePreset, type AudienceSize, type ForecastHistory } from "@/lib/meta/ads-planning-model";
import { adInput } from "./meta-ad-parts";
import { brasiliaIso } from "./meta-ad-advanced";

/* Planning tools of the Ads Manager: estimate, reusable audiences, budget increase by date, spend limits and minimum return. */

export const planningUrl = (companyId?: string) => "/api/dashboard/meta-ads-planning?" + new URLSearchParams(companyId ? { companyId } : {});
async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init }), d = await r.json();
  if (!r.ok) throw Error(d.error || "Não foi possível concluir."); return d as T;
}
const post = <T,>(url: string, body: Record<string, unknown>, signal?: AbortSignal) => call<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
const people = (n: number) => n.toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const small = "inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40";
const text = (e: unknown) => e instanceof Error ? e.message : "Não foi possível concluir.";

/* ---------- Estimate beside the form ---------- */
export function EstimatePanel({ companyId, audience, cityKeys, needsCity, special, objective, goal, pixelEvent, daily, sharedBudget }: { companyId?: string; audience: Record<string, unknown>; cityKeys: string[]; needsCity: boolean; special: boolean; objective: string; goal: string; pixelEvent?: string; daily: number; sharedBudget: boolean }) {
  const base = planningUrl(companyId), request = JSON.stringify({ audience, city_keys: cityKeys, special }), forecastKey = new URLSearchParams({ view: "forecast", objective, goal, ...(pixelEvent ? { event: pixelEvent } : {}) }).toString();
  const [size, setSize] = useState<{ key: string; size: AudienceSize; error: string } | null>(null), [history, setHistory] = useState<{ key: string; data: ForecastHistory | null } | null>(null);
  useEffect(() => {
    if (needsCity) return;
    const abort = new AbortController();
    const t = setTimeout(() => post<{ size: AudienceSize }>(`${base}&op=estimate`, JSON.parse(request), abort.signal).then(d => setSize({ key: request, size: d.size, error: "" }))
      .catch(e => { if (!abort.signal.aborted) setSize({ key: request, size: null, error: text(e) }); }), 900);
    return () => { clearTimeout(t); abort.abort(); };
  }, [base, request, needsCity]);
  useEffect(() => {
    const abort = new AbortController();
    call<ForecastHistory>(`${base}&${forecastKey}`, { signal: abort.signal }).then(data => setHistory({ key: forecastKey, data })).catch(() => { if (!abort.signal.aborted) setHistory({ key: forecastKey, data: null }); });
    return () => abort.abort();
  }, [base, forecastKey]);
  const ready = size?.key === request ? size : null, past = history?.key === forecastKey ? history : null;
  const day = past?.data ? forecastDay(past.data, daily) : null, outcome = outcomeOf(goal, pixelEvent);
  return <section aria-label="Estimativa" className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Gauge size={15} className="text-blue-600"/>Estimativa</p>
    <div><p className="text-slate-500">Tamanho do público</p>
      {needsCity ? <p className="text-slate-600">Escolha as cidades para calcular.</p>
        : !ready ? <p className="flex items-center gap-1.5 text-slate-500"><Loader2 size={12} className="animate-spin"/>Consultando a Meta…</p>
        : ready.size ? <p className="text-base font-semibold text-slate-900">{people(ready.size.lower)} a {people(ready.size.upper)} <span className="text-xs font-normal text-slate-500">pessoas</span></p>
        : <p className="text-slate-600">{ready.error || "A Meta não tem estimativa para este público."}</p>}
      {audience.advantageAudience === true && <p className="text-[11px] text-slate-500">Com o Público Advantage+, a Meta pode ir além deste número.</p>}</div>
    <div className="border-t border-slate-100 pt-2"><p className="text-slate-500">Previsão por dia com {brl(daily)}{sharedBudget ? " (campanha inteira)" : ""}</p>
      {!past ? <p className="flex items-center gap-1.5 text-slate-500"><Loader2 size={12} className="animate-spin"/>Lendo o histórico…</p>
        : !past.data ? <p className="text-slate-600">Histórico indisponível agora.</p>
        : <>
          {day?.impressions ? <p className="text-slate-900">Cerca de <b>{day.impressions.toLocaleString("pt-BR")}</b> exibições</p> : <p className="text-slate-600">A conta ainda não tem exibições suficientes em 30 dias para prever.</p>}
          {day?.results != null && outcome ? <p className="text-slate-900">Cerca de <b>{day.results.toLocaleString("pt-BR", { maximumFractionDigits: day.results < 10 ? 1 : 0 })}</b> {outcomeLabels[outcome][1]} <span className="text-slate-500">(a {brl(past.data.costPerResult!)} cada)</span></p>
            : outcome && <p className="text-slate-600">Sem previsão de {outcomeLabels[outcome][1]}: faltam pelo menos {MIN_FORECAST_RESULTS} em campanhas com este mesmo objetivo nos últimos 30 dias.</p>}
          {(day?.impressions || day?.results != null) && <p className="mt-1 text-[11px] text-slate-500">Conta feita com a média da sua própria conta nos últimos 30 dias. Não é garantia: público, material e concorrência mudam o resultado.</p>}
        </>}</div>
  </section>;
}

/* ---------- Reusable audiences ---------- */
type Saved = { id: string; name: string; config: AudiencePreset };
export function AudiencePresets({ companyId, current, onApply }: { companyId?: string; current: AudiencePreset; onApply: (p: AudiencePreset) => void }) {
  const base = planningUrl(companyId);
  const [list, setList] = useState<Saved[] | null>(null), [name, setName] = useState(""), [busy, setBusy] = useState(""), [notice, setNotice] = useState(""), [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    call<{ presets: Saved[] }>(`${base}&view=presets`, { signal: abort.signal }).then(d => setList(d.presets)).catch(e => { if (!abort.signal.aborted) { setList([]); setError(text(e)); } });
    return () => abort.abort();
  }, [base]);
  async function save() {
    setBusy("save"); setError(""); setNotice("");
    try { const s = await post<Saved>(base, { action: "preset_save", name: name.trim(), config: current }); setList(l => [s, ...(l ?? [])]); setName(""); setNotice(`"${s.name}" salvo para as próximas campanhas.`); }
    catch (e) { setError(text(e)); } finally { setBusy(""); }
  }
  async function archive(s: Saved) {
    setBusy(s.id); setError(""); setNotice("");
    try { await post(base, { action: "preset_archive", id: s.id }); setList(l => (l ?? []).filter(x => x.id !== s.id)); setNotice(`"${s.name}" arquivado.`); } catch (e) { setError(text(e)); } finally { setBusy(""); }
  }
  return <div className="space-y-2">
    {list === null ? <p className="text-xs text-slate-500">Carregando…</p> : !list.length ? <p className="text-xs text-slate-500">Nenhum ainda. Monte o público abaixo e salve para usar de novo.</p>
      : <ul className="max-h-48 space-y-1 overflow-y-auto">{list.map(s => <li key={s.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
        <span className="min-w-0 flex-1"><b className="block truncate text-slate-900">{s.name}</b><span className="block truncate text-slate-500">{presetSummary(s.config)}</span></span>
        <button type="button" onClick={() => { onApply(s.config); setError(""); setNotice(`"${s.name}" aplicado neste conjunto.`); }} className="rounded-md border border-blue-200 px-2 py-1 font-semibold text-blue-700 hover:bg-blue-50">Usar</button>
        <button type="button" aria-label={`Arquivar ${s.name}`} title="Arquivar" disabled={Boolean(busy)} onClick={() => void archive(s)} className="rounded-md border border-slate-200 p-1 text-slate-500 hover:text-amber-700">{busy === s.id ? <Loader2 size={13} className="animate-spin"/> : <Archive size={13}/>}</button></li>)}</ul>}
    <div className="flex flex-wrap items-end gap-2"><label className="min-w-40 flex-1 text-xs font-medium text-slate-600">Salvar o público atual como<input className={adInput} maxLength={80} placeholder="Ex.: Mulheres 25 a 45, Curitiba" value={name} onChange={e => setName(e.target.value)}/></label>
      <button type="button" disabled={name.trim().length < 2 || Boolean(busy)} onClick={() => void save()} className={small}>{busy === "save" ? <Loader2 size={12} className="animate-spin"/> : <Bookmark size={12}/>}Salvar</button></div>
    {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}{error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
  </div>;
}

/* ---------- Budget increase on strong dates ---------- */
type Period = { id: string; value: number; type: string; start: string | null; end: string | null };
export function BoostSection({ companyId, level, id, name, currency }: { companyId?: string; level: "campaign" | "adset"; id: string; name: string; currency: string }) {
  const base = planningUrl(companyId), money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
  const [data, setData] = useState<{ dailyMinor: number; periods: Period[] } | null>(null), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [percent, setPercent] = useState("50"), [start, setStart] = useState(""), [end, setEnd] = useState(""), [agree, setAgree] = useState(false), [busy, setBusy] = useState(false), [stuck, setStuck] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    call<{ dailyMinor: number; periods: Period[] }>(`${base}&view=boosts&level=${level}&id=${id}`, { signal: abort.signal }).then(setData).catch(e => { if (!abort.signal.aborted) setError(text(e)); });
    return () => abort.abort();
  }, [base, level, id]);
  const pct = Number(percent), total = data ? data.dailyMinor + Math.round(data.dailyMinor * pct / 100) : 0, valid = Number.isInteger(pct) && pct >= 10 && pct <= 700 && Boolean(start && end);
  const when = (v: string | null) => v ? new Date(v).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—";
  const change = (f: (v: string) => void) => (e: { target: { value: string } }) => { f(e.target.value); setAgree(false); };
  async function run() {
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "boost", level, id, percent: pct, start: brasiliaIso(start), end: brasiliaIso(end), approvedTotalMinor: total, confirm: true }) });
      const d = await r.json(); if (!r.ok) { if (d.uncertain) setStuck(true); throw Error(d.error || "Não foi possível programar."); }
      setData(d); setNotice("Aumento programado na Meta."); setStart(""); setEnd(""); setAgree(false);
    } catch (e) { setError(text(e)); setAgree(false); } finally { setBusy(false); }
  }
  return <div className="space-y-2 rounded-xl border border-slate-200 p-3"><p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"><CalendarPlus size={14} className="text-blue-600"/>Aumento em datas fortes</p>
    <p className="text-[11px] text-slate-500">Black Friday, feriados, lançamentos: a Meta gasta mais no período e volta sozinha ao orçamento normal.</p>
    {!data && !error && <p className="flex items-center gap-1.5 text-xs text-slate-500"><Loader2 size={12} className="animate-spin"/>Consultando a Meta…</p>}
    {data && data.periods.length > 0 && <ul className="space-y-1 text-xs">{data.periods.map(p => <li key={p.id} className="rounded-lg bg-slate-50 px-2 py-1.5 text-slate-700">{when(p.start)} até {when(p.end)}{p.type === "ABSOLUTE" ? <> · <b>+{money(p.value / 100)}</b> por dia</> : " · aumento em porcentagem criado na Meta"}</li>)}</ul>}
    {data && data.dailyMinor > 0 && !stuck && <>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs text-slate-600">Aumentar (%)<input type="number" min={10} max={700} step={1} className={adInput} value={percent} onChange={change(setPercent)}/></label>
        <label className="text-xs text-slate-600">Começa<input type="datetime-local" step={900} className={adInput} value={start} onChange={change(setStart)}/></label>
        <label className="text-xs text-slate-600">Termina<input type="datetime-local" step={900} className={adInput} value={end} onChange={change(setEnd)}/></label></div>
      <p className="text-[11px] text-slate-500">Horário de Brasília, de 15 em 15 minutos, com pelo menos 3 horas.</p>
      {valid && <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-950"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>
        <span>Autorizo &quot;{name}&quot; a gastar até <b>{money(total / 100)} por dia</b> no período (hoje são {money(data.dailyMinor / 100)}). Entendi que depois de criado o cancelamento é só no Gerenciador da Meta.</span></label>}
      <button type="button" disabled={!valid || !agree || busy} onClick={() => void run()} className={small}>{busy && <Loader2 size={12} className="animate-spin"/>}Programar aumento</button></>}
    {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
  </div>;
}

/* ---------- Minimum and maximum spend, minimum return (edit) ---------- */
const amount = (v: string) => v.trim() === "" ? null : Number(v);
export function SpendLimitFields({ limits, currency, saving, onSave }: { limits: NonNullable<AdsManagerRow["spendLimits"]>; currency: string; saving: boolean; onSave: (min: number | null, max: number | null) => void }) {
  const [min, setMin] = useState(limits.min == null ? "" : String(limits.min)), [max, setMax] = useState(limits.max == null ? "" : String(limits.max));
  const low = amount(min), high = amount(max), money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n), per = limits.kind === "daily" ? "por dia" : "no total";
  const problem = [low, high].some(v => v !== null && !(v >= 1)) ? "Use valores a partir de 1." : low !== null && low > limits.budget ? "O mínimo não pode passar da verba da campanha." : low !== null && high !== null && low > high ? "O mínimo não pode ser maior que o máximo." : "";
  return <div className="space-y-2"><div className="grid grid-cols-2 gap-2">
    <label className="text-xs text-slate-600">Mínimo {per}<input type="number" min={1} step="0.01" placeholder="Sem mínimo" className={adInput} value={min} onChange={e => setMin(e.target.value)}/></label>
    <label className="text-xs text-slate-600">Máximo {per}<input type="number" min={1} step="0.01" placeholder="Sem máximo" className={adInput} value={max} onChange={e => setMax(e.target.value)}/></label></div>
    <p className="text-[11px] text-slate-500">A campanha tem {money(limits.budget)} {per}. A Meta tenta cumprir o mínimo, mas não garante.</p>
    {problem && <p className="text-xs text-rose-700">{problem}</p>}
    <button type="button" className={small} disabled={saving || Boolean(problem) || (low === limits.min && high === limits.max)} onClick={() => onSave(low, high)}>{saving && <Loader2 size={12} className="animate-spin"/>}Salvar limites</button></div>;
}
export function RoasFields({ current, required, saving, onSave }: { current: number | null; required: boolean; saving: boolean; onSave: (v: number | null) => void }) {
  const [value, setValue] = useState(current == null ? "" : String(current)), n = amount(value), ok = n === null ? !required : n >= 0.01 && n <= 1000;
  return <div className="space-y-2"><label className="block text-xs text-slate-600">Retorno mínimo sobre o gasto (ROAS)<input type="number" min={0.01} max={1000} step="0.1" placeholder={required ? "Ex.: 2" : "Sem mínimo"} className={adInput} value={value} onChange={e => setValue(e.target.value)}/></label>
    <p className="text-[11px] text-slate-500">{n && ok ? `A Meta busca pelo menos ${brl(n)} em vendas para cada R$ 1 gasto. ` : ""}Alto demais, o anúncio pode parar de aparecer.</p>
    <button type="button" className={small} disabled={saving || !ok || n === current} onClick={() => onSave(n)}>{saving && <Loader2 size={12} className="animate-spin"/>}Salvar retorno</button></div>;
}
