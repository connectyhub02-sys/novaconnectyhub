'use client';
import { useEffect, useState } from 'react';
import { CalendarClock, ChevronLeft, ChevronRight } from 'lucide-react';
import { localDay, monthDays } from '@/lib/social/content-view';
import { choiceLimits, dayOpen, fit, fromLocalValue, hourOpen, quickChoices, toLocalValue, withDay } from '@/lib/ui/date-time-choice';

const cell = 'ch-tight flex h-9 w-full items-center justify-center rounded-lg text-sm tabular-nums transition disabled:cursor-not-allowed disabled:text-slate-300';
const on = { backgroundColor: '#2563eb', color: '#FFFFFF' };
const minutes = [0, 15, 30, 45];

/** Day, hour and minute by click or tap, with nothing to type. The value is the text of a datetime-local field. */
export function DateTimePicker({ id, value, onChange, label = 'Dia e hora', maxDays = 28, onClear }: { id?: string; value: string; onChange: (value: string) => void; label?: string; maxDays?: number; /** Offered when having no date is also an answer. */ onClear?: () => void }) {
  const [now, setNow] = useState(() => Date.now()), chosen = fromLocalValue(value), limits = choiceLimits(now, maxDays);
  const [month, setMonth] = useState(() => { const d = chosen ?? new Date(now); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const pick = (d: Date) => { const at = fit(d, limits); setMonth(new Date(at.getFullYear(), at.getMonth(), 1)); onChange(toLocalValue(at)); };
  // The clock moves while the window stays open.
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  const base = chosen ?? withDay(new Date(now), null, limits);
  const move = (n: number) => new Date(month.getFullYear(), month.getMonth() + n, 1);
  const before = month.getTime() > new Date(now).getTime(), after = move(1).getTime() <= limits.max;
  // The hour keeps the minutes when they still fit; the minutes keep the hour.
  const time = (h: number, m: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m);
  const extra = chosen && !minutes.includes(chosen.getMinutes()) ? [chosen.getMinutes()] : [];
  return <div id={id} tabIndex={-1} role="group" aria-label={label} className="rounded-xl border border-slate-200 bg-white p-3 text-slate-900 outline-none">
    <p role="status" className="flex items-center gap-2 text-sm font-semibold"><CalendarClock size={18} className="shrink-0 text-blue-600"/><span>{label}: <span className={chosen ? 'text-blue-700' : 'font-normal text-slate-500'}>{chosen ? `${chosen.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, às ${chosen.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'escolha abaixo'}</span></span></p>
    <div className="mt-2 flex flex-wrap gap-1.5">{quickChoices(now, maxDays).map(q => <button key={q.label} type="button" className="ch-mini" aria-pressed={toLocalValue(q.at) === value} onClick={() => pick(q.at)}>{q.label}</button>)}{onClear && chosen && <button type="button" className="ch-mini" onClick={onClear}>Tirar o agendamento</button>}</div>
    <div className="mt-3 grid gap-4 sm:grid-cols-2">
      <div><div className="flex items-center justify-between"><button type="button" className="ch-mini ch-mini-icon" aria-label="Mês anterior" disabled={!before} onClick={() => setMonth(move(-1))}><ChevronLeft size={16}/></button><strong className="text-sm first-letter:uppercase inline-block">{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</strong><button type="button" className="ch-mini ch-mini-icon" aria-label="Próximo mês" disabled={!after} onClick={() => setMonth(move(1))}><ChevronRight size={16}/></button></div>
        <div className="mt-2 grid grid-cols-7 gap-0.5">{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => <span key={d} className="py-1 text-center text-[11px] font-medium text-slate-500">{d}</span>)}
          {monthDays(month).map(d => { if (d.getMonth() !== month.getMonth()) return <span key={localDay(d)}/>; const active = Boolean(chosen) && localDay(d) === localDay(chosen!), today = localDay(d) === localDay(new Date(now)); return <button key={localDay(d)} type="button" aria-pressed={active} aria-label={d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} disabled={!dayOpen(d, limits)} onClick={() => pick(withDay(d, chosen, limits))} style={active ? on : undefined} className={`${cell} ${active ? 'font-semibold' : `enabled:hover:bg-blue-50 ${today ? 'font-bold text-blue-700 ring-1 ring-inset ring-blue-300' : ''}`}`}>{d.getDate()}</button>; })}</div></div>
      <div><p className="flex h-8 items-center text-sm font-semibold">Hora</p>
        <div className="mt-2 grid grid-cols-6 gap-1">{Array.from({ length: 24 }, (_, h) => { const active = chosen?.getHours() === h; return <button key={h} type="button" aria-pressed={active} aria-label={`${h} horas`} disabled={!hourOpen(base, h, limits)} onClick={() => pick(time(h, base.getMinutes()))} style={active ? on : undefined} className={`${cell} ${active ? 'font-semibold' : 'border border-slate-200 enabled:hover:bg-blue-50'}`}>{h}h</button>; })}</div>
        <p className="mt-3 text-sm font-semibold">Minutos</p>
        <div className="mt-1.5 grid grid-cols-4 gap-1">{[...minutes, ...extra].map(m => { const active = chosen?.getMinutes() === m, at = time(base.getHours(), m).getTime(); return <button key={m} type="button" aria-pressed={active} aria-label={`${m} minutos`} disabled={at < limits.min || at > limits.max} onClick={() => pick(time(base.getHours(), m))} style={active ? on : undefined} className={`${cell} ${active ? 'font-semibold' : 'border border-slate-200 enabled:hover:bg-blue-50'}`}>{String(m).padStart(2, '0')}</button>; })}</div></div>
    </div>
  </div>;
}
