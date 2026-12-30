"use client";
import { useState } from "react";
import { BellRing, Clock3, Plus, UserMinus, X } from "lucide-react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { resourceNames } from "@/lib/automations/agenda-pool";
import type { AgendaResource } from "@/lib/automations/agenda";
import { waitlistPeriod, type WaitlistEntry } from "@/lib/automations/agenda-waitlist-view";

const field = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800";
const button = "inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50";
const parts = [["", "Qualquer horário"], ["00:00-12:00", "De manhã"], ["12:00-18:00", "À tarde"], ["18:00-23:59", "À noite"], ["custom", "Escolher horas"]] as const;
const problems: Record<string, string> = {
  whatsapp_unavailable: "O WhatsApp do atendimento estava desconectado.", delivery_refused: "O WhatsApp não aceitou a mensagem.", contact_unavailable: "Não foi possível consultar o contato.",
  delivery_unconfirmed: "A mensagem saiu sem confirmação de entrega.",
};

export function AgendaWaitlist({ entries, resources, timezone, today, minutes, choices, leads, search, onSearch, saving, error, action }: {
  entries: WaitlistEntry[]; resources: AgendaResource[]; timezone: string; today: string; minutes: number;
  choices: Array<{ value: string; label: string }>; leads: Array<{ id: string; display_name: string | null }>;
  search: string; onSearch: (value: string) => void; saving: boolean; error: string; action: (payload: Record<string, unknown>) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false), [removing, setRemoving] = useState("");
  const [fresh, setFresh] = useState<{ name: string; phone: string } | null>(null), [leadId, setLeadId] = useState("");
  const [choice, setChoice] = useState(""), [first, setFirst] = useState(today), [last, setLast] = useState(today);
  const [part, setPart] = useState<string>(""), [from, setFrom] = useState("09:00"), [to, setTo] = useState("18:00"), [party, setParty] = useState(2);
  const resourceId = choice.replace("any:", ""), table = resources.find(r => r.id === resourceId)?.kind === "table";
  const at = (value: string, options: Intl.DateTimeFormatOptions) => new Date(value).toLocaleString("pt-BR", { timeZone: timezone, ...options });
  const ready = !!choice && !!first && !!last && (fresh ? fresh.name.trim() && fresh.phone.trim() : leadId) && (!table || party > 0);
  async function add() {
    const [fromTime, toTime] = part === "custom" ? [from, to] : part ? part.split("-") : [null, null];
    if (await action({ action: "waitlist_add", resourceId, any: choice.startsWith("any:"), ...(fresh ? { contact: fresh } : { leadId }), firstDay: first, lastDay: last < first ? first : last, fromTime, toTime, partySize: table ? party : 1 })) {
      setOpen(false); setLeadId(""); setFresh(null);
    }
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="min-w-0 flex-1 basis-64 text-sm text-slate-600">{minutes ? "Quando abre uma vaga, o primeiro da fila recebe a pergunta no WhatsApp. Se não quiser ou não responder, passa para o próximo." : "A chamada automática está desligada. Ligue em Atendimentos e horários, aba Avisos."}</p>
      <button type="button" className={button} disabled={saving || !choices.length} onClick={() => { setOpen(true); setChoice(choices[0]?.value ?? ""); setFirst(today); setLast(today); }}><Plus className="size-4 text-blue-700"/>Incluir na lista</button>
    </div>
    {!entries.length && <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600"><Clock3 className="mx-auto mb-2 size-6 text-amber-600"/>Ninguém esperando. O agente oferece a lista quando não há vaga no dia que o cliente quer.</div>}
    <ol className="space-y-2">{entries.map((entry, index) => {
      const service = resources.find(r => r.id === entry.resource_ids[0]), offered = entry.status === "offered" && entry.offered_start;
      return <li key={entry.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{entry.lead?.display_name ?? "Contato sem nome"}</p>
          <p className="text-slate-600">{service ? `${service.service_name || service.name}${entry.resource_ids.length === 1 && service.kind === "service" ? ` · ${service.name}` : ""}` : "Atendimento removido"}{entry.party_size > 1 ? ` · ${entry.party_size} pessoas` : ""} · {waitlistPeriod(entry)}</p>
          {entry.replace_booking_id && <p className="text-xs text-slate-500">Já tem horário e quer trocar</p>}
          {offered ? <p className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"><BellRing className="size-3.5 shrink-0"/>Vaga de {at(entry.offered_start!, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{entry.resource_ids.length > 1 && service?.kind === "service" ? ` com ${resourceNames([entry.offered_resource!], resources)}` : ""} guardada até {at(entry.offer_expires_at!, { hour: "2-digit", minute: "2-digit" })}</p>
            : <p className="text-xs text-slate-500">Na fila desde {at(entry.created_at, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{entry.missed ? ` · ${entry.missed} ${entry.missed === 1 ? "vaga sem resposta" : "vagas sem resposta"}` : ""}</p>}
          {entry.problem && <p className="text-xs text-amber-800">{problems[entry.problem] ?? "Não consegui avisar este cliente."}</p>}
        </div>
        {removing === entry.id ? <div className="flex shrink-0 flex-col gap-2 sm:flex-row"><button type="button" className={button + " text-rose-700"} disabled={saving} onClick={async () => { await action({ action: "waitlist_remove", waitlistId: entry.id }); setRemoving(""); }}>Tirar da lista</button><button type="button" className={button} onClick={() => setRemoving("")}>Manter</button></div>
          : <button type="button" className={button} disabled={saving} aria-label={`Tirar ${entry.lead?.display_name ?? "contato"} da lista`} onClick={() => setRemoving(entry.id)}><UserMinus className="size-4 text-rose-600"/></button>}
      </li>;
    })}</ol>
    {open && <DialogFrame aria-label="Incluir na lista de espera" onClose={() => setOpen(false)} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/20 p-4">
      <div className="max-h-[90dvh] w-full max-w-lg space-y-3 overflow-auto rounded-2xl bg-white p-5 text-slate-900">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Incluir na lista de espera</h2><button type="button" className={button} aria-label="Fechar" onClick={() => setOpen(false)}><X className="size-4"/></button></div>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quem vai esperar">{["Contato já cadastrado", "Novo contato"].map((label, i) => <button key={label} type="button" aria-pressed={!!fresh === !!i} onClick={() => setFresh(i ? { name: "", phone: "" } : null)}
          className={`rounded-lg px-3 py-2 text-sm font-semibold ${!!fresh === !!i ? "bg-blue-700 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>{label}</button>)}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          {fresh ? <><label className="text-sm">Nome<input className={field} maxLength={120} value={fresh.name} onChange={e => setFresh({ ...fresh, name: e.target.value })}/></label>
            <label className="text-sm">WhatsApp com DDD<input className={field} type="tel" inputMode="tel" maxLength={24} value={fresh.phone} onChange={e => setFresh({ ...fresh, phone: e.target.value })}/></label></>
            : <><label className="text-sm">Buscar contato<input className={field} value={search} onChange={e => onSearch(e.target.value)}/></label>
            <label className="text-sm">Contato<select className={field} value={leadId} onChange={e => setLeadId(e.target.value)}><option value="">Escolha o contato</option>{leads.map(lead => <option key={lead.id} value={lead.id}>{lead.display_name ?? "Contato sem nome"}</option>)}</select></label></>}
          <label className="text-sm sm:col-span-2">Atendimento ou mesa<select className={field} value={choice} onChange={e => setChoice(e.target.value)}>{choices.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
          <label className="text-sm">Do dia<input className={field} type="date" min={today} value={first} onChange={e => { setFirst(e.target.value); if (last < e.target.value) setLast(e.target.value); }}/></label>
          <label className="text-sm">Até o dia<input className={field} type="date" min={first || today} value={last} onChange={e => setLast(e.target.value)}/></label>
          <label className="text-sm">Horário que serve<select className={field} value={part} onChange={e => setPart(e.target.value)}>{parts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {table && <label className="text-sm">Quantas pessoas?<input className={field} type="number" inputMode="numeric" min={1} max={100} value={party || ""} onChange={e => setParty(Number(e.target.value))}/></label>}
          {part === "custom" && <div className="grid grid-cols-2 gap-3 sm:col-span-2"><label className="text-sm">Das<input className={field} type="time" value={from} onChange={e => setFrom(e.target.value)}/></label><label className="text-sm">Até<input className={field} type="time" value={to} onChange={e => setTo(e.target.value)}/></label></div>}
        </div>
        <button type="button" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={saving || !ready} onClick={add}>{saving ? "Salvando…" : "Incluir"}</button>
      </div>
    </DialogFrame>}
  </div>;
}
