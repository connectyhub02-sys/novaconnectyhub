"use client";
import { useEffect, useState } from "react";
import { Panel, NeonBadge } from "./panel-primitives";
import type { AgendaResource, AgendaBooking } from "@/lib/automations/agenda";
import { BookingSync, type CalendarConnection } from "./agenda-google";
import { AgendaSetup, DeactivateAgenda, type AgendaSettings } from "./agenda-setup";
import type { AgendaTeam } from "@/lib/automations/agenda-team";
import { agendaLocalInstant, calendarDate, shiftDate } from "@/lib/automations/calendar-view";
import { poolChoices, resourceNames } from "@/lib/automations/agenda-pool";
import { AgendaSeriesList } from "./agenda-series";
import { seriesRhythm, skippedText, type AgendaSeries, type SkippedDay } from "@/lib/automations/agenda-series-view";
import { AgendaPayments, BookingCharge, type AgendaCharging } from "./agenda-charges";
import type { AgendaCharge } from "@/lib/automations/agenda-charge-view";
import { AgendaWaitlist } from "./agenda-waitlist";
import { PanelTabs } from "./panel-tabs";
import type { WaitlistEntry } from "@/lib/automations/agenda-waitlist-view";
import { AgendaCalendar } from "./agenda-calendar";
import { DialogFrame } from "@/components/ui/dialog-frame";

import { CalendarDays, CircleDollarSign, Hourglass, Repeat, Lock, Plus, Settings2, RefreshCw, X } from "lucide-react";
type Agenda = {
  settings: AgendaSettings;
  google?: CalendarConnection[];
  team?: AgendaTeam;
  waitlist?: WaitlistEntry[];
  series?: AgendaSeries[];
  charges?: AgendaCharge[];
  charging?: AgendaCharging;
  resources: AgendaResource[];
  /** Removed ones, only to name what was booked with them. */
  past?: Array<{ id: string; name: string; service_name: string }>;
  bookings: AgendaBooking[];
  notices?: Array<{
    id: string;
    audience: string;
    source?: string;
    kind: string;
    status: string;
    due_at: string;
    reason: string | null;
  }>;
};
const field =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800";
const button =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 disabled:opacity-50";
export function CustomerAgendaPanel({
  companyId,
  agentId,
}: {
  companyId: string;
  agentId?: string;
}) {
  const [agenda, setAgenda] = useState<Agenda | null>(null),
    [leads, setLeads] = useState<
      Array<{ id: string; display_name: string | null }>
    >([]);
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [revision, setRevision] = useState(0);
  const [view, setView] = useState<"calendar" | "series" | "waitlist" | "payments">("calendar");
  const [weeks, setWeeks] = useState(0), [lastDay, setLastDay] = useState(""), [plan, setPlan] = useState<{ made: string[]; skipped: SkippedDay[]; startsAt: string } | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false), [setupKey, setSetupKey] = useState(0);
  const [googleResult,setGoogleResult]=useState("");
  useEffect(()=>{
    const url=new URL(window.location.href);
    const result=url.searchParams.get("agendaGoogle");
    if(!result) return;
    url.searchParams.delete("agendaGoogle");

    const messages:Record<string,string>={
      connected:"Calendário conectado. Ative o Meet abaixo se o atendimento for online.",
      account:"Use a mesma conta para reconectar. Para trocar de conta, desconecte a anterior.",
      permission:"O Google não concedeu acesso aos eventos. Confira a permissão de agenda na conta escolhida. Se aparecer o aviso de app não verificado, volte à segurança e conclua sem o Google.",
      api_disabled:"A API do Google Agenda está desativada na plataforma. Avise o suporte. Você pode continuar sem conectar.",
      identity:"Não foi possível confirmar o e-mail da conta Google. Use uma conta com e-mail verificado.",
      google_unavailable:"O Google está temporariamente indisponível. Tente conectar novamente mais tarde.",
      denied:"Conexão não autorizada. Se o Google avisou que o app não foi verificado, aguarde a verificação. Você pode usar a agenda sem o Meet.",
    };
    const timer=setTimeout(()=>{window.history.replaceState(window.history.state,"",url);setGoogleResult(messages[result]??"Não foi possível conectar o calendário. Tente novamente.");setSettingsOpen(true);},0);
    return ()=>clearTimeout(timer);
  },[]);
  const [blockOpen, setBlockOpen] = useState(false), [blockTitle, setBlockTitle] = useState(""), [blockEnd, setBlockEnd] = useState("");
  const [leadId, setLeadId] = useState(""),
    [resourceId, setResourceId] = useState(""),
    [party, setParty] = useState(1),
    [from, setFrom] = useState(""),
    [slots, setSlots] = useState<Array<{ starts_at: string; ends_at: string; resource_id?: string; joined_resources?: string[] }> | null>(
      null,
    ),
    [requestKey, setRequestKey] = useState("");
  const [search, setSearch] = useState("");
  const [newContact, setNewContact] = useState<{ name: string; phone: string } | null>(null), [day, setDay] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<AgendaBooking | null>(null);
  const [checkedAt, setCheckedAt] = useState(() => Date.now());
  const [rescheduling, setRescheduling] = useState<AgendaBooking | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        fetch(
          `/api/dashboard/agenda?setup=true&companyId=${encodeURIComponent(companyId)}&search=${encodeURIComponent(search)}`,
          { signal: controller.signal, cache: "no-store" },
        )
          .then(async (response) => {
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            if (!controller.signal.aborted) {
              setAgenda(data);

              setLeads(data.leads ?? []);
              setCheckedAt(Date.now());
            }
          })
          .catch((failure) => {
            if (!controller.signal.aborted) setError(failure.message);
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false);
          });
      },
      search ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [companyId, revision, search]);
  async function googleAction(body:Record<string,unknown>){
    setError(""); setSaving(true);
    try {
      const result=await fetch("/api/dashboard/agenda/google",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,companyId})});
      const data=await result.json();
      if(!result.ok) throw new Error(data.error);
      if(data.url) window.location.assign(data.url);
      else {setGoogleResult("");refresh();}
      return true;
    } catch(e) {setError(e instanceof Error ? e.message : "Não foi possível atualizar o Google Agenda.");return false;}
    finally {setSaving(false);}
  }
  function refresh() {
    setError("");
    setLoading(true);
    setRevision((value) => value + 1);
  }
  async function action(payload: Record<string, unknown>) {
    setSaving(true);
    setError("");
    try {
      if (payload.localFrom) { payload.from = agendaLocalInstant(String(payload.localFrom), timezone); delete payload.localFrom; }
      if (payload.localStart) { payload.startsAt = agendaLocalInstant(String(payload.localStart), timezone); delete payload.localStart; }
      if (payload.localEnd) { payload.endsAt = agendaLocalInstant(String(payload.localEnd), timezone); delete payload.localEnd; }
      const response = await fetch("/api/dashboard/agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, agentId, ...payload }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.settings) {
        setAgenda(current => ({...data,team:current?.team,waitlist:current?.waitlist,series:current?.series,charges:current?.charges,charging:current?.charging,google:current?.google,notices:current?.notices}));
        if (!data.settings.enabled && ["set_enabled", "restart"].includes(String(payload.action))) { setSettingsOpen(false); setBookingOpen(false); setSlots(null); }
        setSelectedBooking(null);
        setRevision((value) => value + 1);
      }
      if (data.slots) setSlots(data.slots);
      return data;
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Não foi possível concluir.",
      );
      return null;
    } finally {
      setSaving(false);
    }
  }
  async function book(startsAt: string, acceptSkipped = false) {
    const repeat = !rescheduling && weeks > 0;
    const result = await action({
      action: rescheduling ? "reschedule" : "book",
      bookingId: rescheduling?.id,
      version: rescheduling?.version,
      ...(newContact && !rescheduling ? { contact: newContact } : { leadId }),
      resourceId: chosenId,
      any: anyone,
      partySize: isTable ? party : 1,
      startsAt,
      requestKey,
      ...(repeat ? { everyWeeks: weeks, lastDay: lastDay || undefined, acceptSkipped } : {}),
    });
    if (result?.plan) return setPlan({ ...result.plan, startsAt });
    if (!result) return;
    setBookingOpen(false);
    setSlots(null);
    setPlan(null);
    setRescheduling(null);
    if (repeat) setView("series");
  }
  const configured = agenda?.resources.some(r=>r.enabled && r.weekly_hours.length);
  const chosenId = resourceId.replace("any:", ""), anyone = resourceId.startsWith("any:");
  const isTable = agenda?.resources.find(r=>r.id===chosenId)?.kind==="table";
  const choices = poolChoices(agenda?.resources.filter(r=>r.enabled) ?? [], true).map(c => ({ value: (c.any ? "any:" : "") + c.id, label: c.label }));
  const timezone = agenda?.settings.timezone ?? "America/Sao_Paulo";
  const when = (date: string) =>
    new Date(date).toLocaleString("pt-BR", {
      timeZone: timezone,
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  if (!agenda && loading) return <Panel title="Agenda" tone="green"><p role="status" className="py-10 text-center text-sm text-slate-600">Carregando agenda…</p></Panel>;
  // Outside both screens, so turning the agenda on in the middle of the setup does not restart it.
  const setup = settingsOpen && agenda?.team && <AgendaSetup key={`setup-${setupKey}`} charging={agenda.charging} today={calendarDate(new Date(checkedAt).toISOString(), timezone)} googleResult={googleResult} google={agenda.google} googleAction={googleAction} settings={agenda.settings} resources={agenda.resources} team={agenda.team}
    saving={saving} error={error} action={action} onRestarted={()=>{setSetupKey(key=>key+1);setSettingsOpen(true);}} onClose={()=>{setSettingsOpen(false);setGoogleResult("");setError("");}}/>;
  if (!agenda?.settings.enabled) return <>
    <Panel key="off" title="Agenda" tone="green">
      <div className="mx-auto max-w-xl py-10 text-center">
        <h2 className="text-xl font-semibold text-slate-800">{agenda?.resources.length ? "Agenda desativada" : "Ative a agenda da sua empresa"}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">{agenda?.resources.length ? "Seus atendimentos e horários estão guardados. Ao ativar, você confere tudo antes de voltar a aceitar reservas." : "Vamos configurar seu primeiro atendimento passo a passo. Você escolhe a duração, os dias e como receber reservas."}</p>
        <button type="button" className="mt-6 rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50" disabled={loading || saving || !agenda?.team} onClick={() => { setError(""); setSettingsOpen(true); }}>{loading ? "Carregando…" : "Ativar agenda"}</button>
        {error && !settingsOpen ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
        {error && !agenda ? <button className={`${button} mt-3`} onClick={refresh}>Tentar novamente</button> : null}
      </div>
    </Panel>
    {setup}
  </>;
  return <>
    <Panel
      key="on"
      title="Seu calendário"
      tone="green"
      action={
        <NeonBadge tone={configured ? "green" : "amber"}>
          {loading
            ? "Carregando"
            : error
              ? "Verificar"
              : agenda?.settings.enabled
                ? configured ? "Ativa" : "Ativa · falta configurar"
                : "Desativada"}
        </NeonBadge>
      }
    >
      <div className="space-y-4">
        {!configured && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <div><h3 className="font-semibold text-blue-950">{agenda.resources.length?"Confira os atendimentos pausados":"Defina os primeiros horários"}</h3>
          <p className="text-sm text-slate-700">{agenda.team?.label} · Sem atendimento ativo com horários, não há vagas para reservar.</p></div>
          <button type="button" disabled={!agenda.team||saving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white" onClick={()=>{setError("");setSettingsOpen(true);}}>Configurar agenda</button>
        </div>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50" disabled={!configured || loading || saving} onClick={() => { setBookingOpen(true); setRescheduling(null); setSlots(null); setWeeks(0); setLastDay(""); setPlan(null); setError(""); setNewContact(null); setParty(2); setDay(calendarDate(new Date(), timezone)); setResourceId(choices[0]?.value ?? ""); setRequestKey(crypto.randomUUID()); }}><Plus className="size-4" />Criar compromisso</button>
          <button type="button" className={`${button} inline-flex items-center gap-2`} disabled={!agenda.team||saving} onClick={() => {setError("");setSettingsOpen(true);}}><Settings2 className="size-4" />Atendimentos e horários</button>
          <button type="button" className={`${button} inline-flex items-center gap-2`} disabled={!agenda.resources.length || saving} onClick={() => { setBlockOpen(true); setError(""); setResourceId("all"); setRequestKey(crypto.randomUUID()); }}><Lock className="size-4" />Bloquear período</button>
          <DeactivateAgenda saving={saving || loading} action={action} error={error}/>
          <button type="button" aria-label="Atualizar agenda" className={`${button} ml-auto`} disabled={loading || saving} onClick={refresh}><RefreshCw className="size-4" /></button>
        </div>
        {!settingsOpen && error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        {blockOpen && <DialogFrame aria-label="Bloquear período" onClose={() => setBlockOpen(false)} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/20 p-4">
          <div className="max-h-[90dvh] w-full max-w-lg space-y-3 overflow-auto rounded-2xl bg-white text-slate-900 p-5">
            <h2 className="text-lg font-semibold">Bloquear período</h2><p className="text-sm text-slate-600">Compromisso interno ou indisponibilidade, no fuso da empresa. Não envia avisos a contatos.</p>
            <label className="block text-sm">Atendimento<select className={field} value={resourceId} onChange={e => setResourceId(e.target.value)}><option value="all">Tudo (fechar a casa)</option>{agenda.resources.map(r => <option key={r.id} value={r.id}>{r.name} · {r.service_name}</option>)}</select></label>
            <label className="block text-sm">Motivo<input className={field} value={blockTitle} onChange={e => setBlockTitle(e.target.value)} /></label>
            <label className="block text-sm">Início<input type="datetime-local" className={field} value={from} onChange={e => setFrom(e.target.value)} /></label>
            <label className="block text-sm">Fim<input type="datetime-local" className={field} value={blockEnd} onChange={e => setBlockEnd(e.target.value)} /></label>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={saving || !resourceId || !from || !blockEnd || !blockTitle} onClick={async () => { if (await action({ action: "block", resourceId, title: blockTitle, localStart: from, localEnd: blockEnd, requestKey })) setBlockOpen(false); }}>Salvar bloqueio</button>
            <button className={`${button} ml-2`} onClick={() => setBlockOpen(false)}>Cancelar</button>
          </div>
        </DialogFrame>}
        {bookingOpen && <DialogFrame aria-label={rescheduling ? "Remarcar compromisso" : "Criar compromisso"} onClose={() => setBookingOpen(false)} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/20 p-4">
        <div className="max-h-[90dvh] w-full max-w-2xl space-y-3 overflow-auto rounded-2xl bg-white text-slate-900 p-5">
          <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{rescheduling ? "Remarcar compromisso" : "Criar compromisso"}</h2><button className={button} aria-label="Fechar compromisso" onClick={() => setBookingOpen(false)}><X className="size-4" /></button></div>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {rescheduling ? <p className="text-sm text-slate-600">{rescheduling.lead?.display_name ?? leads.find(l => l.id === leadId)?.display_name ?? "Contato cadastrado"} · {resourceNames([rescheduling.resource_id, ...(rescheduling.joined_resources ?? [])], agenda.resources)}. {isTable ? "Se a mesa estiver ocupada no novo horário, o sistema escolhe outra." : ""}</p> : <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Quem vai">
              {(["Contato já cadastrado", "Novo contato"] as const).map((label, i) => <button key={label} type="button" aria-pressed={!!newContact === !!i} onClick={() => setNewContact(i ? { name: "", phone: "" } : null)}
                className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${!!newContact === !!i ? "bg-blue-700 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>{label}</button>)}
            </div>
            {newContact ? <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Nome<input className={field} maxLength={120} value={newContact.name} onChange={e => setNewContact({ ...newContact, name: e.target.value })}/></label>
              <label className="text-sm">WhatsApp com DDD<input className={field} type="tel" inputMode="tel" maxLength={24} placeholder="(67) 99999-9999" value={newContact.phone} onChange={e => setNewContact({ ...newContact, phone: e.target.value })}/></label>
            </div> : <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Buscar contato<input className={field} value={search} onChange={e => setSearch(e.target.value)}/></label>
              <label className="text-sm">Contato<select className={field} value={leadId} onChange={e => setLeadId(e.target.value)}>
                <option value="">Escolha o contato</option>{leads.map(lead => <option key={lead.id} value={lead.id}>{lead.display_name ?? "Contato sem nome"}</option>)}</select></label>
            </div>}
          </>}
          <div className="grid gap-3 sm:grid-cols-2">
            {!rescheduling && <label className="text-sm sm:col-span-2">Atendimento ou mesa<select className={field} value={resourceId} onChange={e => { setResourceId(e.target.value); setSlots(null); setPlan(null); }}>
              <option value="">Escolha o atendimento ou mesa</option>{choices.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>}
            <label className="text-sm">Dia<input className={field} type="date" min={calendarDate(new Date(), timezone)} value={day} onChange={e => { setDay(e.target.value); setSlots(null); setPlan(null); }}/></label>
            {isTable && <label className="text-sm">Quantas pessoas?<input className={field} type="number" inputMode="numeric" min={1} max={100} value={party || ""} onChange={e => { setParty(Number(e.target.value)); setSlots(null); setPlan(null); }}/></label>}
          </div>
          {!rescheduling && <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Repetir<select className={field} value={weeks} onChange={e => { setWeeks(Number(e.target.value)); setPlan(null); }}>
              <option value={0}>Só esse dia</option><option value={1}>Toda semana, no mesmo horário</option><option value={2}>A cada 2 semanas</option><option value={3}>A cada 3 semanas</option><option value={4}>A cada 4 semanas</option></select></label>
            {weeks > 0 && <label className="text-sm">Até o dia (opcional)<input className={field} type="date" min={day} value={lastDay} onChange={e => { setLastDay(e.target.value); setPlan(null); }}/></label>}
          </div>}
          <button type="button" className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" disabled={saving || !resourceId || !day || (isTable && !party)}
            onClick={() => action({ action: "availability", bookingId: rescheduling?.id, resourceId: chosenId, any: anyone, day, localFrom: `${shiftDate(day, -1)}T00:00`, partySize: isTable ? party : 1 })}>
            {saving ? "Aguarde…" : "Ver horários livres"}</button>
          {plan && <div role="alert" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <p className="font-semibold">Alguns dias ficam de fora</p>
            <p>{skippedText(plan.skipped)}. Os outros {plan.made.length} dias das próximas semanas estão livres.</p>
            <div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white disabled:opacity-50" disabled={saving} onClick={() => book(plan.startsAt, true)}>Marcar assim mesmo</button>
              <button type="button" className={button} disabled={saving} onClick={() => setPlan(null)}>Escolher outra hora</button></div>
          </div>}
          {slots && !plan && <div>
            <p className="mb-2 text-sm font-medium">{slots.length ? "Toque no horário para reservar" : "Nenhum horário livre nesse dia. Escolha outra data."}</p>
            {slots.length > 0 && !rescheduling && !(newContact ? newContact.name.trim() && newContact.phone.trim() : leadId) && <p className="mb-2 text-sm text-amber-800">Informe o contato para liberar os horários.</p>}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {slots.map((slot) => (
              <button
                type="button"
                key={slot.starts_at}
                title={anyone || isTable ? resourceNames([slot.resource_id ?? "", ...(slot.joined_resources ?? [])], agenda.resources) : undefined}
                disabled={saving || (!rescheduling && !(newContact ? newContact.name.trim() && newContact.phone.trim() : leadId))}
                className="min-h-9 rounded-lg border border-blue-300 bg-blue-50 px-2 text-sm font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-50"
                onClick={() => book(slot.starts_at)}
              >
                {new Date(slot.starts_at).toLocaleTimeString("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" })}
                {(anyone || isTable) && slot.resource_id && <span className="block truncate text-[11px] font-normal">{slot.joined_resources?.length ? `${slot.joined_resources.length + 1} mesas juntas` : resourceNames([slot.resource_id], agenda.resources)}</span>}
              </button>
            ))}
            </div>
          </div>}
        </div>
        </DialogFrame>}
        <PanelTabs label="Agenda" value={view} onChange={setView} items={[{ id: "calendar", label: "Calendário", icon: CalendarDays }, { id: "series", label: `Horários fixos${agenda.series?.length ? ` (${agenda.series.length})` : ""}`, icon: Repeat, iconColor: "#6d28d9" }, { id: "waitlist", label: `Lista de espera${agenda.waitlist?.length ? ` (${agenda.waitlist.length})` : ""}`, icon: Hourglass, iconColor: "#b45309" }, { id: "payments", label: `Pagamentos${agenda.charges?.some(c => c.money === "refund_due") ? ` (${agenda.charges.filter(c => c.money === "refund_due").length} a devolver)` : ""}`, icon: CircleDollarSign, iconColor: "#047857", hidden: !agenda.charging?.allowed && !agenda.charges?.length }]}/>
        {view === "series" && <AgendaSeriesList series={agenda.series ?? []} bookings={agenda.bookings} resources={agenda.resources} timezone={timezone} saving={saving} action={action}/>}
        {view === "waitlist" && <AgendaWaitlist entries={agenda.waitlist ?? []} resources={agenda.resources} timezone={timezone} today={calendarDate(new Date(checkedAt).toISOString(), timezone)} minutes={agenda.settings.waitlist_minutes ?? 0}
          choices={choices} leads={leads} search={search} onSearch={setSearch} saving={saving} error={error} action={action}/>}
        {view === "payments" && <AgendaPayments charges={agenda.charges ?? []} bookings={agenda.bookings} resources={agenda.resources} timezone={timezone} saving={saving} action={action}/>}
        {view === "calendar" && <AgendaCalendar companyId={companyId} timezone={timezone} resources={agenda.resources} past={agenda.past} revision={revision} onSelect={setSelectedBooking} />}
        {selectedBooking && <DialogFrame aria-label="Detalhes do compromisso" onClose={() => setSelectedBooking(null)} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/20 p-4">
        <div className="grid max-h-[85dvh] w-full max-w-xl gap-2 overflow-auto rounded-2xl bg-white text-slate-900 p-4">
          {agenda && selectedBooking && [agenda.bookings.find(b=>b.id===selectedBooking.id) ?? selectedBooking].map((booking) => (
            <div
              key={booking.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
            >
              <div className="text-sm">
                <button type="button" className="mb-2 text-xs text-blue-700 underline" onClick={() => setSelectedBooking(null)}>Fechar detalhes</button>
                <p className="font-medium">
                  {when(booking.starts_at)} ·{" "}
                  {booking.block_group ? "Tudo fechado" : resourceNames([booking.resource_id, ...(booking.joined_resources ?? [])], [...agenda.resources, ...(agenda.past ?? [])])}
                  {booking.party_size > 1 ? ` · ${booking.party_size} pessoas` : ""}
                </p>
                {booking.series_id && <p className="my-1 inline-flex items-center gap-1.5 rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-800"><Repeat className="size-3.5 shrink-0"/>{agenda.series?.find(s => s.id === booking.series_id) ? `Horário fixo: ${seriesRhythm(agenda.series.find(s => s.id === booking.series_id)!)}` : "Horário fixo encerrado"}</p>}
                {booking.series_id && booking.status === "booked" && <p className="text-xs text-slate-500">Remarcar ou cancelar aqui muda só este dia.</p>}
                <BookingCharge booking={booking} charges={agenda.charges ?? []} saving={saving} action={action}/>
                <BookingSync booking={booking} run={googleAction} saving={saving} canManage={!!agenda.google}/>
                <p className="text-slate-500">
                  {booking.lead?.display_name ??
                    leads.find((lead) => lead.id === booking.lead_id)
                      ?.display_name ??
                    "Contato cadastrado"}{" "}
                  ·{" "}
                  {
                    (
                      {
                        blocked: "Bloqueado",
                        booked: "Reservado",
                        cancelled: "Cancelado",
                        completed: "Realizado",
                        no_show: "Não compareceu",
                      } as Record<string, string>
                    )[booking.status]
                  }
                  {booking.confirmed_at ? " · Confirmado" : ""}
                </p>
              </div>
              {booking.status === "blocked" && <button className={button} disabled={saving} onClick={() => action({ action: "unblock", blockId: booking.id })}>Liberar período</button>}
              {booking.status === "booked" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={button}
                    disabled={saving}
                    onClick={() => {
                      setRescheduling(booking);
                      setLeadId(booking.lead_id);
                      setResourceId(booking.resource_id);
                      setParty(booking.party_size);
                      setDay(calendarDate(booking.starts_at, timezone));
                      setNewContact(null);
                      setSlots(null);
                      setRequestKey(crypto.randomUUID());
                      setBookingOpen(true);
                      setSelectedBooking(null);
                    }}
                  >
                    Remarcar
                  </button>
                  {!booking.confirmed_at && (
                    <button
                      type="button"
                      className={button}
                      disabled={saving}
                      onClick={() =>
                        action({
                          action: "confirm",
                          bookingId: booking.id,
                          version: booking.version,
                        })
                      }
                    >
                      Confirmar
                    </button>
                  )}
                  {Date.parse(booking.starts_at) <= checkedAt && (
                    <>
                      <button
                        type="button"
                        className={button}
                        disabled={saving}
                        onClick={() =>
                          action({
                            action: "complete",
                            bookingId: booking.id,
                            version: booking.version,
                          })
                        }
                      >
                        Realizado
                      </button>
                      <button
                        type="button"
                        className={button}
                        disabled={saving}
                        onClick={() =>
                          action({
                            action: "no_show",
                            bookingId: booking.id,
                            version: booking.version,
                          })
                        }
                      >
                        Não compareceu
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className={button}
                    disabled={saving}
                    onClick={() =>
                      action({
                        action: "cancel",
                        bookingId: booking.id,
                        version: booking.version,
                      })
                    }
                  >
                    {agenda.charges?.some(c => c.booking_id === booking.id && c.money === "held") ? "Cancelar e devolver" : "Cancelar"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        </DialogFrame>}
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="text-sm">Avisos da agenda</div>
          <div className="mt-2 space-y-2">
            {!agenda?.notices?.length && (
              <p className="text-xs text-slate-500">
                Lembretes e avisos aos responsáveis aparecerão aqui.
              </p>
            )}
            {agenda?.notices?.map((notice) => (
              <div
                key={notice.id}
                className="rounded border border-slate-100 p-2 text-xs"
              >
                <span className="font-medium">
                  {notice.kind==="reminder"?"Lembrete · ":notice.kind==="presence"?"Confirmação de presença · ":notice.kind==="meet"?"Google Meet · ":notice.kind==="invite"?"Agendamento · ":notice.kind==="event:rescheduled"?"Remarcação · ":""}{notice.audience === "lead" ? "Cliente" : "Responsável"} ·{" "}
                  {
                    (
                      {
                        pending: "Programado",
                        processing: "Preparando",
                        sending: "Enviando",
                        sent: "Aceito pelo WhatsApp",
                        skipped: "Cancelado após atualização",
                        failed: "Precisa de atenção",
                        uncertain: "Entrega sem confirmação",
                      } as Record<string, string>
                    )[notice.status]
                  }
                </span>
                {notice.status === "failed" && <button className={`${button} ml-2`} disabled={saving} onClick={() => action({ action: "retry_notice", source: notice.source, noticeId: notice.id })}>Tentar aviso novamente</button>}
                <p className="text-slate-500">
                  {when(notice.due_at)}
                  {notice.reason === "missing_responsible_agent"
                    ? " · Vincule o atendimento a um agente com responsável cadastrado."
                    : notice.reason === "original_attendance_unavailable"
                      ? " · O agente ou WhatsApp original do atendimento está indisponível. Nenhum outro remetente foi usado."
                    : notice.reason === "whatsapp_unavailable"
                      ? " · Confira a conexão do agente."
                      : notice.status === "uncertain"
                        ? " · Confira a conversa antes de reenviar manualmente."
                        : ""}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Panel>
    {setup}
  </>;
}
