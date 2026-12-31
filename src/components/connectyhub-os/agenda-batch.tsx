"use client";
import { Plus, Settings2, Trash2, X } from "lucide-react";
import type { AgendaResource } from "@/lib/automations/agenda";
import { sizesLabel, tableNames } from "@/lib/automations/agenda-pool";
import { periodLabel, week } from "./agenda-hours-editor";

export type TableRow = { count: string; seats: string };
export const batchLimit = 200;
const field = "min-h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500";
const add = "inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-blue-700";
const remove = "grid min-h-9 w-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-rose-700";

export function readTableRows(rows: TableRow[]) {
  const read = rows.map(r => ({ count: Number(r.count), seats: Number(r.seats) }));
  if (read.some(r => !Number.isInteger(r.count) || r.count < 1 || !Number.isInteger(r.seats) || r.seats < 1 || r.seats > 100)) return null;
  const total = read.reduce((sum, r) => sum + r.count, 0);
  return total <= batchLimit ? { rows: read, total, seats: read.reduce((sum, r) => sum + r.count * r.seats, 0) } : null;
}

export function BatchTables({ rows, onRows, prefix, onPrefix, taken, join, onJoin }: {
  rows: TableRow[]; onRows: (rows: TableRow[]) => void; prefix: string; onPrefix: (name: string) => void; taken: string[]; join: boolean; onJoin: (join: boolean) => void;
}) {
  const read = readTableRows(rows), names = read && prefix.trim() ? tableNames(prefix, read.total, taken) : [];
  const change = (index: number, patch: Partial<TableRow>) => onRows(rows.map((r, i) => i === index ? { ...r, ...patch } : r));
  return <div className="space-y-3">
    <fieldset className="space-y-2">
      <legend className="mb-1 font-medium">Quantas mesas você tem?</legend>
      {rows.map((row, index) => <div key={index} className="flex items-center gap-2">
        <input aria-label="Quantidade de mesas" className={field} type="number" inputMode="numeric" min={1} max={batchLimit} value={row.count} onChange={e => change(index, { count: e.target.value })}/>
        <span className="shrink-0">mesas de</span>
        <input aria-label="Lugares por mesa" className={field} type="number" inputMode="numeric" min={1} max={100} value={row.seats} onChange={e => change(index, { seats: e.target.value })}/>
        <span className="shrink-0">lugares</span>
        {rows.length > 1 && <button type="button" aria-label="Remover este tamanho" className={remove} onClick={() => onRows(rows.filter((_, i) => i !== index))}><X className="size-4"/></button>}
      </div>)}
      <button type="button" className={add} disabled={rows.length >= 12} onClick={() => onRows([...rows, { count: "", seats: "" }])}><Plus className="size-4"/>Adicionar outro tamanho</button>
    </fieldset>
    <label className="block font-medium">Como chamar as mesas<input className={field + " mt-1"} maxLength={100} value={prefix} placeholder="Mesa" onChange={e => onPrefix(e.target.value)}/></label>
    {read && names.length > 0 && <p role="status" className="rounded-xl bg-blue-50 p-3 text-blue-950"><b>{read.total} {read.total === 1 ? "mesa" : "mesas"}, {read.seats} lugares</b> · {names[0]}{names.length > 1 ? ` a ${names.at(-1)}` : ""}</p>}
    <JoinTables checked={join} onChange={onJoin}/>
  </div>;
}

export function JoinTables({ checked, onChange }: { checked: boolean; onChange: (join: boolean) => void }) {
  return <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"><input type="checkbox" className="mt-1 size-4 accent-blue-700" checked={checked} onChange={e => onChange(e.target.checked)}/>
    <span><b>Juntar mesas para grupos maiores</b><span className="block text-slate-600">Se o grupo não couber numa mesa, o sistema reserva até 6 mesas livres para ele. Desmarcado, a equipe combina.</span></span></label>;
}

export function BatchPeople({ names, onNames, label, known, pooled, onPooled, joining }: {
  names: string[]; onNames: (names: string[]) => void; label: string; known: string[]; pooled: boolean; onPooled: (pooled: boolean) => void; joining: boolean;
}) {
  const free = known.filter(name => !names.some(n => n.trim().toLowerCase() === name.toLowerCase()));
  return <div className="space-y-3">
    <fieldset className="space-y-2">
      <legend className="mb-1 font-medium">Quem atende? ({label})</legend>
      {names.map((name, index) => <div key={index} className="flex gap-2">
        <input aria-label={`${label} ${index + 1}`} className={field} maxLength={120} value={name} placeholder="Nome ou identificação" onChange={e => onNames(names.map((n, i) => i === index ? e.target.value : n))}/>
        {names.length > 1 && <button type="button" aria-label={`Remover ${name || label}`} className={remove} onClick={() => onNames(names.filter((_, i) => i !== index))}><X className="size-4"/></button>}
      </div>)}
      {free.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="text-slate-600">Já cadastrados:</span>{free.slice(0, 12).map(name => <button key={name} type="button" className="min-h-9 rounded-full border border-blue-200 bg-blue-50 px-3 font-medium text-blue-800"
        onClick={() => onNames(names.some(n => !n.trim()) ? names.map((n, i) => i === names.findIndex(x => !x.trim()) ? name : n) : [...names, name])}>+ {name}</button>)}</div>}
      <button type="button" className={add} disabled={names.length >= 50} onClick={() => onNames([...names, ""])}><Plus className="size-4"/>Adicionar outra pessoa</button>
    </fieldset>
    {(joining || names.length > 1) && <AnyoneFree checked={pooled} onChange={onPooled}/>}
  </div>;
}

export function AnyoneFree({ checked, onChange }: { checked: boolean; onChange: (pooled: boolean) => void }) {
  return <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"><input type="checkbox" className="mt-1 size-4 accent-blue-700" checked={checked} onChange={e => onChange(e.target.checked)}/>
    <span><b>Quem estiver livre pode atender</b><span className="block text-slate-600">Na loja, o cliente escolhe só o horário e o sistema escolhe a pessoa. No WhatsApp, ele pode pedir alguém pelo nome.</span></span></label>;
}

export function ServiceCard({ group, defaultId, onRules, onAdd, onMember, onRemove }: {
  group: AgendaResource[]; defaultId?: string | null; onRules: () => void; onAdd: () => void; onMember: (r: AgendaResource) => void; onRemove: (rows: AgendaResource[]) => void;
}) {
  const [first] = group, table = first.kind === "table", rules = (r: AgendaResource) => JSON.stringify([r.duration_minutes, r.weekly_hours, r.blocked_dates, r.closed_on_holidays, r.open_holidays]);
  const mixed = group.some(r => rules(r) !== rules(first)), paused = group.filter(r => !r.enabled).length;
  const button = "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 font-semibold";
  return <section className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 break-words"><h4 className="font-semibold">{first.service_name}</h4>
        <p className="text-slate-600">{table ? `${group.length} ${group.length === 1 ? "mesa" : "mesas"} · ${new Set(group.map(r => r.capacity)).size > 1 ? sizesLabel(group) : `${first.capacity} ${first.capacity === 1 ? "lugar" : "lugares"}${group.length > 1 ? " cada" : ""}`}` : `${group.length} ${group.length === 1 ? "pessoa ou recurso" : "pessoas ou recursos"}`}{paused === group.length ? " · Pausado" : paused ? ` · ${paused} pausado${paused > 1 ? "s" : ""}` : ""}</p>
        {mixed ? <p className="text-xs text-slate-600">Horários diferentes. Toque em um nome para ver.</p> : <>
          <p className="text-slate-600">{first.duration_minutes} min{first.buffer_minutes ? ` · ${first.buffer_minutes} min de intervalo` : ""}</p>
          {first.weekly_hours.map((h, i) => <p key={i} className="text-xs text-slate-600">{periodLabel(h)} · {h.days.length === 7 ? "Todos os dias" : h.days.map(d => week[d - 1]).join(", ")} · {h.start} às {h.end}{h.end < h.start ? " do dia seguinte" : ""}</p>)}</>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button + " bg-blue-700 text-white hover:bg-blue-800"} onClick={onRules}><Settings2 className="size-4"/>Horários e regras</button>
        <button type="button" className={button + " bg-emerald-700 text-white hover:bg-emerald-800"} onClick={onAdd}><Plus className="size-4"/>{table ? "Mais mesas" : "Mais pessoas"}</button>
        <button type="button" className={button + " border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"} onClick={() => onRemove(group)}><Trash2 className="size-4"/>Excluir</button>
      </div>
    </div>
    <div className="flex flex-wrap gap-1.5">{group.map(r => <span key={r.id} className={`inline-flex min-h-9 items-stretch overflow-hidden rounded-lg border text-xs font-medium ${r.enabled ? "border-slate-300 bg-white text-slate-800 hover:border-blue-500" : "border-slate-200 bg-slate-100 text-slate-500"}`}>
      <button type="button" onClick={() => onMember(r)} aria-label={`Editar ${r.name}`} className="px-2.5">
      {r.name}{table ? ` · ${r.capacity}` : r.capacity > 1 ? ` · ${r.capacity} vagas` : ""}{!r.enabled ? " · pausado" : ""}{r.id === defaultId ? " · padrão" : ""}</button>
      {group.length > 1 && <button type="button" onClick={() => onRemove([r])} aria-label={`Excluir ${r.name}`} title="Excluir" className="grid w-9 place-items-center border-l border-slate-200 text-rose-700 hover:bg-rose-50"><X className="size-4" aria-hidden="true"/></button>}</span>)}</div>
  </section>;
}
