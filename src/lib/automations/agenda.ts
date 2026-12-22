import "server-only";
import { type AgendaShift, shiftDates, lastStart } from "./agenda-shift";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localContactTime } from "./contact-window";

export type AgendaResource = {
  id: string;
  name: string;
  service_name: string;
  kind: "service" | "table";
  duration_minutes: number;
  capacity: number;
  weekly_hours: AgendaShift[];
  blocked_dates: string[];
  return_days: number | null;
  enabled: boolean;
  google_connected?: boolean;
  owner_key?: string;
  shared_space?: string | null;
  location_address?: string | null;
  location_url?: string | null;
};
export type AgendaBooking = {
  google_meet?: boolean;
  google_meet_url?: string | null;
  google_sync_status?: string | null;
  google_problem?: string | null;
  appointment_context?: Record<string, string | null>;
  id: string;
  resource_id: string;
  lead_id: string;
  title?: string;
  starts_at: string;
  ends_at: string;
  party_size: number;
  status: string;
  confirmed_at: string | null;
  version: number;
  lead?: { display_name: string | null } | null;
};
export function validateResource(value: Record<string, unknown>) {
  const text = (key: string) =>
    typeof value[key] === "string" ? (value[key] as string).trim() : "";
  const name = text("name"),
    service = text("service_name");
  const duration = Number(value.duration_minutes),
    capacity = Number(value.capacity),
    returnDays =
      value.return_days === null ||
      value.return_days === "" ||
      value.return_days === undefined
        ? null
        : Number(value.return_days);
  if (
    !name ||
    name.length > 120 ||
    !service ||
    service.length > 120 ||
    !Number.isInteger(duration) ||
    duration < 5 ||
    duration > 720 ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 100 ||
    (returnDays !== null &&
      (!Number.isInteger(returnDays) || returnDays < 1 || returnDays > 730))
  )
    throw new Error(
      "Confira nome, serviço, duração, capacidade e intervalo de retorno.",
    );
  if (
    !Array.isArray(value.weekly_hours) ||
    !value.weekly_hours.length ||
    value.weekly_hours.length > 14
  )
    throw new Error("Informe os horários de funcionamento.");
  const hours = value.weekly_hours.map((raw) => {
    const row = raw as Record<string, unknown>;
    if (
      !row ||
      !Array.isArray(row.days) ||
      !row.days.length ||
      row.days.some((day) => !Number.isInteger(day) || day < 1 || day > 7) ||
      typeof row.start !== "string" ||
      typeof row.end !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.end) ||
      row.start === row.end
    )
      throw new Error("Confira os dias e os intervalos de atendimento.");
    const shift = {
      ...shiftDates(row.startDate, row.endDate, row.days),
      days: [...new Set(row.days)] as number[],
      start: row.start,
      end: row.end,
    };
    if(!lastStart(shift, duration)) throw new Error("O turno precisa comportar a duração do atendimento.");
    return shift;
  });
  if (text("shared_space").length > 120) throw new Error("Use até 120 caracteres para o espaço compartilhado.");
  const blocked = Array.isArray(value.blocked_dates) ? value.blocked_dates : [];
  if (
    blocked.length > 366 ||
    blocked.some(
      (day) =>
        typeof day !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day,
    )
  )
    throw new Error("Confira as datas bloqueadas.");
  const locationUrl = text("location_url");
  if (locationUrl && !/^https?:\/\//i.test(locationUrl)) throw new Error("Informe um link de localização HTTP ou HTTPS.");
  if (text("location_address").length > 500 || locationUrl.length > 1000) throw new Error("Localização muito longa.");
  return {
    shared_space: text("shared_space") || null,
    location_address: text("location_address") || null,
    location_url: locationUrl || null,
    name,
    service_name: service,
    kind: value.kind === "table" ? "table" : "service",
    duration_minutes: duration,
    capacity,
    return_days: returnDays,
    weekly_hours: hours,
    blocked_dates: blocked,
    enabled: value.enabled !== false,
  };
}

export async function getAgenda(
  client: SupabaseClient,
  organizationId: string,
  leadId?: string,
  period?: { from: string; to: string },
) {
  const [settings, resources, bookings, blocks] = await Promise.all([
    client
      .from("customer_agenda_settings")
      .select("enabled,timezone,default_resource_id,booking_agent_id,whatsapp_enabled,store_booking_channel,store_table_button")
      .eq("organization_id", organizationId)
      .maybeSingle(),
    client
      .from("customer_agenda_resources")
      .select("*")
      .eq("organization_id", organizationId)
      .order("name"),
    (() => {
      let query = client
        .from("customer_agenda_bookings")
        .select(
          "id,resource_id,lead_id,starts_at,ends_at,party_size,status,confirmed_at,version,google_meet,google_sync_status,google_problem,google_meet_url,lead:leads(display_name)",
        )
        .eq("organization_id", organizationId);
      if (leadId) query = query.eq("lead_id", leadId);
      if (period) return query.lt("starts_at", period.to).gt("ends_at", period.from).order("starts_at").order("id").limit(1000);
      return query
        .gte("starts_at", new Date(Date.now() - 86400000).toISOString())
        .order("starts_at")
        .limit(250);
    })(),
    (() => {
      let query = client.from("customer_agenda_blocks").select("id,resource_id,title,starts_at,ends_at").eq("organization_id", organizationId);
      if (period) query = query.lt("starts_at", period.to).gt("ends_at", period.from);
      else query = query.gt("ends_at", new Date(Date.now() - 86400000).toISOString());
      return query.order("starts_at").limit(1000);
    })(),
  ]);
  if (settings.error || resources.error || bookings.error || blocks.error)
    throw new Error("Não foi possível consultar a agenda.");
  return {
    settings: settings.data ?? {
      booking_agent_id: null, whatsapp_enabled: true, store_booking_channel: "whatsapp", store_table_button: false,
      default_resource_id: null,
      enabled: false,
      timezone: "America/Sao_Paulo",
    },
    resources: resources.data as AgendaResource[],
    bookings: [
      ...(bookings.data??[]).map(booking=>({...booking,lead:Array.isArray(booking.lead)?booking.lead[0]??null:booking.lead})),
      ...(!leadId ? (blocks.data ?? []).map(block => ({ ...block, lead_id: "", status: "blocked", party_size: 0, confirmed_at: null, version: 1, lead: { display_name: block.title } })) : []),
    ] as AgendaBooking[],
  };
}

export async function availableAppointments(
  client: SupabaseClient,
  organizationId: string,
  resourceId: string,
  from: Date,
  partySize = 1,
  excludeBookingId?: string,
  calendarDay?: string,
) {
  const [settings, result] = await Promise.all([
    client
      .from("customer_agenda_settings")
      .select("enabled,timezone,default_resource_id")
      .eq("organization_id", organizationId)
      .single(),
    client
      .from("customer_agenda_resources")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("id", resourceId)
      .eq("enabled", true)
      .single<AgendaResource>(),
  ]);
  if (settings.error || result.error || !settings.data.enabled)
    throw new Error("Agenda indisponível.");
  const resource = result.data;
  if (
    !Number.isInteger(partySize) ||
    partySize < 1 ||
    (resource.kind === "service" && partySize !== 1) || partySize > resource.capacity
  )
    return [];
  const lower = Math.max(from.getTime(), Date.now() + 60000),
    upper = lower + (calendarDay ? 2 : 7) * 86400000;
  // The database uses the same tenant-scoped list inside its booking lock.
  const related = resource.owner_key
    ? await client.rpc("agenda_busy_resources", { p_org: organizationId, p_resource: resource.id })
    : { data: [resource.id], error: null };
  if (related.error || !Array.isArray(related.data) || !related.data.includes(resource.id))
    throw new Error("Não foi possível consultar os horários compartilhados.");
  const until = new Date(upper + resource.duration_minutes * 60000).toISOString();
  let busyQuery = client
    .from("customer_agenda_bookings")
    .select("resource_id,starts_at,ends_at")
    .eq("organization_id", organizationId)
    .in("resource_id", related.data)
    .eq("status", "booked")
    .lt("starts_at", until)
    .gt("ends_at", new Date(lower).toISOString());
  if (excludeBookingId) busyQuery = busyQuery.neq("id", excludeBookingId);
  const busy = await busyQuery;
  const blocks = await client.from("customer_agenda_blocks").select("starts_at,ends_at")
    .eq("organization_id", organizationId).in("resource_id", related.data)
    .lt("starts_at", until).gt("ends_at", new Date(lower).toISOString());
  if (blocks.error) throw new Error("Não foi possível consultar os bloqueios.");
  if (busy.error)
    throw new Error("Não foi possível consultar a disponibilidade.");
  const google = resource.google_connected ? await import("./agenda-google") : null;
  const external = google ? await google.googleBusy(client,organizationId,resource.id,new Date(lower).toISOString(),until,excludeBookingId) : [];
  const slots: Array<{ starts_at: string; ends_at: string }> = [];
  for (
    // Quarter-hour grid (9:00, 9:15...), never the minute of the query (9:05, 9:20...).
    let start = Math.ceil(lower / (15 * 60000)) * 15 * 60000;
    start < upper && slots.length < (calendarDay ? 100 : 12);
    start += 15 * 60000
  ) {
    const end = start + resource.duration_minutes * 60000,
      local = localContactTime(new Date(start), settings.data.timezone),
      finish = localContactTime(new Date(end), settings.data.timezone);
    if (calendarDay && local.day !== calendarDay) continue;
    if (!withinHours(resource, local, finish)) continue;
    if (google && google.overlapsGoogle(external,start,end,local.day,finish.minute===0 ? local.day : finish.day)) continue;
    if ((blocks.data ?? []).some(b => Date.parse(b.starts_at) < end && Date.parse(b.ends_at) > start)) continue;
    const overlaps = (busy.data ?? []).filter(
      (b) => Date.parse(b.starts_at) < end && Date.parse(b.ends_at) > start,
    );
    if (overlaps.some(b => b.resource_id !== resource.id)) continue;
    const peak = Math.max(
      0,
      ...[
        start,
        ...overlaps
          .map((b) => Date.parse(b.starts_at))
          .filter((t) => t >= start),
      ].map(
        (t) =>
          overlaps.filter(
            (b) => Date.parse(b.starts_at) <= t && Date.parse(b.ends_at) > t,
          ).length,
      ),
    );
    if (peak >= (resource.kind === "table" ? 1 : resource.capacity)) continue;
    slots.push({
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString(),
    });
  }
  return slots;
}
export function withinHours(resource: Pick<AgendaResource,"blocked_dates"|"weekly_hours">,
  local: { day: string; minute: number }, finish: { day: string; minute: number }) {
  const blocked = resource.blocked_dates;
  if (blocked.includes(local.day) || (finish.minute !== 0 && blocked.includes(finish.day))) return false;
  const noon = Date.parse(local.day + "T12:00:00Z");
  const weekday = new Date(noon).getUTCDay() || 7;
  const end = finish.minute + (finish.day === local.day ? 0 : 1440);
  return resource.weekly_hours.some(h => {
    const start = timeMinutes(h.start);
    const stop = timeMinutes(h.end);
    const inRange = (day:string) => (!h.startDate && !h.endDate) || (!!h.startDate && !!h.endDate && h.startDate <= day && day <= h.endDate);
    if (inRange(local.day) && h.days.includes(weekday) && local.minute >= start && end <= stop + (stop < start ? 1440 : 0)) return true;
    const previous = new Date(noon - 86400000).toISOString().slice(0,10);
    return stop < start && inRange(previous) && h.days.includes(weekday === 1 ? 7 : weekday - 1)
      && end <= stop && !blocked.includes(previous);
  });
}

function timeMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function agendaErrorMessage(message: string) {
  const errors: Record<string, string> = {
    SLOT_UNAVAILABLE:
      "Esse horário acabou de ser ocupado. Escolha outra opção.",
    OUTSIDE_HOURS:
      "O horário está fora do funcionamento ou em uma data bloqueada.",
    STALE_BOOKING:
      "Esse agendamento foi atualizado. Recarregue antes de continuar.",
    AGENDA_UNAVAILABLE: "Ative a agenda e confira o recurso selecionado.",
    INVALID_APPOINTMENT: "Confira data, horário e quantidade de pessoas.",
    APPOINTMENT_NOT_STARTED: "O atendimento ainda não começou.",
    REQUEST_KEY_CONFLICT:
      "Esta solicitação já foi usada para outro agendamento.",
  };
  return (
    Object.entries(errors).find(([key]) => message.includes(key))?.[1] ??
    "Não foi possível concluir a operação da agenda."
  );
}
