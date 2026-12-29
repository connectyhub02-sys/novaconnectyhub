"use client";

import { useMemo, useState } from "react";
import { Bot, CalendarDays, MessageCircle, Search, X } from "lucide-react";
import type { AdminCompanyProfile } from "@/lib/company-profile/admin";
import { journeySteps } from "@/lib/company-profile/journey";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { uiCard } from "./ui-kit";

const day = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const chip = "rounded-xl border px-3 py-1.5 text-sm font-medium ";
const groups = [["activity", "Ramo"], ["city", "Cidade"], ["team", "Equipe"], ["place", "Onde atende"], ["video", "Vídeo"], ["dine_in", "Atende no local"], ["tables", "Reserva de mesa"], ["delivery", "Entrega"], ["sells_where", "Para onde vende"], ["source", "Como conheceu"], ["goal", "Quer resolver"]] as const;

/** Who the clients are, from their own answers, and where each one stopped. */
export function AdminCompanyProfiles({ rows }: { rows: AdminCompanyProfile[] }) {
  const [search, setSearch] = useState(""), [stage, setStage] = useState("all"), [group, setGroup] = useState<string>("activity");
  const [open, setOpen] = useState<AdminCompanyProfile | null>(null);
  const order = journeySteps.map(([id]) => id as string);
  const reached = (row: AdminCompanyProfile, step: string) => Boolean(row.finishedAt) || order.indexOf(row.step) >= order.indexOf(step);
  const funnel = [
    { id: "all", label: "Começaram", rows },
    ...journeySteps.slice(1, -1).filter(([id]) => id !== "entrega").map(([id, label]) => ({ id, label, rows: rows.filter(row => reached(row, id)) })),
    { id: "done", label: "Concluíram", rows: rows.filter(row => row.finishedAt) },
    { id: "whatsapp", label: "WhatsApp conectado", rows: rows.filter(row => row.whatsapp) },
    { id: "on", label: "Agente ligado", rows: rows.filter(row => row.agentOn) },
  ];
  const stages: Array<[string, string, (row: AdminCompanyProfile) => boolean]> = [
    ["all", "Todos", () => true],
    ...journeySteps.slice(0, -1).map(([id, label]) => [id, `Parou em ${label}`, (row: AdminCompanyProfile) => !row.finishedAt && row.step === id] as [string, string, (row: AdminCompanyProfile) => boolean]),
    ["no-whatsapp", "Sem WhatsApp", row => !row.whatsapp], ["off", "Conectado e desligado", row => row.whatsapp && !row.agentOn], ["done", "Concluíram", row => Boolean(row.finishedAt)],
  ];
  const term = search.trim().toLowerCase(), test = stages.find(([id]) => id === stage)![2];
  const list = rows.filter(row => test(row) && (!term || [row.name, row.owner, row.activity, row.city].some(text => text?.toLowerCase().includes(term))));
  const totals = useMemo(() => {
    const count = new Map<string, number>();
    for (const row of rows) {
      const value = group === "activity" ? row.activity : group === "city" ? row.city : row.answers.find(item => item.id === group)?.value;
      for (const part of group === "goal" ? value?.split(", ") ?? [] : value ? [value] : []) count.set(part, (count.get(part) ?? 0) + 1);
    }
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [group, rows]);

  return <div className="space-y-4">
    <section className={`${uiCard} grid grid-cols-2 gap-px overflow-hidden bg-slate-200 sm:grid-cols-4 xl:grid-cols-7`} aria-label="Etapas alcançadas">
      {funnel.map(item => <div key={item.id} className="bg-white px-4 py-3"><p className="text-xs text-slate-500">{item.label}</p><p className="text-lg font-semibold tabular-nums text-slate-900">{item.rows.length}{rows.length ? <span className="ml-1.5 text-xs font-medium text-slate-500">{Math.round(item.rows.length / rows.length * 100)}%</span> : null}</p></div>)}
    </section>
    <section className={`${uiCard} p-4`}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Agrupar por">{groups.map(([id, label]) => <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)} className={`${chip} shrink-0 ${group === id ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-600"}`}>{label}</button>)}</div>
      {totals.length ? <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">{totals.map(([label, count]) => <li key={label} className="text-sm"><span className="flex justify-between gap-3"><span className="min-w-0 truncate text-slate-700">{label}</span><b className="tabular-nums text-slate-900">{count}</b></span>
        <span className="mt-1 block h-1.5 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-600" style={{ width: `${count / totals[0][1] * 100}%` }} /></span></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">Nenhuma resposta ainda.</p>}
    </section>
    <section className={`${uiCard} overflow-hidden`}>
      <div className="flex flex-wrap gap-2 border-b border-slate-100 p-3">
        <label className="flex min-w-52 flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3"><Search className="size-4 text-slate-400" /><input aria-label="Buscar cliente" placeholder="Buscar empresa, dono, ramo ou cidade" className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <select aria-label="Filtrar por etapa" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm" value={stage} onChange={event => setStage(event.target.value)}>{stages.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      </div>
      <ul className="divide-y divide-slate-100">{list.slice(0, 200).map(row => <li key={row.id}><button type="button" onClick={() => setOpen(row)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-900">{row.name}</span><span className="block truncate text-xs text-slate-500">{[row.activity ?? "Ramo não informado", row.city, row.owner].filter(Boolean).join(" · ")}</span></span>
        <span className="flex gap-1.5 text-slate-300"><MessageCircle aria-label={row.whatsapp ? "WhatsApp conectado" : "Sem WhatsApp"} className={`size-4 ${row.whatsapp ? "text-emerald-600" : "opacity-25"}`} /><Bot aria-label={row.agentOn ? "Agente ligado" : "Agente desligado"} className={`size-4 ${row.agentOn ? "text-emerald-600" : "opacity-25"}`} /><CalendarDays aria-label={row.agenda ? "Agenda ligada" : "Agenda desligada"} className={`size-4 ${row.agenda ? "text-emerald-600" : "opacity-25"}`} /></span>
        <span className={`hidden w-36 text-right text-xs sm:block ${row.finishedAt ? "text-emerald-700" : "text-amber-700"}`}>{row.finishedAt ? "Concluiu" : `Parou em ${journeySteps.find(([id]) => id === row.step)?.[1]}`}</span>
      </button></li>)}</ul>
      {list.length ? list.length > 200 ? <p className="p-3 text-center text-xs text-slate-500">Mostrando 200 de {list.length}. Use a busca.</p> : null : <p className="p-6 text-center text-sm text-slate-500">Nenhum cliente neste filtro.</p>}
    </section>
    {open ? <DialogFrame onClose={() => setOpen(null)} aria-label={`Respostas de ${open.name}`} className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-6">
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white text-slate-900 sm:rounded-2xl">
        <header className="flex items-start gap-3 border-b border-slate-100 px-5 py-4"><div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">{open.name}</h2><p className="text-sm text-slate-500">{[open.activity, open.city, open.owner, open.phone].filter(Boolean).join(" · ")}</p>
          <p className="mt-1 text-xs text-slate-500">Começou em {day(open.startedAt)} · {open.finishedAt ? `concluiu em ${day(open.finishedAt)}` : `parou em ${journeySteps.find(([id]) => id === open.step)?.[1]}, em ${day(open.updatedAt)}`}{open.skipped.length ? ` · deixou para depois: ${open.skipped.map(step => journeySteps.find(([id]) => id === step)?.[1] ?? step).join(", ")}` : ""}</p></div>
          <button type="button" aria-label="Fechar" className="grid size-10 place-items-center rounded-full hover:bg-slate-100" onClick={() => setOpen(null)}><X className="size-5" /></button></header>
        <dl className="divide-y divide-slate-100 overflow-y-auto px-5">{open.answers.length ? open.answers.map(item => <div key={item.id} className="py-2.5"><dt className="text-xs text-slate-500">{item.ask}</dt><dd className="text-sm font-medium">{item.value}</dd></div>) : <p className="py-6 text-sm text-slate-500">Ainda não respondeu.</p>}</dl>
      </div></DialogFrame> : null}
  </div>;
}
