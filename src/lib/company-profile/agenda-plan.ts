import type { AgendaShift } from "@/lib/automations/agenda-shift";
import { activityPresets, type AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { activeAnswers, activityFamily, answerHas, answerIs, type Answers, type FamilyId } from "./questions";

export type PlannedResource = {
  kind: "table" | "service"; name: string; service_name: string; duration_minutes: number; capacity: number;
  weekly_hours: AgendaShift[]; buffer_minutes: number; pooled: boolean; location_address: string | null;
};
export type AgendaPlan = { wanted: boolean; resources: PlannedResource[]; joinTables: boolean; missing: string[] };

const onSite: Partial<Record<FamilyId, string>> = {
  escritorio: "Reunião presencial", projetos: "Reunião presencial", software: "Reunião presencial", seguros: "Reunião presencial",
  saude: "Consulta presencial", imoveis: "Atendimento no escritório", veiculos: "Visita à loja", oficina: "Recebimento do veículo",
};
const online: Partial<Record<FamilyId, string>> = { saude: "Consulta por vídeo", ensino: "Aula por vídeo" };

/** The calendars the answers ask for. Same person, same name: the agenda never books one person twice at the same time. */
export function planAgenda(activity: AgentActivityId, saved: Answers, address: string | null): AgendaPlan {
  const a = activeAnswers(activity, saved), family = activityFamily[activity];
  const is = (id: string, ...values: string[]) => answerIs(a, id, ...values);
  const hours = Array.isArray(a.hours) ? a.hours as AgendaShift[] : [];
  const missing: string[] = [], resources: PlannedResource[] = [];
  const wantsTables = is("tables", "sim");
  if (wantsTables && (typeof a.tables_count !== "number" || typeof a.tables_seats !== "number")) missing.push("quantidade de mesas e lugares");
  else if (wantsTables && hours.length) {
    for (let n = 1; n <= Number(a.tables_count); n++) resources.push({
      kind: "table", name: `Mesa ${n}`, service_name: "Reserva de mesa", duration_minutes: Number(a.tables_minutes ?? 120), capacity: Number(a.tables_seats),
      weekly_hours: hours, buffer_minutes: 0, pooled: false, location_address: address,
    });
  }

  const services: Array<{ name: string; here: boolean; capacity?: number }> = [];
  if (is("arrival", "scheduled", "both")) {
    if (family === "ensino") {
      const group = answerHas(a, "class_type", "group");
      if (!group || answerHas(a, "class_type", "individual")) services.push({ name: "Aula individual", here: true });
      if (group) services.push({ name: "Aula em turma", here: true, capacity: Number(a.class_size ?? 2) });
    } else services.push({ name: onSite[family] ?? "Atendimento", here: true });
  }
  if (is("appointments", "sim")) services.push({ name: "Atendimento com hora marcada", here: true });
  if (is("at_client", "scheduled")) services.push({ name: "Atendimento no endereço do cliente", here: false });
  if (is("visit", "scheduled", "both", "time")) services.push({ name: family === "imoveis" ? "Visita ao imóvel" : "Visita técnica", here: false });
  if (is("trial", "scheduled")) services.push({ name: "Aula experimental", here: !is("place", "client", "none") });
  if (is("test_drive", "sim")) services.push({ name: "Test-drive", here: true });
  if (is("demo", "sim")) services.push({ name: "Demonstração", here: false });
  if (is("video", "sim")) services.push({ name: online[family] ?? "Reunião por vídeo", here: false });
  if (is("book_calls", "sim")) services.push({ name: "Ligação pelo WhatsApp", here: false });
  if (services.length && hours.length) {
    const solo = activityPresets[activity].kind === "professional", team = solo ? 1 : Math.max(1, Number(a.team ?? 1));
    const people = Math.min(team, Math.floor(200 / services.length));
    for (const service of services) for (let n = 1; n <= people; n++) resources.push({
      kind: "service", name: team === 1 ? "Atendimento" : `Profissional ${n}`, service_name: service.name,
      duration_minutes: Number(a.duration ?? 60), capacity: service.capacity ?? 1, weekly_hours: hours, buffer_minutes: Number(a.buffer ?? 0),
      pooled: team > 1 && !is("choose_person", "sim"), location_address: service.here ? address : null,
    });
  }
  const wanted = wantsTables || services.length > 0;
  if (wanted && !hours.length) missing.push("dias e horários de atendimento");
  return { wanted, resources, joinTables: is("tables_join", "sim"), missing };
}
