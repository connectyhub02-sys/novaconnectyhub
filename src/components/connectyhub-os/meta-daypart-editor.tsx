"use client";
import { Plus } from "lucide-react";
import type { DayPart } from "@/lib/meta/ad-structure";

const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
/** Days and whole hours an ad set delivers (Meta's "Programação de anúncios"), as bands like "Seg–Sex, 9h às 18h". */
export function DaypartEditor({ value, onChange }: { value: DayPart[]; onChange: (v: DayPart[]) => void }) {
  const patch = (i: number, p: Partial<DayPart>) => onChange(value.map((x, k) => k === i ? { ...x, ...p } : x));
  const hours = Array.from({ length: 25 }, (_, h) => h);
  return <div className="space-y-2">
    {!value.length && <p className="text-xs text-slate-600">Anuncia todos os dias, o dia todo.</p>}
    {value.map((p, i) => <div key={i} className="space-y-1.5 rounded-lg bg-slate-50 p-2">
      <div className="flex flex-wrap gap-1">{weekDays.map((d, n) => { const on = p.days.includes(n);
        return <button key={d} type="button" aria-pressed={on} onClick={() => patch(i, { days: on ? p.days.filter(x => x !== n) : [...p.days, n].sort() })} className={`rounded-md px-2 py-1 text-[11px] font-medium ${on ? "bg-blue-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{d}</button>; })}</div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">das
        <select className="rounded-md border border-slate-300 px-1.5 py-1" value={p.startHour} onChange={e => patch(i, { startHour: Number(e.target.value) })}>{hours.slice(0, 24).map(h => <option key={h} value={h}>{h}h</option>)}</select>às
        <select className="rounded-md border border-slate-300 px-1.5 py-1" value={p.endHour} onChange={e => patch(i, { endHour: Number(e.target.value) })}>{hours.slice(1).map(h => <option key={h} value={h}>{h === 24 ? "24h (meia-noite)" : `${h}h`}</option>)}</select>
        <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="ml-auto text-rose-600 hover:underline">Tirar</button></div>
      {p.endHour - p.startHour < 1 && <p className="text-[11px] text-rose-700">O fim precisa ser depois do início.</p>}
    </div>)}
    {value.length < 14 && <button type="button" onClick={() => onChange([...value, { days: [1, 2, 3, 4, 5], startHour: 9, endHour: 18 }])} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"><Plus size={12}/>Adicionar faixa de horário</button>}
    <p className="text-[11px] text-slate-500">No horário de quem vê o anúncio. Fora das faixas, o anúncio não aparece.</p>
  </div>;
}
