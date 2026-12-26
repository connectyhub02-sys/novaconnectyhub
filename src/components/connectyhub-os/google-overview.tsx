"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, CircleDashed, Clock3, Minus, RefreshCw, TriangleAlert } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Metric, Overview, ServiceState } from "@/lib/google/hub-overview";

export type HubPlace = { tab: "resumo" | "negocio" | "produtos" | "configurar"; part?: "contas" | "medicao" | "adsense" };
const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60";
const show = (value: number, kind: Metric["kind"]) => kind === "percent" ? `${(value * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : kind === "position" ? value ? `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}º` : "—" : value.toLocaleString("pt-BR", { notation: value >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 });
const day = (value: string) => value.split("-").reverse().slice(0, 2).join("/");
const places: Record<ServiceState["id"], HubPlace> = { analytics: { tab: "configurar", part: "contas" }, search: { tab: "configurar", part: "contas" }, ads: { tab: "configurar", part: "contas" }, tagmanager: { tab: "configurar", part: "medicao" }, adsense: { tab: "configurar", part: "adsense" }, merchant: { tab: "produtos" } };
const looks = { ok: { icon: CheckCircle2, tone: "text-emerald-700" }, waiting: { icon: Clock3, tone: "text-amber-700" }, action: { icon: TriangleAlert, tone: "text-rose-700" }, off: { icon: CircleDashed, tone: "text-slate-500" } };

function Tile({ metric: m, days }: { metric: Metric; days: number }) {
  // From few numbers a percentage says nothing, so the previous value is shown instead.
  const change = m.kind !== "position" && m.previous >= (m.kind === "number" ? 10 : 0.0001) ? (m.value - m.previous) / m.previous * 100 : null, better = (change ?? 0) > 0;
  const moved = m.kind === "position" && m.previous && m.value ? m.value - m.previous : 0;
  const flat = moved ? false : change === null || Math.abs(change) < 1, up = moved ? moved < 0 : better, Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return <div className={card}><p className="text-sm text-slate-600">{m.label}</p><p className="mt-1 text-2xl font-semibold text-slate-900">{show(m.value, m.kind)}</p>
    <p className="mt-1 flex items-center gap-1 text-xs text-slate-600"><Icon aria-hidden size={14} className={flat ? "text-slate-400" : up ? "text-emerald-700" : "text-rose-700"} />{change === null ? `antes: ${show(m.previous, m.kind)}` : flat ? "igual aos" : `${Math.abs(change).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% ${change > 0 ? "a mais" : "a menos"} que nos`}{change !== null && ` ${days} dias antes`}</p></div>;
}
function Chart({ title, note, rows, name, color }: { title: string; note: string; rows: { day: string; value: number }[]; name: string; color: string }) {
  const [table, setTable] = useState(false), id = `g-${color.slice(1)}`;
  return <section className={card}><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold text-slate-900">{title}</h2><p className="text-sm text-slate-600">{note}</p></div><button type="button" className="text-sm font-semibold text-blue-700 hover:underline" onClick={() => setTable(v => !v)}>{table ? "Ver gráfico" : "Ver números"}</button></div>
    {table ? <ul className="mt-4 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-4 lg:grid-cols-7">{rows.map(r => <li key={r.day} className="flex justify-between border-b border-slate-100 py-1.5"><span className="text-slate-600">{day(r.day)}</span><b className="tabular-nums text-slate-900">{r.value.toLocaleString("pt-BR")}</b></li>)}</ul>
      : <div className="mt-4 h-60"><ResponsiveContainer width="100%" height="100%"><AreaChart data={rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.18} /><stop offset="100%" stopColor={color} stopOpacity={0.02} /></linearGradient></defs>
        <CartesianGrid stroke="var(--ch-chart-grid)" vertical={false} /><XAxis dataKey="day" tickFormatter={day} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={28} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={48} />
        <Tooltip labelFormatter={v => day(String(v))} formatter={v => [Number(v).toLocaleString("pt-BR"), name]} /><Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
      </AreaChart></ResponsiveContainer></div>}
  </section>;
}
function Bars({ title, note, rows, color, empty }: { title: string; note: string; rows: { name: string; count: number }[]; color: string; empty: string }) {
  const list = rows.filter(r => r.count > 0), max = Math.max(1, ...list.map(r => r.count));
  return <section className={card}><h2 className="font-semibold text-slate-900">{title}</h2><p className="text-sm text-slate-600">{note}</p>
    {list.length ? <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3">{list.map(r => <li key={r.name} className="min-w-0 text-sm"><div className="flex justify-between gap-3"><span className="min-w-0 truncate text-slate-800" title={r.name}>{r.name}</span><b className="shrink-0 tabular-nums text-slate-900">{r.count.toLocaleString("pt-BR")}</b></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${r.count / max * 100}%`, background: color }} /></div></li>)}</ul> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{empty}</p>}
  </section>;
}
const Note = ({ children, action }: { children: ReactNode; action: () => void }) => <div className={`${card} flex flex-wrap items-center gap-3`}><p className="min-w-0 flex-1 text-sm text-slate-700">{children}</p><button type="button" className={`${button} bg-blue-700`} onClick={action}>Configurar</button></div>;

export function GoogleOverview({ companyId, base, onGo }: { companyId: string; base: string; onGo: (place: HubPlace) => void }) {
  const [days, setDays] = useState(28), [again, setAgain] = useState(0), [data, setData] = useState<Overview | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(true);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/dashboard/integrations/google/overview?companyId=${encodeURIComponent(companyId)}&days=${days}`, { cache: "no-store", signal: ctrl.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d as Overview; })
      .then(d => { if (!ctrl.signal.aborted) { setData(d); setError(""); } }).catch(e => { if (!ctrl.signal.aborted) setError(e instanceof Error && e.message ? e.message : "O Google não respondeu agora."); }).finally(() => { if (!ctrl.signal.aborted) setBusy(false); });
    return () => ctrl.abort();
  }, [companyId, days, again]);
  const settings = () => onGo({ tab: "configurar", part: "contas" });
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-2">{[7, 28, 90].map(n => <button key={n} type="button" aria-pressed={days === n} disabled={busy} className={`${button} ${days === n ? "bg-blue-700" : "bg-slate-500"}`} onClick={() => { if (n !== days) { setBusy(true); setDays(n); } }}>{n} dias</button>)}
      <button type="button" className={`${button} bg-emerald-700`} disabled={busy} onClick={() => { setBusy(true); setAgain(v => v + 1); }}><RefreshCw size={16} className={busy ? "animate-spin" : ""} />Atualizar</button>
      {data?.visits?.now != null && <span className="ml-auto flex items-center gap-2 text-sm text-slate-700"><i aria-hidden className="h-2.5 w-2.5 rounded-full bg-emerald-600" />{data.visits.now} {data.visits.now === 1 ? "pessoa" : "pessoas"} agora</span>}</div>
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
    {!data && busy && <p role="status" className="text-sm text-slate-600">Buscando os números no Google…</p>}
    {data && <div className={`space-y-5 ${busy ? "opacity-60" : ""}`} aria-busy={busy}>
      {data.visits ? <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{data.visits.metrics.map(m => <Tile key={m.key} metric={m} days={data.days} />)}</div>
        <Chart title="Visitas por dia" note={`Últimos ${data.days} dias, até ontem.`} name="Visitas" color="#257de0" rows={data.visits.daily.map(d => ({ day: d.day, value: d.visits }))} />
        <div className="grid gap-5 lg:grid-cols-2"><Bars title="De onde vieram" note="Visitas por caminho." color="#257de0" rows={data.visits.channels} empty="Ainda não houve visitas neste período." /><Bars title="Páginas mais vistas" note="Vezes que cada página foi aberta." color="#257de0" rows={data.visits.pages} empty="Ainda não houve visitas neste período." /></div></>
        : <Note action={settings}>{data.visitsNote}</Note>}
      {data.search ? <><h2 className="pt-2 text-lg font-semibold">Na busca do Google</h2><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{data.search.metrics.map(m => <Tile key={m.key} metric={m} days={data.days} />)}</div>
        <Chart title="Cliques vindos da busca" note={`Últimos ${data.days} dias, até ${day(data.search.until)}. O Google fecha estes números com três dias de atraso.`} name="Cliques" color="#00875f" rows={data.search.daily.map(d => ({ day: d.day, value: d.clicks }))} />
        <div className="grid gap-5 lg:grid-cols-2"><Bars title="O que as pessoas pesquisaram" note="Cliques por pesquisa." color="#00875f" rows={data.search.queries} empty="Nenhuma pesquisa trouxe clique ainda, ou o Google escondeu por serem poucas pessoas." /><Bars title="Páginas que a busca trouxe" note="Cliques por página." color="#00875f" rows={data.search.pages} empty="Nenhuma página recebeu clique da busca ainda." /></div></>
        : <Note action={settings}>{data.searchNote}</Note>}
      <h2 className="pt-2 text-lg font-semibold">Seus serviços do Google</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.services.map(s => { const look = looks[s.state], Icon = look.icon; return <li key={s.id} className={`${card} flex flex-col`}><p className="text-sm text-slate-600">{s.label}</p><p className="mt-1 flex items-start gap-2 font-semibold text-slate-900"><Icon aria-hidden size={18} className={`mt-0.5 shrink-0 ${look.tone}`} />{s.title}</p><p className="mt-1 flex-1 break-words text-sm text-slate-600">{s.detail}</p><button type="button" className="mt-3 self-start text-sm font-semibold text-blue-700 hover:underline" onClick={() => onGo(places[s.id])}>{s.state === "ok" ? "Ver configuração" : "Configurar"}</button></li>; })}</ul>
      <nav className="flex flex-wrap gap-2" aria-label="Relatórios completos"><Link className={`${button} bg-blue-700`} href={`${base}/analytics`}>Relatório de visitas</Link><Link className={`${button} bg-emerald-700`} href={`${base}/seo`}>Relatório da busca</Link><Link className={`${button} bg-orange-700`} href={`${base}/trafego/google-ads`}>Google Ads</Link></nav>
    </div>}
  </div>;
}
