"use client";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { datePresetLabels, presetRange, rangeProblem, rangeText, todayIn, type DatePreset } from "@/lib/meta/date-presets";

export type DateRangeValue = { preset: DatePreset; since: string; until: string; compare: boolean };
export function initialRange(preset: Exclude<DatePreset, "custom"> = "last_30d"): DateRangeValue {
  return { preset, ...presetRange(preset, todayIn()), compare: false };
}

/** Meta's date picker: presets on the left, the two dates and "Comparar" on the right, applied together. */
export function MetaDateRange({ value, disabled, onChange }: { value: DateRangeValue; disabled?: boolean; onChange: (v: DateRangeValue) => void }) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState(value);
  const box = useRef<HTMLDivElement>(null);
  const today = todayIn();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", key); };
  }, [open]);
  const problem = rangeProblem(draft.since, draft.until, today);
  const pick = (preset: DatePreset) => setDraft(d => preset === "custom" ? { ...d, preset } : { ...d, preset, ...presetRange(preset, today) });
  return <div ref={box} className="relative">
    <button type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => { if (!open) setDraft(value); setOpen(o => !o); }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50">
      <CalendarDays size={14} className="text-blue-600"/><span className="font-semibold">{datePresetLabels[value.preset]}:</span><span>{rangeText(value.since, value.until)}</span>
      {value.compare && <span className="rounded bg-blue-50 px-1 text-[10px] font-semibold text-blue-700">comparando</span>}<ChevronDown size={13}/></button>
    {open && <div role="dialog" aria-label="Escolher período" className="absolute right-0 z-40 mt-1 flex w-[min(560px,92vw)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:flex-row">
      <ul className="max-h-80 shrink-0 overflow-y-auto border-b border-slate-100 py-1 sm:w-44 sm:border-b-0 sm:border-r">
        {(Object.keys(datePresetLabels) as DatePreset[]).map(p => <li key={p}><button type="button" onClick={() => pick(p)}
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs ${draft.preset === p ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-700 hover:bg-slate-50"}`}>
          <span className={`size-3 rounded-full border ${draft.preset === p ? "border-4 border-blue-600" : "border-slate-300"}`}/>{datePresetLabels[p]}</button></li>)}
      </ul>
      <div className="flex-1 space-y-3 p-3 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-slate-600">De<input type="date" max={today} value={draft.since} onChange={e => setDraft(d => ({ ...d, preset: "custom", since: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5"/></label>
          <label className="text-slate-600">Até<input type="date" max={today} value={draft.until} onChange={e => setDraft(d => ({ ...d, preset: "custom", until: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5"/></label>
        </div>
        <label className="flex items-center gap-2 text-slate-700"><input type="checkbox" checked={draft.compare} onChange={e => setDraft(d => ({ ...d, compare: e.target.checked }))}/>Comparar com o período anterior, de mesmo tamanho</label>
        <p className="text-[11px] text-slate-500">Horário da conta de anúncios. Os dados da Meta valem por até 90 dias por consulta.</p>
        {problem && <p role="alert" className="text-rose-700">{problem}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
          <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="button" disabled={Boolean(problem)} onClick={() => { onChange(draft); setOpen(false); }} className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40">Atualizar</button>
        </div>
      </div>
    </div>}
  </div>;
}
