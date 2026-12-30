"use client";
import { useState } from "react";
import { Banknote, CheckCircle2, CircleDollarSign, Gift, Receipt, RotateCcw, Ticket, TriangleAlert, Undo2, Wallet } from "lucide-react";
import type { AgendaBooking, AgendaResource } from "@/lib/automations/agenda";
import { agendaGroups, resourceNames } from "@/lib/automations/agenda-pool";
import { chargeExplained, chargeModes, chargeNames, chargeRules, chargeState, hoursText, minimumCharge, reais, refundReasons, refundRule, type AgendaCharge, type ChargeAudience, type ChargeMode } from "@/lib/automations/agenda-charge-view";
import { PanelTabs } from "./panel-tabs";

export type AgendaCharging = { allowed: boolean; ready: boolean; canRelease: boolean };
type Action = (payload: Record<string, unknown>) => Promise<unknown>;
const field = "mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-blue-500";
const button = "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const primary = "inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const marks: Record<ChargeMode, [typeof Gift, string]> = { free: [Gift, "text-emerald-600"], deposit: [Wallet, "text-blue-600"], full: [Receipt, "text-violet-600"], fee: [Ticket, "text-orange-600"] };
const audiences: Array<[ChargeAudience, string]> = [["all", "Todos os clientes"], ["new_or_missed", "Novos e quem já faltou"], ["missed", "Só quem já faltou"]];
const deadlines = [0, 2, 6, 12, 24, 48, 72, 168], holds = [15, 30, 60, 120];

function ServiceCharge({ group, ready, saving, action, onSaved }: { group: AgendaResource[]; ready: boolean; saving: boolean; action: Action; onSaved: (text: string) => void }) {
  const [first] = group, rule = chargeRules(group), table = first.kind === "table";
  const [mode, setMode] = useState<ChargeMode>(rule?.mode ?? "free");
  const [amount, setAmount] = useState(rule ? rule.amount.toFixed(2).replace(".", ",") : "");
  const [perPerson, setPerPerson] = useState(rule?.perPerson ?? false);
  const [audience, setAudience] = useState<ChargeAudience>(rule?.audience ?? "all");
  const [hours, setHours] = useState(rule?.refundHours ?? 24);
  const value = /^\d{1,5}([.,]\d{1,2})?$/.test(amount.trim()) ? Number(amount.trim().replace(",", ".")) : 0, valid = mode === "free" || value >= minimumCharge && value <= 50000;
  const changed = mode !== (rule?.mode ?? "free") || mode !== "free" && (value !== rule?.amount || perPerson !== rule?.perPerson || audience !== rule?.audience || hours !== rule?.refundHours);
  return <section className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
    <h4 className="font-semibold">{first.service_name || first.name}</h4>
    <div role="radiogroup" aria-label={`Como reservar ${first.service_name}`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">{chargeModes.map(({ id, label }) => {
      const [Icon, tone] = marks[id];
      return <button key={id} type="button" role="radio" aria-checked={mode === id} disabled={saving || id !== "free" && !ready && mode !== id} onClick={() => setMode(id)}
        className={`flex min-h-10 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold disabled:opacity-50 ${mode === id ? "border-blue-600 bg-blue-50 text-blue-900" : "border-slate-200 text-slate-700"}`}><Icon className={`size-4 shrink-0 ${tone}`} aria-hidden="true"/>{label}</button>;
    })}</div>
    <p className="text-slate-600">{chargeModes.find(item => item.id === mode)!.help}</p>
    {mode !== "free" && <>
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr_1fr]">
        <label className="font-medium">Valor (R$)<input className={field} inputMode="decimal" maxLength={8} placeholder="50,00" value={amount} onChange={e => setAmount(e.target.value)}/></label>
        <label className="font-medium">Quem paga<select className={field} value={audience} onChange={e => setAudience(e.target.value as ChargeAudience)}>{audiences.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="font-medium">Devolve se cancelar<select className={field} value={hours} onChange={e => setHours(Number(e.target.value))}>{[...new Set([...deadlines, hours])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n ? `até ${hoursText(n)} antes` : "a qualquer hora antes"}</option>)}</select></label>
      </div>
      {table && <label className="flex items-center gap-2 font-medium"><input type="checkbox" className="size-4 accent-blue-700" checked={perPerson} onChange={e => setPerPerson(e.target.checked)}/>Valor por pessoa</label>}
      {valid ? <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700"><b>O cliente ouve antes de pagar:</b> {chargeExplained(mode, value, table && perPerson)}. {refundRule(hours)}</p>
        : amount && <p role="alert" className="text-xs text-rose-700">Informe um valor de {reais(minimumCharge)} a R$ 50.000,00.</p>}
    </>}
    {changed && <button type="button" className={primary} disabled={saving || !valid} onClick={async () => {
      if (await action({ action: "set_charge_rules", resourceIds: group.map(r => r.id), mode, amount: mode === "free" ? null : value, perPerson: table && perPerson, audience, refundHours: hours }))
        onSaved(mode === "free" ? `${first.service_name}: reserva grátis.` : `${first.service_name}: ${chargeNames[mode].toLowerCase()} de ${reais(value)}. Vale para as próximas reservas.`);
    }}>{saving ? "Salvando…" : "Salvar"}</button>}
  </section>;
}

/** Settings: how each service is reserved. */
export function ChargeSettings({ charging, resources, hold, saving, action, onSaved }: { charging: AgendaCharging; resources: AgendaResource[]; hold: number; saving: boolean; action: Action; onSaved: (text: string) => void }) {
  return <div className="space-y-4">
    {charging.canRelease && <label className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50 p-3"><input type="checkbox" className="mt-1 size-4 accent-violet-700" checked={charging.allowed} disabled={saving} onChange={e => void action({ action: "release_charges", allowed: e.target.checked })}/>
      <span><b>Liberar reserva paga para esta empresa</b><span className="block text-slate-600">Só a administração vê esta opção. Desligada, todas as reservas continuam grátis.</span></span></label>}
    {charging.allowed && <>
      <p className="text-slate-600">O agente explica o valor e a regra, e só gera o Pix se o cliente aceitar. O dinheiro cai direto na conta da empresa. As reservas que a equipe faz no painel não são cobradas.</p>
      {!charging.ready && <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-amber-900"><TriangleAlert className="mt-0.5 size-4 shrink-0"/>Conecte a conta Asaas da empresa em Integrações para cobrar pela reserva.</p>}
      {agendaGroups(resources).map(group => <ServiceCharge key={JSON.stringify([group[0].id, chargeRules(group)])} group={group} ready={charging.ready} saving={saving} action={action} onSaved={onSaved}/>)}
      <label className="block font-medium">Guardar o horário enquanto o cliente paga
        <select className={field} value={hold} disabled={saving} onChange={async e => { if (await action({ action: "set_charge_hold", minutes: Number(e.target.value) })) onSaved("Prazo do Pix atualizado."); }}>{holds.map(n => <option key={n} value={n}>{n < 60 ? `${n} minutos` : hoursText(n / 60)}</option>)}</select></label>
      <p className="text-xs text-slate-600">Sem pagamento no prazo, o Pix é cancelado e o horário volta a ficar livre. A regra de devolução é da sua empresa: confira com seu advogado ou contador antes de cobrar.</p>
    </>}
  </div>;
}

const problems: Record<string, string> = {
  refund_refused: "O Asaas não aceitou a devolução. Confira o saldo da conta e tente de novo.", refund_not_done: "A devolução não apareceu no Asaas. Confira lá antes de tentar de novo.",
  message_not_delivered: "O WhatsApp não aceitou o aviso ao cliente.", payment_mismatch: "O valor no Asaas não confere com o da reserva.", payment_account_disconnected: "A conta Asaas foi desconectada.", provider_unavailable: "O Asaas não respondeu. A conferência continua sozinha.",
};
const toReturn = (charge: AgendaCharge) => ["refund_due", "refunding", "credit"].includes(charge.money);

/** Two taps on purpose: this one moves real money. */
export function RefundButton({ charge, saving, action }: { charge: AgendaCharge; saving: boolean; action: Action }) {
  const [step, setStep] = useState<"" | "asaas" | "outside">("");
  if (!["refund_due", "credit", "kept"].includes(charge.money)) return null;
  if (!step) return <button type="button" className={charge.money === "refund_due" ? primary : button} disabled={saving} onClick={() => setStep("asaas")}><Undo2 className="size-4"/>Devolver {reais(charge.amount)}</button>;
  return <div className="w-full space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
    <p>{step === "asaas" ? `Devolver ${reais(charge.amount)} pela conta Asaas da empresa? O valor sai do saldo e não dá para desfazer. A tarifa do Pix não volta.` : `Você já devolveu ${reais(charge.amount)} pelo seu banco? O sistema só vai marcar como devolvido e avisar o cliente.`}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={primary} disabled={saving} onClick={async () => { await action({ action: "refund_charge", chargeId: charge.id, outside: step === "outside" }); setStep(""); }}>{saving ? "Enviando…" : step === "asaas" ? "Confirmar devolução" : "Já devolvi"}</button>
      {step === "asaas" && <button type="button" className={button} disabled={saving} onClick={() => setStep("outside")}>Devolvi por fora</button>}
      <button type="button" className={button} disabled={saving} onClick={() => setStep("")}>Voltar</button>
    </div>
  </div>;
}

/** One line of money inside the details of a booking. */
export function BookingCharge({ booking, charges, saving, action }: { booking: AgendaBooking; charges: AgendaCharge[]; saving: boolean; action: Action }) {
  const charge = charges.find(item => item.booking_id === booking.id);
  if (!charge) return null;
  return <div className="my-1 space-y-2"><p className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"><CircleDollarSign className="size-3.5 shrink-0"/>{chargeState(charge)}</p>
    {charge.money === "held" && booking.status === "booked" && <p className="text-xs text-slate-500">Se a empresa cancelar, o valor é devolvido ao cliente.</p>}
    <RefundButton charge={charge} saving={saving} action={action}/></div>;
}

type Filter = "all" | "return" | "waiting" | "paid";
export function AgendaPayments({ charges, bookings, resources, timezone, saving, action }: { charges: AgendaCharge[]; bookings: AgendaBooking[]; resources: AgendaResource[]; timezone: string; saving: boolean; action: Action }) {
  const [filter, setFilter] = useState<Filter>(charges.some(toReturn) ? "return" : "all");
  const lists: Record<Filter, AgendaCharge[]> = { all: charges, return: charges.filter(toReturn), waiting: charges.filter(charge => charge.status === "waiting"), paid: charges.filter(charge => ["held", "used", "kept"].includes(charge.money)) };
  const at = (value: string) => new Date(value).toLocaleString("pt-BR", { timeZone: timezone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const tone = (charge: AgendaCharge) => toReturn(charge) ? "bg-amber-50 text-amber-900" : charge.status === "waiting" ? "bg-blue-50 text-blue-800" : ["held", "used", "kept"].includes(charge.money) ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600";
  const count = (label: string, id: Filter) => `${label}${lists[id].length ? ` (${lists[id].length})` : ""}`;
  return <div className="space-y-3">
    <PanelTabs<Filter> label="Pagamentos" variant="sub" value={filter} onChange={setFilter} items={[{ id: "all", label: "Todos", icon: Banknote, iconColor: "#475569" }, { id: "return", label: count("A devolver", "return"), icon: RotateCcw, iconColor: "#b45309" }, { id: "waiting", label: count("Aguardando Pix", "waiting"), icon: Wallet, iconColor: "#1d4ed8" }, { id: "paid", label: count("Pagos", "paid"), icon: CheckCircle2, iconColor: "#047857" }]}/>
    {!lists[filter].length && <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600"><CircleDollarSign className="mx-auto mb-2 size-6 text-emerald-600"/>{filter === "return" ? "Nenhum valor para devolver." : "Nenhum pagamento de reserva por aqui."}</div>}
    <ul className="space-y-2">{lists[filter].map(charge => {
      const service = resources.find(r => r.id === charge.resource_id), booking = bookings.find(item => item.id === charge.booking_id);
      return <li key={charge.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-semibold text-slate-900">{charge.lead?.display_name ?? "Contato sem nome"}</p>
          <p className="text-slate-600">{service ? `${service.service_name}${service.name !== service.service_name ? ` · ${resourceNames([service.id, ...charge.joined_resources], resources)}` : ""}` : "Atendimento removido"}{charge.party_size > 1 ? ` · ${charge.party_size} pessoas` : ""} · {at(booking?.starts_at ?? charge.starts_at)}</p>
          <p className={`mt-1 inline-block rounded-md px-2 py-0.5 text-xs font-medium ${tone(charge)}`}>{chargeState(charge)}{charge.status === "waiting" ? ` até ${at(charge.expires_at).slice(-5)}` : ""}</p>
          {charge.refund_reason && <p className="text-xs text-slate-500">{refundReasons[charge.refund_reason]}{charge.refunded_at ? ` · devolvido em ${at(charge.refunded_at)}` : ""}</p>}
          {charge.problem && <p className="text-xs text-amber-800">{problems[charge.problem] ?? "A conferência deste pagamento precisa de atenção."}</p>}
        </div>
        <RefundButton charge={charge} saving={saving} action={action}/>
      </li>;
    })}</ul>
  </div>;
}
