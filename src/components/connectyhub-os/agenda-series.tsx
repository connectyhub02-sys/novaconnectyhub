"use client";
import { useState } from "react";
import { CalendarX2, Repeat } from "lucide-react";
import { resourceNames } from "@/lib/automations/agenda-pool";
import type { AgendaBooking, AgendaResource } from "@/lib/automations/agenda";
import { seriesRhythm, skippedText, type AgendaSeries } from "@/lib/automations/agenda-series-view";

const button = "inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50";

export function AgendaSeriesList({ series, bookings, resources, timezone, saving, action }: {
  series: AgendaSeries[]; bookings: AgendaBooking[]; resources: AgendaResource[]; timezone: string; saving: boolean;
  action: (payload: Record<string, unknown>) => Promise<unknown>;
}) {
  const [ending, setEnding] = useState(""), [openedAt] = useState(() => Date.now());
  return <div className="space-y-3">
    <p className="text-sm text-slate-600">O cliente vem sempre no mesmo dia e hora. As próximas semanas entram sozinhas no calendário. Para incluir, use Criar compromisso e escolha a repetição.</p>
    {!series.length && <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600"><Repeat className="mx-auto mb-2 size-6 text-violet-600"/>Nenhum horário fixo por enquanto.</div>}
    <ul className="space-y-2">{series.map(item => {
      const resource = resources.find(r => r.id === item.resource_id), out = skippedText(item.skipped ?? []);
      const next = bookings.find(b => b.series_id === item.id && b.status === "booked" && Date.parse(b.starts_at) > openedAt);
      const name = item.lead?.display_name ?? "Contato sem nome";
      return <li key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-violet-50 text-violet-700"><Repeat className="size-4"/></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{name}</p>
          <p className="text-slate-600"><span className="inline-block first-letter:uppercase">{seriesRhythm(item)}</span></p>
          <p className="text-slate-600">{resource?.service_name ?? "Atendimento"} · {resourceNames([item.resource_id, ...item.joined_resources], resources)}{item.party_size > 1 ? ` · ${item.party_size} pessoas` : ""}</p>
          {next && <p className="text-xs text-slate-500">Próximo: {new Date(next.starts_at).toLocaleString("pt-BR", { timeZone: timezone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>}
          {out && <p className="text-xs text-amber-800">Fora: {out}</p>}
        </div>
        {ending === item.id ? <div className="flex shrink-0 flex-col gap-2 sm:flex-row"><button type="button" className={button + " text-rose-700"} disabled={saving} onClick={async () => { await action({ action: "series_end", seriesId: item.id }); setEnding(""); }}>Encerrar</button><button type="button" className={button} onClick={() => setEnding("")}>Manter</button></div>
          : <button type="button" className={button} disabled={saving} aria-label={`Encerrar horário fixo de ${name}`} title="Encerrar horário fixo" onClick={() => setEnding(item.id)}><CalendarX2 className="size-4 text-rose-600"/></button>}
      </li>;
    })}</ul>
    {ending && <p role="status" className="text-xs text-slate-600">Encerrar cancela todos os próximos dias e avisa o cliente.</p>}
  </div>;
}
