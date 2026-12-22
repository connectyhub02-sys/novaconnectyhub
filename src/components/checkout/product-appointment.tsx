"use client";
import { WhatsAppBrandIcon } from "@/components/marketing/brand-icons";
import { useState } from "react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { DateCalendar } from "@/components/ui/date-calendar";
import { calendarDate, shiftDate } from "@/lib/automations/calendar-view";

export function TableBookingLink({ href }: { href?: string | null }) {
  if (!href) return null;
  return <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-y border-emerald-100 bg-emerald-50 px-4 py-3 text-center text-sm text-emerald-950">
    <span>Quer comer aqui?</span>
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-full bg-emerald-800 px-5 py-2 font-semibold text-white hover:bg-emerald-900"><WhatsAppBrandIcon className="mr-2 shrink-0" size={20}/>Reservar mesa pelo WhatsApp</a>
  </div>;
}

export function ProductAppointment({ productId, whatsappOnly, whatsappHref, enabled = false, label = "Agendar atendimento", contactHref, compact = false }: { productId: string; whatsappOnly?: boolean; whatsappHref?: string | null; enabled?: boolean; label?: string; contactHref?: string | null; compact?: boolean }) {
  const [available, setAvailable] = useState(enabled), [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [slots, setSlots] = useState<Array<{ starts_at: string; ends_at: string }>>([]);
  const [timezone, setTimezone] = useState("America/Sao_Paulo"), [selected, setSelected] = useState("");
  const [date, setDate] = useState(""), [name, setName] = useState(""), [phone, setPhone] = useState("");
  const [message, setMessage] = useState(""), [booked, setBooked] = useState(false);
  const [capacity, setCapacity] = useState<number | null>(null), [party, setParty] = useState(1);
  async function load(from = date, size = party) {
    setBusy(true); setReady(false); setMessage(""); setSelected(""); setSlots([]);
    try {
      const response = await fetch(`/api/public/sales-catalog/products/${productId}/appointments?party=${size}${from ? `&day=${encodeURIComponent(from)}` : ""}`, { cache: "no-store" });
      const data = await response.json();
      if (data.enabled === false) setAvailable(false);
      if (!response.ok) throw new Error(data.error);
      if (data.contactRequired) { setMessage("Solicite atendimento para combinar um horário."); return; }
      const zone = data.timezone ?? "America/Sao_Paulo";
      const chosenDay = data.day || from || calendarDate(new Date(), zone);
      const daySlots = data.slots.filter((slot: { starts_at: string }) => calendarDate(slot.starts_at, zone) === chosenDay);
      setCapacity(data.capacity ?? null); setDate(chosenDay); setSlots(daySlots); setTimezone(zone); setReady(true);
      if (!daySlots.length) setMessage(data.contactRequired ? "Solicite atendimento para combinar um horário." : "Nenhum horário disponível neste dia. Escolha outra data ou solicite atendimento.");
    } catch (error) { setSlots([]); setMessage(error instanceof Error ? error.message : "Agenda indisponível."); }
    finally { setBusy(false); }
  }
  async function reserve() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/public/sales-catalog/products/${productId}/appointments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, startsAt: selected, partySize: party }) });
      const data = await response.json();
      if (data.enabled === false) { setAvailable(false); setReady(false); setSelected(""); setSlots([]); }
      if (!response.ok) throw new Error(data.error);
      setBooked(true); setMessage(`Agendamento confirmado para ${new Date(data.startsAt).toLocaleString("pt-BR", { timeZone: timezone, dateStyle: "short", timeStyle: "short" })}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível agendar."); }
    finally { setBusy(false); }
  }
  if (whatsappOnly) return whatsappHref
    ? <a className="mt-3 flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-800 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-900" href={whatsappHref} target="_blank" rel="noopener noreferrer"><WhatsAppBrandIcon className="mr-2 shrink-0" size={20}/>{label}</a>
    : <p className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">Agendamento pelo WhatsApp indisponível no momento.</p>;
  return <div className={compact ? "mt-2 w-full" : "mt-5"}>
    {available ? <button type="button" className={compact ? "min-h-10 w-full rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800" : "min-h-12 w-full rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white"} onClick={() => { setOpen(true); if (!booked) void load(); }}>{label}{whatsappHref ? " no site" : ""}</button> : <div className="rounded-xl bg-slate-100 p-4 text-sm text-slate-700"><p>Agendamento online indisponível no momento.</p>{contactHref ? <a href={contactHref} className="mt-2 inline-block font-semibold text-blue-700">Solicitar atendimento pelo WhatsApp</a> : null}</div>}
    {whatsappHref && <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-h-11 items-center justify-center rounded-xl border border-emerald-700 bg-white px-2 text-center text-sm font-semibold text-emerald-800"><WhatsAppBrandIcon className="mr-2 shrink-0" size={20}/>Agendar pelo WhatsApp</a>}
    {open ? <DialogFrame onClose={() => setOpen(false)} aria-label={label} className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-slate-900"><div className="flex justify-between gap-4"><h2 className="text-lg font-semibold">{label}</h2><button onClick={() => setOpen(false)} aria-label="Fechar agenda">✕</button></div>
      {!booked && available && ready ? <>
        <p className="mt-2 text-sm">Escolha um horário disponível. Horários de {timezone.split("/").at(-1)?.replaceAll("_", " ")}.</p>
        {capacity && <label className="mt-3 block text-sm font-medium">Quantas pessoas vão à mesa?
          <select className="ml-2 rounded-lg border p-2" disabled={busy} value={party} onChange={event => {
            const size = Number(event.target.value); setParty(size); void load(date, size);
          }}>{Array.from({length: capacity}, (_, i) => <option key={i} value={i+1}>{i+1}</option>)}</select>
        </label>}
        <div className="my-3"><DateCalendar key={timezone} value={date} min={calendarDate(new Date(), timezone)} max={shiftDate(calendarDate(new Date(), timezone), 89)} disabled={busy} onChange={day => { setDate(day); void load(day); }} /></div>
        <p className="mb-2 text-sm font-medium">{date ? `Horários em ${new Date(`${date}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "numeric", month: "long" })}` : "Escolha uma data"}</p>
        <div className="grid max-h-60 grid-cols-3 gap-2 overflow-auto">{slots.map(slot => <button disabled={busy} key={slot.starts_at} onClick={() => setSelected(slot.starts_at)} aria-pressed={selected === slot.starts_at} className={`min-h-11 rounded-lg border p-2 text-sm ${selected === slot.starts_at ? "bg-blue-700 text-white" : "bg-white hover:bg-blue-50"}`}>{new Date(slot.starts_at).toLocaleTimeString("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" })}</button>)}</div>
        {selected ? <form className="mt-4 grid gap-3" onSubmit={event => { event.preventDefault(); void reserve(); }}><label>Nome<input required maxLength={120} value={name} onChange={event => setName(event.target.value)} className="block w-full rounded border p-2" /></label><label>WhatsApp com código do país<input required type="tel" placeholder="55 67 99999-9999" value={phone} onChange={event => setPhone(event.target.value)} className="block w-full rounded border p-2" /></label><button disabled={busy} className="rounded bg-blue-700 p-3 font-semibold text-white">{busy ? "Confirmando…" : "Confirmar agendamento"}</button></form> : null}
      </> : null}
      {busy && !selected ? <p role="status">Consultando horários…</p> : null}
      {message ? <p className="mt-3 text-sm" role="status">{message}</p> : null}
      {contactHref ? <a href={contactHref} className="mt-4 inline-block text-sm font-semibold text-blue-700">Solicitar atendimento pelo WhatsApp</a> : null}
      </div>
    </DialogFrame> : null}
  </div>;
}
