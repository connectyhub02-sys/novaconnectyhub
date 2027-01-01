"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bot, ChartColumn, CircleDashed, Eye, Headset, Inbox, MessageCircle, MessagesSquare, Send, Smile, UserPlus, Users, Zap, type LucideIcon } from "lucide-react";
import { attendanceLabel } from "@/lib/client-os/attendance-channels";
import { changeOf, type AttendancePerformance } from "@/lib/client-os/attendance-performance-model";
import { performancePeriods } from "@/lib/social/performance-model";
import { Change, Empty, Panel, RoutinesPanel, StoriesPanel, Tip, WhatsappPanel } from "./social-performance";

const aiColor = "#2563eb", personColor = "#ea580c", ink = "#475569";
const full = (value: number) => value.toLocaleString("pt-BR");
const share = (value: number, of: number) => of ? `${Math.round(value / of * 100)}%` : "";

function Card({ icon: Icon, color, name, value, change = null, hint }: { icon: LucideIcon; color: string; name: string; value: number; change?: number | null; hint?: string }) {
  return <div className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="flex items-center gap-1.5 text-xs text-slate-600"><Icon size={14} strokeWidth={2.25} aria-hidden className="shrink-0" style={{ color }} /><span className="leading-4">{name}</span></span><span className="mt-auto flex items-baseline justify-between gap-1 pt-0.5"><b className="text-lg font-semibold leading-6 tabular-nums text-slate-900">{full(value)}</b><Change value={change} /></span>{hint && <span className="block truncate text-xs text-slate-500" title={hint}>{hint}</span>}</div>;
}

export function AttendancePerformanceView({ data, shell, busy = false, onPeriod }: { data: AttendancePerformance; shell: "client" | "admin"; busy?: boolean; onPeriod: (days: number) => void }) {
  const now = data.current, before = data.previous, auto = data.automations, byMonth = now.days.length > 1 && now.days.every(day => day.date.endsWith("-01"));
  const chart = now.days.map(day => ({ ...day, label: byMonth ? `${day.date.slice(5, 7)}/${day.date.slice(2, 4)}` : `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}`, title: byMonth ? `${day.date.slice(5, 7)}/${day.date.slice(0, 4)}` : `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}` }));
  const channels = [...Object.entries(now.channels).reduce((sum, [channel, value]) => sum.set(attendanceLabel(channel), (sum.get(attendanceLabel(channel)) ?? 0) + value), new Map<string, number>())].sort((a, b) => b[1] - a[1]), most = Math.max(1, ...channels.map(item => item[1]));
  return <div className={`space-y-3 ${busy ? "opacity-60" : ""}`} aria-busy={busy}>
    <div className="flex flex-wrap items-center gap-2"><h1 className="text-base font-semibold text-slate-900">Desempenho do atendimento</h1><div role="group" aria-label="Período" className="flex flex-wrap gap-1 sm:ml-auto">{performancePeriods.map(period => <button key={period.days} type="button" className="ch-mini max-sm:!px-2.5" aria-pressed={(data.all ? 0 : data.days) === period.days} onClick={() => onPeriod(period.days)}>{period.days ? period.label : "Tudo"}</button>)}</div></div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Card icon={UserPlus} color="#059669" name="Leads captados" value={now.leads} change={changeOf(now.leads, before?.leads)} hint="contatos novos" />
      <Card icon={Bot} color={aiColor} name="Atendidos pela IA" value={now.byAi} change={changeOf(now.byAi, before?.byAi)} hint={now.talks ? `${share(now.byAi, now.talks)} das conversas` : undefined} />
      <Card icon={Headset} color={personColor} name="Atendidos pela equipe" value={now.byPerson} change={changeOf(now.byPerson, before?.byPerson)} hint={now.talks ? `${share(now.byPerson, now.talks)} das conversas` : undefined} />
      <Card icon={Send} color="#7c3aed" name="Mensagens enviadas" value={now.sentAi + now.sentPerson} change={changeOf(now.sentAi + now.sentPerson, before && before.sentAi + before.sentPerson)} hint={`${full(now.sentAi)} IA · ${full(now.sentPerson)} equipe`} />
      <Card icon={Inbox} color="#0891b2" name="Mensagens recebidas" value={now.received} change={changeOf(now.received, before?.received)} />
      <Card icon={MessagesSquare} color="#c026d3" name="Conversas" value={now.talks} change={changeOf(now.talks, before?.talks)} hint="pessoas que escreveram" />
      <Card icon={MessageCircle} color="#d97706" name="Sem resposta" value={now.unanswered} hint={now.talks ? `${share(now.unanswered, now.talks)} das conversas` : undefined} />
      <Card icon={Users} color="#be185d" name="Chamados dos grupos" value={auto.invited} hint="levados para o privado" />
    </div>
    <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel icon={[ChartColumn, "#2563eb"]} title="Atendimentos por dia" hint={<span className="inline-flex gap-3">{([["IA", aiColor], ["Equipe", personColor]] as const).map(([name, color]) => <span key={name} className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: color }} />{name}</span>)}</span>}>
        {!now.byAi && !now.byPerson ? <Empty>Nenhum atendimento neste período.</Empty> : <div className="h-52" role="img" aria-label={`Atendimentos ${byMonth ? "por mês" : "por dia"}: ${full(now.byAi)} pela IA e ${full(now.byPerson)} pela equipe`}><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{ top: 6, right: 6, left: 0, bottom: 0 }} barGap={2} maxBarSize={22}>
          <CartesianGrid vertical={false} stroke="#eef2f7" /><XAxis dataKey="label" tick={{ fontSize: 11, fill: ink }} tickLine={false} axisLine={false} minTickGap={24} /><YAxis width={34} tick={{ fontSize: 11, fill: ink }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip content={<Tip names={{ ai: "IA", person: "Equipe" }} />} cursor={{ fill: "#f1f5f9" }} /><Bar dataKey="ai" fill={aiColor} radius={[4, 4, 0, 0]} isAnimationActive={false} /><Bar dataKey="person" fill={personColor} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>}
        <p className="mt-1 text-xs text-slate-500">A mesma conversa pode contar nos dois quando a IA e a equipe responderam.</p>
      </Panel>
      <Panel icon={[UserPlus, "#059669"]} title="De onde vieram os leads">{channels.length ? <ul className="space-y-2.5">{channels.slice(0, 8).map(([channel, value]) => <li key={channel} className="text-xs"><span className="flex justify-between gap-2"><span className="truncate text-slate-700">{channel}</span><b className="tabular-nums text-slate-900">{full(value)}</b></span><span className="mt-1 block h-1.5 overflow-hidden rounded-sm" style={{ background: "#eef2f7" }}><span className="block h-full rounded-sm" style={{ width: `${value / most * 100}%`, background: aiColor }} /></span></li>)}</ul> : <Empty>Nenhum lead novo neste período.</Empty>}</Panel>
    </div>
    <section id="automacoes" className="scroll-mt-4 space-y-3 pt-2"><div className="flex flex-wrap items-center gap-2"><h2 className="inline-flex items-center gap-1.5 text-base font-semibold text-slate-900"><Zap size={17} color="#d97706" fill="#fbbf24" aria-hidden />Automações em grupos, canais e Status</h2><Link href={`${shell === "admin" ? "/admin/whatsapp" : "/dashboard"}/atendimento/grupos`} className="ch-mini ml-auto">Ver ao vivo</Link></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Card icon={Bot} color={aiColor} name="Respostas da IA nos grupos" value={auto.groupAnswers} change={changeOf(auto.groupAnswers, before?.groupAnswers)} /><Card icon={Eye} color="#0891b2" name="Status de leads vistos" value={auto.leadStatus.viewed} /><Card icon={Smile} color="#d97706" name="Reações em Status" value={auto.leadStatus.reacted} /><Card icon={CircleDashed} color="#c026d3" name="Status respondidos" value={auto.leadStatus.commented} /></div>
      <RoutinesPanel rows={auto.routines} all={data.all} />
      {auto.posts ? auto.posts.posts > 0 && <WhatsappPanel data={auto.posts} all={data.all} /> : <Empty>Não foi possível ler os grupos e canais agora.</Empty>}
      {auto.stories && auto.stories.networks.length > 0 && <StoriesPanel data={auto.stories} all={data.all} wanted="" />}
      <p className="text-xs text-slate-500">Aqui entram só as automações. O que você publica na hora fica em Redes sociais, Desempenho.</p>
    </section>
  </div>;
}

export function AttendancePerformanceDashboard({ shell }: { shell: "client" | "admin" }) {
  const [days, setDays] = useState(30), [data, setData] = useState<AttendancePerformance | null>(null), [error, setError] = useState(""), [round, setRound] = useState(0);
  useEffect(() => {
    const control = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/dashboard/attendance/performance?days=${days}`, { cache: "no-store", signal: control.signal }), body = await response.json();
        if (!response.ok) throw new Error(body.error || "Não foi possível abrir o desempenho agora.");
        if (!control.signal.aborted) { setData(body); setError(""); }
      } catch (caught) { if (!control.signal.aborted) setError(caught instanceof Error ? caught.message : "Não foi possível abrir o desempenho agora."); }
    })();
    return () => control.abort();
  }, [days, round]);
  const ready = Boolean(data);
  useEffect(() => { if (ready && window.location.hash === "#automacoes") document.getElementById("automacoes")?.scrollIntoView(); }, [ready]);
  if (!data) return error ? <div role="alert" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><span className="flex-1">{error}</span><button type="button" className="ch-mini" onClick={() => setRound(value => value + 1)}>Tentar de novo</button></div> : <p role="status" className="py-10 text-center text-sm text-slate-500">Abrindo o desempenho…</p>;
  return <>{error && <p role="alert" className="mb-2 text-sm text-amber-800">{error}</p>}<AttendancePerformanceView data={data} shell={shell} busy={(data.all ? 0 : data.days) !== days} onPeriod={setDays} /></>;
}
