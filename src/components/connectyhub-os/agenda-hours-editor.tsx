"use client";
import type { AgendaResource } from "@/lib/automations/agenda";
import { Plus, Trash2 } from "lucide-react";

type Hours = AgendaResource["weekly_hours"];
export const week = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const field = "min-w-0 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800";

import { lastStart, shiftDates } from "@/lib/automations/agenda-shift";

export function periodLabel(row:Hours[number]) {
  const format=(day:string)=>day.split("-").reverse().join("/");
  return row.startDate && row.endDate ? format(row.startDate)+" a "+format(row.endDate) : "Toda semana";
}

export function hoursError(row:Hours[number], duration:number) {
  if(!lastStart(row,duration))return "Selecione os dias e um intervalo que comporte o atendimento.";
  try { shiftDates(row.startDate,row.endDate,row.days); }
  catch(e){return (e as Error).message;}
  return "";
}

export function AgendaHoursEditor({ value, onChange, duration, weeklyOnly = false }: { value: Hours; onChange: (value: Hours) => void; duration: number; weeklyOnly?: boolean }) {
  function change(index:number, patch:Partial<Hours[number]>) {
    onChange(value.map((row,i)=>i===index ? {...row,...patch} : row));
  }
  return <div className="space-y-3">
    {value.map((row,index)=>{
      const last=lastStart(row,duration), bounded=row.startDate!==undefined;
      const error=hoursError(row,duration);
      return <fieldset key={index} className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-3">
        <legend className="px-1 text-sm font-semibold">Horários {index+1}</legend>
        {!weeklyOnly && <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {["Toda semana","Por período"].map((name,i)=><button key={name} type="button" aria-pressed={bounded===!!i}
            className={"min-h-10 flex-1 rounded-lg text-sm font-semibold "+(bounded===!!i?"bg-white text-blue-700 shadow-sm":"text-slate-600")}
            onClick={()=>{if(bounded!==!!i)change(index,{startDate:i?"":undefined,endDate:i?"":undefined});}}>{name}</button>)}
        </div>}
        {bounded && <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 font-medium">De<input type="date" className={field} value={row.startDate} onChange={e=>change(index,{startDate:e.target.value})}/></label>
          <label className="min-w-0 font-medium">Até<input type="date" className={field} min={row.startDate} value={row.endDate} onChange={e=>change(index,{endDate:e.target.value})}/></label>
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <b>Dias disponíveis</b>
          <button type="button" className="font-medium text-blue-700" onClick={()=>change(index,{days:row.days.length===7?[1,2,3,4,5]:[1,2,3,4,5,6,7]})}>{row.days.length===7?"Segunda a sexta":"Todos os dias"}</button>
        </div>
        <div className="grid grid-cols-7 gap-1">{week.map((day,i)=>{
          const checked=row.days.includes(i+1);
          return <button key={day} type="button" aria-pressed={checked}
            className={`min-h-10 rounded-lg border py-2 text-xs font-semibold ${checked?"border-blue-400 bg-blue-50 text-blue-800":"border-slate-200 bg-white text-slate-600"}`}
            onClick={()=>change(index,{days:checked?row.days.filter(d=>d!==i+1):[...row.days,i+1].sort()})}>{day}</button>;
        })}</div>
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">Início<input type="time" className={field} value={row.start} onChange={e=>change(index,{start:e.target.value})}/></label>
          <label className="min-w-0 flex-1">Fim<input type="time" className={field} value={row.end} onChange={e=>change(index,{end:e.target.value})}/></label>
          {value.length>1 && <button type="button" aria-label={`Remover turno ${index+1}`} className="rounded-lg border p-2 text-rose-700" onClick={()=>onChange(value.filter((_,i)=>i!==index))}><Trash2 className="size-4"/></button>}
        </div>
        {!(weeklyOnly && !error) && <p className={!error?"text-xs text-slate-600":"text-xs text-amber-800"}>{!error ? `${row.end<row.start?"O turno começa no dia marcado e termina no dia seguinte. ":""}Último início possível às ${last}.` : error}</p>}
      </fieldset>;
    })}
    <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 disabled:opacity-50" disabled={value.length>=14} onClick={()=>onChange([...value,{...value[value.length-1],...(value.at(-1)?.startDate!==undefined?{startDate:"",endDate:""}:{})}])}><Plus className="size-4"/>Adicionar período ou turno</button>
  </div>;
}
