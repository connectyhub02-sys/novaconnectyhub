"use client";

import { useState } from "react";
import { Clock } from "lucide-react";
import { Switch } from "./ui-kit";
import { readOperationHours, validateOperationHours, type OperationLane, type OperationSchedule, type OperationWindow, type SalesCatalogOperationHours } from "@/lib/sales-catalog/operation-hours";

const field = "h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
const secondaryButton = "inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50";
const card = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
// Monday first, like Brazilian storefronts; values follow Date#getDay (0 = Sunday).
const weekDays: Array<[number, string]> = [[1, "Segunda"], [2, "Terça"], [3, "Quarta"], [4, "Quinta"], [5, "Sexta"], [6, "Sábado"], [0, "Domingo"]];
const timeZones: Array<[string, string]> = [
  ["America/Sao_Paulo", "Brasília (maior parte do Brasil)"],
  ["America/Manaus", "Amazonas, Roraima e Rondônia (-1h)"],
  ["America/Cuiaba", "Mato Grosso e Mato Grosso do Sul (-1h)"],
  ["America/Rio_Branco", "Acre (-2h)"],
  ["America/Noronha", "Fernando de Noronha (+1h)"],
];
const lanes: OperationLane[] = ["orders", "preparation", "delivery", "pickup"];

function sameWindows(left: OperationWindow[], right: OperationWindow[]) {
  const key = (rows: OperationWindow[]) => rows.map(row => `${row.day}-${row.start}-${row.end}`).sort().join("|");
  return key(left) === key(right);
}

/** One weekly schedule for everything, unless the store set delivery or pickup hours apart. */
function readMainSchedule(policy: SalesCatalogOperationHours) {
  return policy.schedules.orders.enabled ? policy.schedules.orders.windows : policy.schedules.preparation.windows;
}

function hasSeparateHours(policy: SalesCatalogOperationHours) {
  const main = readMainSchedule(policy);
  return lanes.some(lane => policy.schedules[lane].enabled && !sameWindows(policy.schedules[lane].windows, main));
}

const schedule = (windows: OperationWindow[]): OperationSchedule => ({ enabled: true, windows });

/** The main week drives receiving orders and preparation; delivery and pickup follow it unless the store set them apart. */
export function withMainWeek(policy: SalesCatalogOperationHours, windows: OperationWindow[], separate: boolean): SalesCatalogOperationHours {
  return { ...policy, schedules: {
    orders: schedule(windows), preparation: schedule(windows),
    delivery: separate ? policy.schedules.delivery : schedule(windows),
    pickup: separate ? policy.schedules.pickup : schedule(windows),
  } };
}

/** Turning the control on for the first time starts every day at 18:00–23:00, like a typical evening delivery. */
export function withHoursEnabled(policy: SalesCatalogOperationHours, enabled: boolean): SalesCatalogOperationHours {
  if (!enabled || readMainSchedule(policy).length) return { ...policy, enabled };
  return withMainWeek({ ...policy, enabled: true }, weekDays.map(([day]) => ({ day, start: "18:00", end: "23:00" })), false);
}

/** "Copiar para todos": the hours of one day become the hours of the whole week. */
export function copyDayToWeek(windows: OperationWindow[], day: number): OperationWindow[] {
  const rows = windows.filter(window => window.day === day);
  return weekDays.flatMap(([other]) => rows.map(row => ({ ...row, day: other })));
}

function WeekSchedule({ windows, onChange }: { windows: OperationWindow[]; onChange: (windows: OperationWindow[]) => void }) {
  const forDay = (day: number) => windows.filter(window => window.day === day);
  const replaceDay = (day: number, rows: OperationWindow[]) => onChange([...windows.filter(window => window.day !== day), ...rows]);
  const firstOpen = weekDays.find(([day]) => forDay(day).length > 0);

  return <div>
    <div className="divide-y divide-slate-100 border-y border-slate-100">
      {weekDays.map(([day, label]) => {
        const rows = forDay(day);
        const open = rows.length > 0;
        const allDay = rows.length === 1 && rows[0].start === "00:00" && rows[0].end === "24:00";
        return <div key={day} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
          <span className="w-20 text-sm font-medium text-slate-800">{label}</span>
          <Switch checked={open} label={`${label} aberto`} onChange={next => replaceDay(day, next ? [{ day, start: "18:00", end: "23:00" }] : [])} />
          {!open ? <span className="text-sm text-slate-400">Fechado</span> : allDay ? <span className="text-sm font-medium text-slate-700">Aberto 24 horas</span> : rows.map((row, index) => <span key={index} className="flex items-center gap-2 text-sm text-slate-400">
            {index > 0 ? <span className="text-slate-300">·</span> : null}
            <input type="time" value={row.start} aria-label={`${label}: abre às`} onChange={event => replaceDay(day, rows.map((item, at) => at === index ? { ...item, start: event.target.value } : item))} className={field} />
            até
            <input type="time" value={row.end === "24:00" ? "23:59" : row.end} aria-label={`${label}: fecha às`} onChange={event => replaceDay(day, rows.map((item, at) => at === index ? { ...item, end: event.target.value === "23:59" ? "24:00" : event.target.value } : item))} className={field} />
            {rows.length > 1 ? <button type="button" className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label="Remover horário" onClick={() => replaceDay(day, rows.filter((_, at) => at !== index))}>×</button> : null}
          </span>)}
          {open ? <span className="ml-auto flex flex-wrap gap-3 text-sm">
            {!allDay && rows.length < 3 ? <button type="button" className="font-medium text-blue-700 hover:text-blue-600" onClick={() => replaceDay(day, [...rows, { day, start: "", end: "" }])}>+ horário</button> : null}
            <button type="button" className="font-medium text-slate-500 hover:text-slate-800" onClick={() => replaceDay(day, allDay ? [{ day, start: "18:00", end: "23:00" }] : [{ day, start: "00:00", end: "24:00" }])}>{allDay ? "Definir horário" : "24 horas"}</button>
          </span> : null}
        </div>;
      })}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {firstOpen ? <button type="button" className={secondaryButton} onClick={() => onChange(copyDayToWeek(windows, firstOpen[0]))}>Copiar {firstOpen[1].toLocaleLowerCase("pt-BR")} para todos</button> : null}
      <button type="button" className={secondaryButton} onClick={() => onChange(weekDays.map(([day]) => ({ day, start: "00:00", end: "24:00" })))}>Aberto 24 horas todos os dias</button>
    </div>
    <p className="mt-2 text-xs text-slate-500">Fechar depois da meia-noite (ex.: 18:00 até 02:00) conta como o mesmo turno.</p>
  </div>;
}

function MinutesRange({ label, value, onChange }: { label: string; value: SalesCatalogOperationHours["preparationMinutes"]; onChange: (value: SalesCatalogOperationHours["preparationMinutes"]) => void }) {
  const set = (bound: "min" | "max", text: string) => {
    const next = { min: value?.min ?? NaN, max: value?.max ?? NaN, [bound]: text === "" ? NaN : Number(text) };
    onChange(Number.isNaN(next.min) && Number.isNaN(next.max) ? null : next);
  };
  return <span className="flex items-center gap-1.5 text-sm text-slate-500">
    <span className="w-16 font-medium text-slate-700">{label}</span>
    <input type="number" min={0} max={720} aria-label={`${label}: mínimo`} value={value && Number.isFinite(value.min) ? value.min : ""} onChange={event => set("min", event.target.value)} className={`${field} w-16`} />
    a
    <input type="number" min={0} max={720} aria-label={`${label}: máximo`} value={value && Number.isFinite(value.max) ? value.max : ""} onChange={event => set("max", event.target.value)} className={`${field} w-16`} />
    min
  </span>;
}

export function OperationHoursEditor({ value, onChange }: { value?: SalesCatalogOperationHours; onChange: (value: SalesCatalogOperationHours) => void }) {
  const policy = readOperationHours(value);
  const [advanced, setAdvanced] = useState(() => hasSeparateHours(policy) || policy.timeZone !== "America/Sao_Paulo");
  const [newClosedDate, setNewClosedDate] = useState("");
  const [separate, setSeparate] = useState(() => hasSeparateHours(policy));
  const update = (patch: Partial<SalesCatalogOperationHours>) => onChange({ ...policy, ...patch });
  const main = readMainSchedule(policy);
  const setMain = (windows: OperationWindow[]) => onChange(withMainWeek(policy, windows, separate));
  const setLane = (lane: "delivery" | "pickup", windows: OperationWindow[]) => update({ schedules: { ...policy.schedules, [lane]: schedule(windows) } });
  const [openedAt] = useState(() => Date.now());
  const paused = Boolean(policy.pausedUntil && Date.parse(policy.pausedUntil) > openedAt);
  const problem = policy.enabled ? validateOperationHours(policy) : null;

  return <div className="space-y-4 text-slate-700">
    <div className={card}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Clock className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">Controlar horário de funcionamento</p>
          <p className="mt-0.5 text-sm text-slate-500">{policy.enabled ? "O agente conversa a qualquer hora, mas só fecha pedidos com a loja aberta." : "Desligado: o agente atende e fecha pedidos a qualquer hora."}</p>
        </div>
        <Switch checked={policy.enabled} label="Controlar horário de funcionamento" onChange={next => onChange(withHoursEnabled(policy, next))} />
      </div>
      {policy.enabled ? <div className="mt-4"><WeekSchedule windows={main} onChange={setMain} /></div> : null}
    </div>
    {!policy.enabled ? null : <>
      <div className="grid gap-4 md:grid-cols-3">
        <div className={card}>
          <p className="font-semibold text-slate-900">Tempo médio</p>
          <div className="mt-3 space-y-2">
            <MinutesRange label="Preparo" value={policy.preparationMinutes} onChange={preparationMinutes => update({ preparationMinutes })} />
            <MinutesRange label="Entrega" value={policy.deliveryMinutes} onChange={deliveryMinutes => update({ deliveryMinutes })} />
          </div>
        </div>
        <div className={card}>
          <p className="font-semibold text-slate-900">Feriados e dias fechados</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {policy.closedDates.length ? policy.closedDates.map(date => <span key={date} className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
              {date.split("-").reverse().join("/")}
              <button type="button" aria-label={`Remover ${date}`} className="text-slate-400 hover:text-red-600" onClick={() => update({ closedDates: policy.closedDates.filter(item => item !== date) })}>×</button>
            </span>) : <span className="text-slate-500">Nenhuma data.</span>}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input type="date" value={newClosedDate} onChange={event => setNewClosedDate(event.target.value)} className={`${field} min-w-0 flex-1`} aria-label="Nova data fechada" />
          <button type="button" className={secondaryButton} disabled={!newClosedDate} onClick={() => { if (newClosedDate && !policy.closedDates.includes(newClosedDate)) update({ closedDates: [...policy.closedDates, newClosedDate].sort() }); setNewClosedDate(""); }}>Adicionar</button>
          </div>
        </div>
        <div className={card}>
          <p className="font-semibold text-slate-900">Dia cheio?</p>
          <div className="mt-3 flex flex-col items-start gap-2 text-sm">
            {paused
          ? <><span className="text-amber-700">Pedidos pausados até {new Date(policy.pausedUntil!).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: policy.timeZone })}.</span><button type="button" className={secondaryButton} onClick={() => update({ pausedUntil: null })}>Reabrir agora</button></>
          : <><span className="text-slate-500">Muitos pedidos de uma vez?</span><button type="button" className={secondaryButton} onClick={() => update({ pausedUntil: new Date(Date.now() + 60 * 60000).toISOString() })}>Pausar pedidos por 1 hora</button></>}
            <span className="text-xs text-slate-500">Vale depois de salvar.</span>
          </div>
        </div>
      </div>

      <button type="button" className="text-sm font-medium text-slate-500 hover:text-slate-800" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>{advanced ? "▾" : "▸"} Avançado</button>
      {advanced ? <div className={`${card} space-y-3`}>
        <label className="block text-sm font-medium">Fuso horário
          <select value={policy.timeZone} onChange={event => update({ timeZone: event.target.value })} className={`${field} mt-1 w-full`}>
            {timeZones.some(([zone]) => zone === policy.timeZone) ? null : <option value={policy.timeZone}>{policy.timeZone}</option>}
            {timeZones.map(([zone, label]) => <option key={zone} value={zone}>{label}</option>)}
          </select>
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={separate} onChange={event => {
            setSeparate(event.target.checked);
            // Starting apart copies the main week; going back makes delivery and pickup follow it again.
            update({ schedules: { ...policy.schedules, delivery: schedule(main.map(row => ({ ...row }))), pickup: schedule(main.map(row => ({ ...row }))) } });
          }} />
          Horários diferentes para entrega e retirada
        </label>
        {separate ? (["delivery", "pickup"] as const).map(lane => <div key={lane}>
          <p className="mb-1 text-sm font-semibold text-slate-900">{lane === "delivery" ? "Entrega" : "Retirada no balcão"}</p>
          <WeekSchedule windows={policy.schedules[lane].windows} onChange={windows => setLane(lane, windows)} />
        </div>) : null}
      </div> : null}
      {problem ? <p role="alert" className="text-sm text-amber-700">{problem}</p> : null}
    </>}
  </div>;
}
