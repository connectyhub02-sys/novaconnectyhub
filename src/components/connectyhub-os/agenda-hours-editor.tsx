"use client";
import type { AgendaResource } from "@/lib/automations/agenda";
import { Plus, Trash2 } from "lucide-react";

type Hours = AgendaResource["weekly_hours"];
export const week = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const field = "min-w-0 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800";

function minutes(time: string) {
  const [h,m] = time.split(":").map(Number);
  return h*60+m;
}
export function lastStart(row: Hours[number], duration: number) {
  const start=minutes(row.start), end=minutes(row.end);
  if (!row.days.length || !row.start || !row.end || start===end || duration < 5) return null;
  const last=Math.floor((end+(end<start ? 1440 : 0)-duration)/15)*15;
  if (last<start) return null;
  return [Math.floor(last/60)%24,last%60].map(n=>String(n).padStart(2,"0")).join(":") + (last>=1440 ? " do dia seguinte" : "");
}

export function AgendaHoursEditor({ value, onChange, duration }: { value: Hours; onChange: (value: Hours) => void; duration: number }) {
  function change(index:number, patch:Partial<Hours[number]>) {
    onChange(value.map((row,i)=>i===index ? {...row,...patch} : row));
  }
  return <div className="space-y-3">
    {value.map((row,index)=>{
      const last=lastStart(row,duration);
      return <fieldset key={index} className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-3">
        <legend className="px-1 text-sm font-semibold">Turno {index+1}</legend>
        <div className="grid grid-cols-7 gap-1">{week.map((day,i)=>{
          const checked=row.days.includes(i+1);
          return <button key={day} type="button" aria-pressed={checked}
            className={`rounded-lg border py-2 text-xs font-semibold ${checked?"border-blue-400 bg-blue-50 text-blue-800":"border-slate-200 bg-white text-slate-600"}`}
            onClick={()=>change(index,{days:checked?row.days.filter(d=>d!==i+1):[...row.days,i+1].sort()})}>{day}</button>;
        })}</div>
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">Início<input type="time" className={field} value={row.start} onChange={e=>change(index,{start:e.target.value})}/></label>
          <label className="min-w-0 flex-1">Fim<input type="time" className={field} value={row.end} onChange={e=>change(index,{end:e.target.value})}/></label>
          {value.length>1 && <button type="button" aria-label={`Remover turno ${index+1}`} className="rounded-lg border p-2 text-rose-700" onClick={()=>onChange(value.filter((_,i)=>i!==index))}><Trash2 className="size-4"/></button>}
        </div>
        <p className={last?"text-xs text-slate-600":"text-xs text-amber-800"}>{last ? `${row.end<row.start?"Termina no dia seguinte. ":""}Último início possível às ${last}.` : "Escolha os dias e um intervalo que comporte a duração do serviço."}</p>
      </fieldset>;
    })}
    <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 disabled:opacity-50" disabled={value.length>=14} onClick={()=>onChange([...value,{days:[],start:"",end:""}])}><Plus className="size-4"/>Adicionar turno</button>
  </div>;
}
