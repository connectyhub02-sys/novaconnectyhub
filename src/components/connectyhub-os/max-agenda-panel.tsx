"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CalendarClock, Pause, Phone, PhoneIncoming, Play, Plus, Repeat, Video, X } from "lucide-react";
import type { MaxAgenda, MaxAgendaItem } from "@/lib/max-agenda";
import { PanelTabs } from "./panel-tabs";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50";
const field = "mt-1 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
const kinds: Record<string, { label: string; icon: typeof Bell }> = {
  remind: { label: "Lembrete", icon: Bell }, call: { label: "Ligar para", icon: Phone }, video: { label: "Chamada de vídeo com", icon: Video },
  expect: { label: "Esperar ligação de", icon: PhoneIncoming }, routine: { label: "Rotina", icon: Repeat },
};
const states: Record<string, string> = { pending: "Marcado", running: "Acontecendo", done: "Feito", failed: "Não deu certo", cancelled: "Cancelado", missed: "Perdido", paused: "Pausado" };
const repeats: Record<string, string> = { daily: "todo dia", weekdays: "dias úteis", weekly: "toda semana" };
const moment = (value: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const open = (i: MaxAgendaItem) => ["pending", "running", "paused"].includes(i.status);

export function MaxAgendaPanel() {
  const [data, setData] = useState<MaxAgenda | null>(null), [problem, setProblem] = useState(""), [busy, setBusy] = useState(""), [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [tab, setTab] = useState<"next" | "routines" | "past" | "new">("next"), [page, setPage] = useState(0), [moving, setMoving] = useState<{ id: string; at: string } | null>(null);
  const [draft, setDraft] = useState({ kind: "remind", at: "", contact: "", goal: "", repeat: "none" });
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/max-agenda", { cache: "no-store" }), result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData(result); setProblem("");
    } catch (error) { setProblem(error instanceof Error && error.message ? error.message : "Não foi possível ler agora."); }
  }, []);
  useEffect(() => { const first = setTimeout(load, 0), timer = setInterval(load, 30000); return () => { clearTimeout(first); clearInterval(timer); }; }, [load]);
  async function send(body: object) {
    setBusy("sim"); setNotice(null);
    try {
      const response = await fetch("/api/admin/max-agenda", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setNotice({ ok: true, text: result.applied ? "Pronto. Já está na agenda." : "Pedido enviado. O Max aplica em até dois minutos, se estiver aberto." }); await load(); return true;
    } catch (error) { setNotice({ ok: false, text: error instanceof Error && error.message ? error.message : "Não foi possível enviar agora." }); return false; }
    finally { setBusy(""); }
  }
  // The form is always in Brasília time, whatever the clock of the computer.
  const at = (value: string) => `${value}:00-03:00`;
  if (!data) return <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">{problem || "Carregando os compromissos do Max…"}</p>;
  if (!data.device) return <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Nenhum Max vinculado com acesso total.</p>;
  const lists = {
    next: data.items.filter(i => open(i) && i.kind !== "routine").sort((a, b) => a.at.localeCompare(b.at)),
    routines: data.items.filter(i => i.kind === "routine"), past: data.items.filter(i => !open(i) && i.kind !== "routine"), new: [],
  };
  const list: MaxAgendaItem[] = lists[tab], last = Math.max(0, Math.ceil(list.length / 10) - 1), now = Math.min(page, last);
  const waiting = data.orders.filter(o => o.state === "waiting"), refused = data.orders.find(o => o.state === "refused");
  return <section className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div><h2 className="text-base font-semibold text-slate-900">Compromissos do Max</h2>
      <p className="mt-0.5 text-sm text-slate-600">Lembretes, ligações combinadas e rotinas. Visto pela última vez {data.device.seenAt ? moment(data.device.seenAt) : "sem registro"}.</p></div>
    <PanelTabs variant="sub" label="Compromissos do Max" value={tab} onChange={value => { setTab(value); setPage(0); setNotice(null); setMoving(null); }} items={[
      { id: "next", label: "Próximos", icon: CalendarClock }, { id: "routines", label: "Rotinas", icon: Repeat }, { id: "past", label: "Anteriores", icon: Bell }, { id: "new", label: "Novo compromisso", icon: Plus }]} />
    {problem && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{problem}</p>}
    {notice && <p role={notice.ok ? "status" : "alert"} className={`rounded-xl p-4 text-sm ${notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>{notice.text}</p>}
    {waiting.length > 0 && <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">{waiting.length === 1 ? "1 pedido esperando" : `${waiting.length} pedidos esperando`} o Max.</p>}
    {refused?.error && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Último pedido recusado, {moment(refused.created_at)}: {refused.error}</p>}
    {tab === "new" ? <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => { e.preventDefault(); if (await send({ action: "add", ...draft, at: at(draft.at) })) setDraft({ ...draft, at: "", contact: "", goal: "" }); }}>
      <label className="text-sm">Tipo<select className={field} value={draft.kind} onChange={e => setDraft({ ...draft, kind: e.target.value, repeat: "none" })}><option value="remind">Lembrete para mim</option><option value="call">Ligar para alguém</option><option value="expect">Esperar uma ligação</option></select></label>
      <label className="text-sm">Data e hora de Brasília<input required type="datetime-local" className={field} value={draft.at} onChange={e => setDraft({ ...draft, at: e.target.value })} /></label>
      {draft.kind === "remind" ? <label className="text-sm">Repetir<select className={field} value={draft.repeat} onChange={e => setDraft({ ...draft, repeat: e.target.value })}><option value="none">Não repetir</option>{Object.entries(repeats).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        : <label className="text-sm">Nome ou telefone com DDD<input required maxLength={160} className={field} value={draft.contact} onChange={e => setDraft({ ...draft, contact: e.target.value })} /></label>}
      <label className="text-sm sm:col-span-2">Assunto<textarea required minLength={2} maxLength={500} rows={2} className={field} value={draft.goal} onChange={e => setDraft({ ...draft, goal: e.target.value })} /></label>
      <button className={`${button} bg-emerald-700 sm:w-fit`} disabled={Boolean(busy)}><Plus size={16} />{busy ? "Enviando…" : "Marcar com o Max"}</button>
    </form> : list.length ? <>
      <ul className="divide-y divide-slate-100">{list.slice(now * 10, now * 10 + 10).map(i => {
        const kind = kinds[i.kind] ?? kinds.remind;
        return <li key={i.id} className="grid gap-3 py-4 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex min-w-0 gap-3"><kind.icon size={20} className="mt-0.5 shrink-0 text-blue-700" aria-hidden /><div className="min-w-0">
            <p className="break-words font-semibold text-slate-900">{kind.label}{i.contact ? ` ${i.contact}` : ""}{i.goal ? `: ${i.goal}` : ""}</p>
            <p className="mt-0.5 text-slate-600">{i.status === "paused" ? "Pausado" : moment(i.at)}{i.repeat !== "none" ? ` · ${repeats[i.repeat] ?? i.repeat}` : ""} · {states[i.status] ?? i.status}</p>
            {i.result && <p className="mt-1 break-words text-xs text-slate-500">{i.result}</p>}
            {moving?.id === i.id && <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={async e => { e.preventDefault(); if (await send({ action: "reschedule", id: i.id, at: at(moving.at) })) setMoving(null); }}>
              <label className="text-sm">Novo horário<input required type="datetime-local" className={field} value={moving.at} onChange={e => setMoving({ id: i.id, at: e.target.value })} /></label>
              <button className={`${button} bg-emerald-700`} disabled={Boolean(busy)}>Confirmar</button></form>}
          </div></div>
          <div className="flex flex-wrap gap-2">
            {i.kind === "routine" ? <>
              <button type="button" className={`${button} bg-emerald-700`} disabled={Boolean(busy)} onClick={() => send({ action: "run", id: i.id })}><Play size={16} />Fazer agora</button>
              <button type="button" className={`${button} ${i.status === "paused" ? "bg-blue-700" : "bg-amber-700"}`} disabled={Boolean(busy)} onClick={() => send({ action: i.status === "paused" ? "resume" : "pause", id: i.id })}>{i.status === "paused" ? <Play size={16} /> : <Pause size={16} />}{i.status === "paused" ? "Retomar" : "Pausar"}</button>
            </> : i.status === "pending" && <>
              <button type="button" className={`${button} bg-blue-700`} disabled={Boolean(busy)} onClick={() => setMoving(moving?.id === i.id ? null : { id: i.id, at: "" })}><CalendarClock size={16} />Mudar horário</button>
              <button type="button" className={`${button} bg-rose-700`} disabled={Boolean(busy)} onClick={() => send({ action: "cancel", id: i.id })}><X size={16} />Cancelar</button>
            </>}
          </div></li>;
      })}</ul>
      {last > 0 && <div className="flex items-center justify-between gap-3 text-sm text-slate-600"><button type="button" className={`${button} bg-blue-700`} disabled={!now} onClick={() => setPage(now - 1)}>Anterior</button><span>{now + 1} de {last + 1}</span><button type="button" className={`${button} bg-blue-700`} disabled={now === last} onClick={() => setPage(now + 1)}>Próxima</button></div>}
    </> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{tab === "next" ? "Nenhum compromisso marcado." : tab === "routines" ? "As rotinas aparecem depois que o Max novo for aberto." : "Nada por aqui ainda."}</p>}
  </section>;
}
