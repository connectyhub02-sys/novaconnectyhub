"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Bot, CheckCircle2, ClipboardPaste, Copy, FileSearch, LayoutDashboard, ListChecks, MessageCircleQuestion, Plus, RefreshCw, XCircle } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { engines, promptText, type Engine } from "@/lib/ai-presence/model";
import type { AiPresence } from "@/lib/ai-presence/store";
import { PanelTabs } from "./panel-tabs";

// One fixed colour per AI, whatever is on screen.
const colors: Record<Engine, string> = { chatgpt: "#257de0", codex: "#f47230", claude: "#00b894", gemini: "#f2a600", perplexity: "#ee7fac", copilot: "#008a17" };
const day = (value: string) => value.slice(0, 10).split("-").reverse().slice(0, 2).join("/");
const moment = (value: string | null) => value ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "Ainda não passou";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50";
const field = "mt-1 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

function Card({ title, note, action, children }: { title: string; note?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-base font-semibold text-slate-900">{title}</h2>{note && <p className="mt-0.5 text-sm text-slate-500">{note}</p>}</div>{action}</div>
    <div className="mt-4">{children}</div>
  </section>;
}
const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{children}</p>;

/** Ten at a time, as in the rest of the panel. */
function Paged<T>({ items, children }: { items: T[]; children: (visible: T[]) => ReactNode }) {
  const [page, setPage] = useState(0), last = Math.max(0, Math.ceil(items.length / 10) - 1), now = Math.min(page, last);
  return <>{children(items.slice(now * 10, now * 10 + 10))}{last > 0 && <div className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-600">
    <button type="button" className={`${button} bg-blue-700`} disabled={!now} onClick={() => setPage(now - 1)}>Anterior</button><span>{now + 1} de {last + 1}</span>
    <button type="button" className={`${button} bg-blue-700`} disabled={now === last} onClick={() => setPage(now + 1)}>Próxima</button></div>}</>;
}

function Bars({ rows, unit }: { rows: { name: string; count: number }[]; unit: (n: number) => string }) {
  const max = Math.max(1, ...rows.map(r => r.count));
  return <ul className="grid gap-2.5">{rows.map(r => <li key={r.name} className="text-sm"><div className="flex justify-between gap-3"><span className="min-w-0 truncate font-medium text-slate-800">{r.name}</span><span className="shrink-0 text-slate-500">{unit(r.count)}</span></div>
    <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-600" style={{ width: `${r.count / max * 100}%` }} /></div></li>)}</ul>;
}

export function AiPresenceConsole({ data }: { data: AiPresence }) {
  const router = useRouter(), { summary: s } = data;
  const [tab, setTab] = useState("resumo"), [busy, setBusy] = useState(""), [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [engine, setEngine] = useState<Engine>("chatgpt"), [text, setText] = useState(""), [question, setQuestion] = useState(s.questions[0].key);
  const [varied, setVaried] = useState(false), [idea, setIdea] = useState({ title: "", detail: "" });
  async function send(name: string, body: object, done: (r: Record<string, number>) => string) {
    setBusy(name); setNotice(null);
    try {
      const response = await fetch("/api/admin/presenca-ias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      setNotice({ ok: true, text: done(result) }); router.refresh(); return true;
    } catch (error) { setNotice({ ok: false, text: error instanceof Error && error.message ? error.message : "Não foi possível concluir agora." }); return false; }
    finally { setBusy(""); }
  }
  const measured = s.engines.filter(e => e.share !== null), list = varied ? s.varied.questions : s.questions, chosen = list.find(q => q.key === question) ?? list.at(0);
  const onGoogle = data.pages.filter(p => p.verdict === "PASS").length, visits = data.visits.reduce((n, v) => n + v.people, 0);
  const tile = (label: string, value: string, note: string) => <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-500">{note}</p></div>;

  return <div className="grid min-w-0 gap-4">
    <PanelTabs label="Presença nas IAs" value={tab} onChange={value => { setTab(value); setNotice(null); }} items={[
      { id: "resumo", label: "Resumo", icon: LayoutDashboard }, { id: "perguntas", label: "Perguntas", icon: MessageCircleQuestion },
      { id: "visitas", label: "Visitas e robôs", icon: Bot }, { id: "paginas", label: "Páginas no Google", icon: FileSearch },
      { id: "melhorias", label: "Melhorias", icon: ListChecks }, { id: "colar", label: "Colar respostas", icon: ClipboardPaste }]} />
    {notice && <p role={notice.ok ? "status" : "alert"} className={`rounded-xl p-4 text-sm ${notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>{notice.text}</p>}

    {tab === "resumo" && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tile("A ConnectyHub aparece em", s.share === null ? "Sem medição" : `${s.share}%`, s.total ? `${s.hits} de ${s.total} respostas mais recentes` : "Faça a primeira rodada de perguntas")}
        {tile("Quem mais aparece", s.rivals[0]?.name ?? "—", s.rivals[0] ? `em ${s.rivals[0].count} de ${s.total} respostas` : "Sem respostas ainda")}
        {tile("Visitas vindas de IAs", String(visits), "pessoas nos últimos 30 dias")}
        {tile("Páginas no Google", data.pages.length ? `${onGoogle} de ${data.pages.length}` : "Sem conferir", data.pages.length ? `conferido em ${moment(data.pages[0].checked_at)}` : "Confira na aba Páginas no Google")}
      </div>
      <Card title="Por IA" note="Em quantas das 10 perguntas cada IA citou a ConnectyHub na última rodada.">
        {measured.length ? <ul className="grid gap-3 sm:grid-cols-2">{measured.map(e => <li key={e.engine} className="rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2 font-semibold text-slate-900"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: colors[e.engine] }} />{engines[e.engine]}</span><span className="text-slate-600">{e.hits} de {e.total}</span></div>
          <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${e.share}%`, background: colors[e.engine] }} /></div>
          <p className="mt-2 text-xs text-slate-500">{day(e.day!)}{e.change !== null && ` · ${e.change > 0 ? "subiu" : e.change < 0 ? "caiu" : "igual"}${e.change ? ` ${Math.abs(e.change)} pontos` : ""} desde o começo`}{!e.anonymous && " · feita pela nossa conta: a IA podia saber quem somos"}</p></li>)}</ul>
          : <Empty>Nenhuma IA foi medida ainda.</Empty>}
      </Card>
      <Card title="Evolução" note="Parte das respostas que cita a ConnectyHub, por rodada.">
        {s.evolution.length > 1 ? <><div className="h-56"><ResponsiveContainer width="100%" height="100%"><LineChart data={s.evolution.map(e => ({ ...e, label: day(e.day) }))} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--ch-chart-grid)" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} /><YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(value, name) => [`${value}%`, engines[name as Engine]]} />{measured.map(e => <Line key={e.engine} dataKey={e.engine} stroke={colors[e.engine]} strokeWidth={2} dot={{ r: 4 }} connectNulls isAnimationActive={false} />)}
        </LineChart></ResponsiveContainer></div><ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">{measured.map(e => <li key={e.engine} className="flex items-center gap-1.5"><i aria-hidden className="h-2 w-2 rounded-full" style={{ background: colors[e.engine] }} />{engines[e.engine]}</li>)}</ul></>
          : <Empty>O gráfico aparece a partir da segunda rodada. {s.evolution.length ? `A primeira, de ${day(s.evolution[0].day)}, é o nosso ponto de partida.` : ""}</Empty>}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Quem aparece" note="Empresas citadas nas respostas mais recentes.">{s.rivals.length ? <Paged items={s.rivals}>{v => <Bars rows={v} unit={n => `${n} ${n === 1 ? "resposta" : "respostas"}`} />}</Paged> : <Empty>Sem respostas ainda.</Empty>}</Card>
        <Card title="De onde as IAs tiram a resposta" note="Sites que elas informaram ter consultado.">{s.hosts.length ? <Paged items={s.hosts}>{v => <Bars rows={v.map(h => ({ name: h.host, count: h.count }))} unit={n => `${n} ${n === 1 ? "vez" : "vezes"}`} />}</Paged> : <Empty>Sem sites informados ainda.</Empty>}</Card>
      </div>
    </>}

    {tab === "perguntas" && <Card title={varied ? "Perguntas variadas" : "As 10 perguntas fixas"} note={varied ? `Outros jeitos de um cliente perguntar. Cinco novas a cada rodada, fora da nota. Aparecemos em ${s.varied.hits} de ${s.varied.total} respostas.` : "São sempre as mesmas, para a comparação ser justa. Nenhuma cita a ConnectyHub."}>
      <div className="mb-4 flex flex-wrap gap-2">{[["Fixas", false], ["Variadas", true]].map(([label, value]) => <button key={String(label)} type="button" aria-pressed={varied === value} className={`${button} ${varied === value ? "bg-blue-700" : "bg-slate-500"}`} onClick={() => { setVaried(Boolean(value)); setQuestion(""); }}>{label}</button>)}</div>
      <label className="block text-sm">Pergunta<select className={field} value={chosen?.key ?? ""} onChange={e => setQuestion(e.target.value)}>{list.map((q, i) => <option key={q.key} value={q.key}>{i + 1}. {q.text}</option>)}</select></label>
      <div className="mt-4 grid gap-3">{chosen?.answers.length ? chosen.answers.map(a => <article key={a.id} className="min-w-0 rounded-xl border border-slate-200 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-slate-900">{engines[a.engine]} · {day(a.round_day)}</h3>
          <span className={`inline-flex items-center gap-1.5 font-medium ${a.mentioned ? "text-emerald-700" : "text-rose-700"}`}>{a.mentioned ? <CheckCircle2 size={16} /> : <XCircle size={16} />}{a.mentioned ? a.position ? `ConnectyHub em ${a.position}º` : "ConnectyHub citada" : "Não aparecemos"}</span></div>
        {a.companies.length > 0 && <ol className="mt-3 grid gap-1.5">{a.companies.map((c, i) => <li key={`${i}-${c.name}`} className="text-slate-700"><b className="text-slate-900">{i + 1}. {c.name}</b>{c.reason && ` — ${c.reason}`}</li>)}</ol>}
        <p className="mt-3 whitespace-pre-wrap break-words text-slate-600">{a.answer}</p>
        {a.sources.length > 0 && <ul className="mt-3 grid gap-1 text-xs">{a.sources.map(u => <li key={u} className="min-w-0 truncate"><a className="ch-link" href={u} target="_blank" rel="noreferrer nofollow">{u}</a></li>)}</ul>}
      </article>) : <Empty>{varied ? "As perguntas variadas entram na próxima rodada do Max." : "Nenhuma IA respondeu a esta pergunta ainda."}</Empty>}</div>
    </Card>}

    {tab === "visitas" && <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Pessoas que vieram de uma IA" note="Últimos 30 dias, no site da ConnectyHub.">{data.visits.length ? <ul className="divide-y divide-slate-100">{data.visits.map(v => <li key={v.origin} className="py-3 text-sm"><div className="flex justify-between gap-3"><b>{v.origin}</b><span>{v.people} {v.people === 1 ? "pessoa" : "pessoas"} · {v.leads} {v.leads === 1 ? "contato" : "contatos"}</span></div>{v.pages.length > 0 && <p className="mt-1 break-words text-xs text-slate-500">Entraram por {v.pages.join(", ")}</p>}</li>)}</ul> : <Empty>Ninguém chegou por uma IA nos últimos 30 dias. Algumas IAs não informam a origem, então o número real pode ser um pouco maior.</Empty>}</Card>
      <Card title="Robôs que leram o site" note="Últimos 30 dias. Contamos pelo nome que o robô informa.">{data.robots.length ? <ul className="divide-y divide-slate-100">{data.robots.map(r => <li key={r.bot} className="py-3 text-sm"><div className="flex justify-between gap-3"><b>{r.bot}</b><span>{r.hits} {r.hits === 1 ? "leitura" : "leituras"} · {r.pages} {r.pages === 1 ? "página" : "páginas"}</span></div><p className="mt-1 break-words text-xs text-slate-500">Última em {moment(r.lastAt)} · {r.top.join(", ")}</p></li>)}</ul> : <Empty>A contagem começou agora. Os primeiros robôs aparecem aqui nas próximas horas.</Empty>}</Card>
    </div>}

    {tab === "paginas" && <Card title="Páginas no Google" note="O Gemini e as respostas de IA do Google usam as páginas que o Google conhece." action={<button type="button" className={`${button} bg-blue-700`} disabled={Boolean(busy)} onClick={() => send("paginas", { action: "pages" }, r => `${r.checked} páginas conferidas${r.missed ? `; ${r.missed} o Google não respondeu` : ""}.`)}><RefreshCw size={16} />{busy === "paginas" ? "Conferindo…" : "Conferir agora"}</button>}>
      {data.pages.length ? <Paged items={data.pages}>{v => <ul className="divide-y divide-slate-100">{v.map(p => <li key={p.url} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm"><a className="ch-link min-w-0 break-all" href={p.url} target="_blank" rel="noreferrer">{new URL(p.url).pathname}</a>
        <span className={`inline-flex items-center gap-1.5 font-medium ${p.verdict === "PASS" ? "text-emerald-700" : "text-amber-700"}`}>{p.verdict === "PASS" ? <CheckCircle2 size={16} /> : <XCircle size={16} />}{p.verdict === "PASS" ? "No Google" : p.coverage ?? "Fora do Google"}</span><span className="w-full text-xs text-slate-500">Última visita do Google: {moment(p.last_crawl)}</span></li>)}</ul>}</Paged> : <Empty>Clique em Conferir agora para ver a situação de cada página pública.</Empty>}
    </Card>}

    {tab === "melhorias" && <><Card title="Nova melhoria" note="O que vamos fazer para aparecer mais. O antes e o depois são calculados sozinhos.">
      <form className="grid gap-3" onSubmit={async e => { e.preventDefault(); if (await send("nova", { action: "improvement", ...idea }, () => "Melhoria guardada.")) setIdea({ title: "", detail: "" }); }}>
        <label className="text-sm">Melhoria<input required minLength={3} maxLength={160} className={field} value={idea.title} onChange={e => setIdea({ ...idea, title: e.target.value })} /></label>
        <label className="text-sm">Detalhes (opcional)<textarea maxLength={1000} rows={2} className={field} value={idea.detail} onChange={e => setIdea({ ...idea, detail: e.target.value })} /></label>
        <button className={`${button} bg-emerald-700 sm:w-fit`} disabled={Boolean(busy)}><Plus size={16} />{busy === "nova" ? "Guardando…" : "Adicionar melhoria"}</button>
      </form></Card>
      <Card title="Lista de melhorias">{s.improvements.length ? <Paged items={s.improvements}>{v => <ul className="divide-y divide-slate-100">{v.map(i => <li key={i.id} className="grid gap-3 py-4 text-sm sm:grid-cols-[1fr_auto] sm:items-start"><div className="min-w-0"><p className="font-semibold text-slate-900">{i.title}</p>{i.detail && <p className="mt-1 text-slate-600">{i.detail}</p>}
        {i.status === "done" && <p className="mt-2 text-xs text-slate-600">Pronta em {day(i.done_on!)} · antes {i.before === null ? "sem medição" : `${i.before}%`} · depois {i.after === null ? "aguardando a próxima rodada" : `${i.after}%`}</p>}</div>
        <div className="flex flex-wrap gap-2">{i.status === "todo" && <button type="button" className={`${button} bg-blue-700`} disabled={Boolean(busy)} onClick={() => send(i.id, { action: "status", id: i.id, status: "doing" }, () => "Melhoria em andamento.")}>Começar</button>}
          {i.status !== "done" ? <button type="button" className={`${button} bg-emerald-700`} disabled={Boolean(busy)} onClick={() => send(i.id, { action: "status", id: i.id, status: "done" }, () => "Melhoria concluída.")}>Concluir</button>
            : <button type="button" className={`${button} bg-blue-700`} disabled={Boolean(busy)} onClick={() => send(i.id, { action: "status", id: i.id, status: "doing" }, () => "Melhoria reaberta.")}>Reabrir</button>}</div></li>)}</ul>}</Paged> : <Empty>Nenhuma melhoria anotada ainda.</Empty>}</Card></>}

    {tab === "colar" && <Card title="Colar respostas de uma IA" note="Para medir uma IA que o Max ainda não consulta, como o site do ChatGPT ou a Perplexity.">
      <ol className="grid gap-4 text-sm text-slate-700">
        <li><b>1.</b> Copie as perguntas e cole em uma conversa nova (de preferência temporária) da IA.<div className="mt-2"><button type="button" className={`${button} bg-blue-700`} onClick={() => navigator.clipboard.writeText(promptText()).then(() => setNotice({ ok: true, text: "Perguntas copiadas." }), () => setNotice({ ok: false, text: "O navegador não deixou copiar. Tente de novo." }))}><Copy size={16} />Copiar as 10 perguntas</button></div></li>
        <li><label><b>2.</b> Escolha qual IA respondeu.<select className={field} value={engine} onChange={e => setEngine(e.target.value as Engine)}>{Object.entries(engines).filter(([id]) => id !== "codex").map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label></li>
        <li><label><b>3.</b> Cole a resposta inteira.<textarea rows={10} maxLength={200000} className={field} value={text} onChange={e => setText(e.target.value)} /></label>
          <button type="button" className={`${button} mt-3 bg-emerald-700`} disabled={Boolean(busy) || text.trim().length < 40} onClick={async () => { if (await send("colar", { action: "report", engine, text }, r => `${r.saved} de 10 respostas guardadas. A ConnectyHub apareceu em ${r.mentioned}.`)) setText(""); }}><ClipboardPaste size={16} />{busy === "colar" ? "Guardando…" : "Guardar respostas"}</button></li>
      </ol>
    </Card>}
  </div>;
}
