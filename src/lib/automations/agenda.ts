import "server-only";
import { type AgendaShift, shiftDates, lastStart } from "./agenda-shift";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localContactTime } from "./contact-window";
import { agendaLocalInstant, calendarDate, shiftDate } from "./calendar-view";
import { closedHoliday } from "./holidays";
import type { ChargeRules } from "./agenda-charge-view";
import { byName, chooseTables, nearestSlots, poolKey } from "./agenda-pool";

export type AgendaResource = ChargeRules & {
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
  /** Set when the company removed it. The row stays only for past bookings and payments. */
  removed_at?: string | null;
  google_connected?: boolean;
  owner_key?: string;
  shared_space?: string | null;
  space_key?: string | null;
  /** Travel or preparation after each booking. */
  buffer_minutes?: number;
  /** Customers cannot book closer than this; the team can. */
  min_notice_minutes?: number;
  /** Anyone with the same service can take the booking. */
  pooled?: boolean;
  /** National holidays are days off, except the ones listed as open. */
  closed_on_holidays?: boolean;
  open_holidays?: string[];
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
  /** Other tables of the same booking. */
  joined_resources?: string[];
  /** Set when it belongs to a fixed time. */
  series_id?: string | null;
  /** Blocks created together for the whole company. */
  block_group?: string;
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
  const buffer = Number(value.buffer_minutes ?? 0), notice = Number(value.min_notice_minutes ?? 0);
  if (!Number.isInteger(buffer) || buffer < 0 || buffer > 480) throw new Error("O intervalo entre atendimentos vai de 0 a 480 minutos.");
  if (!Number.isInteger(notice) || notice < 0 || notice > 43200) throw new Error("A antecedência mínima vai de 0 a 30 dias.");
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
  const openHolidays = Array.isArray(value.open_holidays) ? [...new Set(value.open_holidays)] : [];
  if (openHolidays.length > 60 || openHolidays.some(day => typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))))
    throw new Error("Confira os feriados em que você atende.");
  const locationUrl = text("location_url");
  if (locationUrl && !/^https?:\/\//i.test(locationUrl)) throw new Error("Informe um link de localização HTTP ou HTTPS.");
  if (text("location_address").length > 500 || locationUrl.length > 1000) throw new Error("Localização muito longa.");
  return {
    buffer_minutes: buffer,
    min_notice_minutes: notice,
    pooled: value.pooled === true,
    // Tables usually open on holidays; a service by appointment usually does not.
    closed_on_holidays: typeof value.closed_on_holidays === "boolean" ? value.closed_on_holidays : value.kind !== "table",
    open_holidays: openHolidays as string[],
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
      .select("enabled,timezone,default_resource_id,booking_agent_id,whatsapp_enabled,store_booking_channel,store_table_button,join_tables,presence_hours,waitlist_minutes,series_by_agent,charges_allowed,charge_hold_minutes,restarted_at")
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
          "id,resource_id,joined_resources,lead_id,starts_at,ends_at,party_size,status,confirmed_at,version,google_meet,google_sync_status,google_problem,google_meet_url,series_id,lead:leads(display_name)",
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
      let query = client.from("customer_agenda_blocks").select("id,resource_id,title,starts_at,ends_at,request_key").eq("organization_id", organizationId);
      if (period) query = query.lt("starts_at", period.to).gt("ends_at", period.from);
      else query = query.gt("ends_at", new Date(Date.now() - 86400000).toISOString());
      return query.order("starts_at").limit(1000);
    })(),
  ]);
  if (settings.error || resources.error || bookings.error || blocks.error)
    throw new Error("Não foi possível consultar a agenda.");
  const rows = resources.data as AgendaResource[], restarted = Date.parse(settings.data?.restarted_at ?? "");
  // The attendant still remembers what this contact did; the panel starts from the last fresh start.
  const shown = (booking: { ends_at: string }) => Boolean(leadId) || !(Date.parse(booking.ends_at) <= restarted);
  return {
    settings: settings.data ?? {
      booking_agent_id: null, whatsapp_enabled: true, store_booking_channel: "whatsapp", store_table_button: false, join_tables: false, presence_hours: 24, waitlist_minutes: 60, series_by_agent: true, charges_allowed: false, charge_hold_minutes: 30,
      default_resource_id: null,
      enabled: false,
      timezone: "America/Sao_Paulo",
    },
    resources: leadId ? rows : rows.filter(row => !row.removed_at),
    /** Names for what was booked with someone or something already removed. */
    past: leadId ? [] : rows.filter(row => row.removed_at).map(({ id, name, service_name }) => ({ id, name, service_name })),
    bookings: [
      ...(bookings.data??[]).filter(shown).map(booking=>({...booking,lead:Array.isArray(booking.lead)?booking.lead[0]??null:booking.lead})),
      ...(!leadId ? (blocks.data ?? []).map(({ request_key, ...block }) => ({ ...block, block_group: blockGroup(request_key), lead_id: "", status: "blocked", party_size: 0, confirmed_at: null, version: 1, lead: { display_name: block.title } })) : []),
    ] as AgendaBooking[],
  };
}

export type AgendaSlot = { starts_at: string; ends_at: string; resource_id: string; joined_resources: string[] };
type SlotOptions = {
  party?: number; excludeBookingId?: string; calendarDay?: string;
  /** Customers respect the minimum notice; the team can fit someone in. */
  customer?: boolean;
  /** Times held from the waiting list count as taken for everyone but this contact. */
  leadId?: string;
  limit?: number;
  /** Table or person to keep when it is still free, as in a reschedule. */
  prefer?: string;
};

const blockGroup = (key: unknown) => typeof key === "string" && key.startsWith("all:") ? key.slice(0, key.lastIndexOf(":")) : undefined;
const ownerKey = (r: AgendaResource) => r.owner_key ?? `${r.kind}:${(r.name ?? r.id).trim().replace(/\s+/g, " ").toLowerCase()}`;
const spaceKey = (r: AgendaResource) => r.space_key ?? (r.shared_space?.trim().replace(/\s+/g, " ").toLowerCase() || null);

/** Days of a fixed time too far ahead to be bookings already. */
async function keptBySeries(client: SupabaseClient, org: string, since: string, until: string, timezone: string, resources: AgendaResource[], leadId?: string) {
  const last = calendarDate(until, timezone);
  let query = client.from("customer_agenda_series").select("id,resource_id,joined_resources,first_day,start_time,every_weeks,last_day,made_until").eq("organization_id", org).eq("status", "active").lt("made_until", last);
  if (leadId) query = query.neq("lead_id", leadId);
  const rows = await query.limit(1000);
  if (rows.error) throw new Error("Não foi possível consultar os horários fixos.");
  return ((rows.data ?? []) as Array<{ id: string; resource_id: string; joined_resources: string[]; first_day: string; start_time: string; every_weeks: number; last_day: string | null; made_until: string }>).flatMap(row => {
    const minutes = resources.find(r => r.id === row.resource_id)?.duration_minutes ?? 0, kept: Array<{ id: string; resource_id: string; joined_resources: string[]; starts_at: string; ends_at: string }> = [];
    for (let day = row.first_day; day <= last && (!row.last_day || day <= row.last_day); day = shiftDate(day, 7 * row.every_weeks)) {
      if (day <= row.made_until || day < calendarDate(since, timezone)) continue;
      const starts_at = agendaLocalInstant(`${day}T${row.start_time.slice(0, 5)}`, timezone);
      kept.push({ id: row.id, resource_id: row.resource_id, joined_resources: row.joined_resources, starts_at, ends_at: new Date(Date.parse(starts_at) + minutes * 60000).toISOString() });
    }
    return kept;
  });
}

/** Real openings of one or many tables/people, each already carrying who takes it. The booking function re-checks everything under a lock. */
export async function poolAppointments(client: SupabaseClient, organizationId: string, resourceIds: string[], from: Date, options: SlotOptions = {}): Promise<AgendaSlot[]> {
  const party = options.party ?? 1, { calendarDay, excludeBookingId } = options;
  const [settings, result] = await Promise.all([
    client.from("customer_agenda_settings").select("enabled,timezone,default_resource_id,join_tables").eq("organization_id", organizationId).single(),
    client.from("customer_agenda_resources").select("*").eq("organization_id", organizationId),
  ]);
  const all = (result.data ?? []) as AgendaResource[];
  const resources = all.filter(r => resourceIds.includes(r.id) && r.enabled).sort(byName);
  if (settings.error || result.error || !settings.data?.enabled || !resources.length) throw new Error("Agenda indisponível.");
  if (!Number.isInteger(party) || party < 1) return [];
  const table = resources[0].kind === "table";
  if (!table && party !== 1) return [];
  const lower = Math.max(from.getTime(), Date.now() + 60000), upper = lower + (calendarDay ? 2 : 7) * 86400000;
  const longest = Math.max(...resources.map(r => r.duration_minutes)), reach = Math.max(0, ...all.map(r => r.buffer_minutes ?? 0));
  // A day back, so the share of each person counts what already happened today.
  const since = new Date(lower - Math.max(reach * 60000, 86400000)).toISOString(), until = new Date(upper + (longest + reach) * 60000).toISOString();
  type Busy = { id: string; resource_id: string; joined_resources?: string[] | null; starts_at: string; ends_at: string };
  // Read every page: a silent cut here would offer a taken table.
  const read = async (page: (first: number) => PromiseLike<{ data: unknown; error: unknown }>, message: string) => {
    const rows: Busy[] = [];
    for (let first = 0; ; first += 1000) {
      const part = await page(first);
      if (part.error) throw new Error(message);
      const data = (part.data ?? []) as Busy[];
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  };
  const [busy, blocks, held, unpaid, fixed] = await Promise.all([
    read(first => client.from("customer_agenda_bookings").select("id,resource_id,joined_resources,starts_at,ends_at").eq("organization_id", organizationId)
      .eq("status", "booked").lt("starts_at", until).gt("ends_at", since).order("id").range(first, first + 999), "Não foi possível consultar a disponibilidade."),
    read(first => client.from("customer_agenda_blocks").select("id,resource_id,starts_at,ends_at").eq("organization_id", organizationId)
      .lt("starts_at", until).gt("ends_at", since).order("id").range(first, first + 999), "Não foi possível consultar os bloqueios."),
    read(first => {
      const query = client.from("customer_agenda_waitlist").select("id,resource_id:offered_resource,joined_resources:offered_joined,starts_at:offered_start,ends_at:offered_end").eq("organization_id", organizationId)
        .eq("status", "offered").gt("offer_expires_at", new Date().toISOString()).lt("offered_start", until).gt("offered_end", since);
      return (options.leadId ? query.neq("lead_id", options.leadId) : query).order("id").range(first, first + 999);
    }, "Não foi possível consultar as vagas guardadas."),
    read(first => {
      const query = client.from("customer_agenda_charges").select("id,resource_id,joined_resources,starts_at,ends_at").eq("organization_id", organizationId)
        .eq("status", "waiting").gt("expires_at", new Date(Date.now() - 300000).toISOString()).lt("starts_at", until).gt("ends_at", since);
      return (options.leadId ? query.neq("lead_id", options.leadId) : query).order("id").range(first, first + 999);
    }, "Não foi possível consultar os horários aguardando pagamento."),
    keptBySeries(client, organizationId, since, until, settings.data.timezone, all, options.leadId),
  ]);
  const taken = [...busy, ...held, ...unpaid, ...fixed].filter(b => !excludeBookingId || b.id !== excludeBookingId).map(b => ({ ids: [b.resource_id, ...(b.joined_resources ?? [])], start: Date.parse(b.starts_at),
    end: Date.parse(b.ends_at) + (all.find(r => r.id === b.resource_id)?.buffer_minutes ?? 0) * 60000 }));
  const google = resources.some(r => r.google_connected) ? await import("./agenda-google") : null;
  const members = await Promise.all(resources.map(async resource => {
    const related = all.filter(r => ownerKey(r) === ownerKey(resource) || (spaceKey(r) && spaceKey(r) === spaceKey(resource))).map(r => r.id);
    return {
      resource, notice: options.customer ? Date.now() + (resource.min_notice_minutes ?? 0) * 60000 : 0,
      busy: taken.filter(b => b.ids.some(id => related.includes(id))),
      blocks: blocks.filter(b => related.includes(b.resource_id)).map(b => ({ start: Date.parse(b.starts_at), end: Date.parse(b.ends_at) })),
      external: google && resource.google_connected ? await google.googleBusy(client, organizationId, resource.id, new Date(lower).toISOString(), until, excludeBookingId) : [],
    };
  }));
  const local = (at: number) => localContactTime(new Date(at), settings.data!.timezone);
  const free = ({ resource, notice, busy, blocks, external }: (typeof members)[number], start: number) => {
    if (start < notice) return false;
    const end = start + resource.duration_minutes * 60000, begin = local(start), finish = local(end);
    if (!withinHours(resource, begin, finish)) return false;
    if (google && external.length && google.overlapsGoogle(external, start, end, begin.day, finish.minute === 0 ? begin.day : finish.day)) return false;
    if (blocks.some(b => b.start < end && b.end > start)) return false;
    const cleared = end + (resource.buffer_minutes ?? 0) * 60000;
    const overlaps = busy.filter(b => b.start < cleared && b.end > start);
    if (!overlaps.length) return true;
    if (resource.kind === "table" || overlaps.some(b => b.ids[0] !== resource.id)) return false;
    const peak = Math.max(...[start, ...overlaps.map(b => b.start).filter(t => t >= start)].map(t => overlaps.filter(b => b.start <= t && b.end > t).length));
    return peak < resource.capacity;
  };
  const slots: AgendaSlot[] = [], limit = options.limit ?? (calendarDay ? 100 : 12);
  // Quarter-hour grid (9:00, 9:15...), never the minute of the query (9:05, 9:20...).
  for (let start = Math.ceil(lower / 900000) * 900000; start < upper && slots.length < limit; start += 900000) {
    if (calendarDay && local(start).day !== calendarDay) continue;
    const open = members.filter(m => free(m, start));
    if (!open.length) continue;
    const kept = open.find(m => m.resource.id === options.prefer && (!table || m.resource.capacity >= party));
    let chosen: AgendaResource[] | null;
    if (kept) chosen = [kept.resource];
    else if (table) chosen = chooseTables(open.map(m => m.resource), party, settings.data.join_tables === true);
    else {
      // Share the day: the person with fewer bookings goes first.
      const day = local(start).day, load = (m: (typeof members)[number]) => m.busy.filter(b => local(b.start).day === day).length;
      chosen = [[...open].sort((a, b) => load(a) - load(b))[0].resource];
    }
    if (!chosen) continue;
    slots.push({ starts_at: new Date(start).toISOString(), ends_at: new Date(start + chosen[0].duration_minutes * 60000).toISOString(),
      resource_id: chosen[0].id, joined_resources: chosen.slice(1).map(r => r.id) });
  }
  return slots;
}

export async function availableAppointments(client: SupabaseClient, organizationId: string, resourceId: string, from: Date, partySize = 1, excludeBookingId?: string, calendarDay?: string) {
  const slots = await poolAppointments(client, organizationId, [resourceId], from, { party: partySize, excludeBookingId, calendarDay });
  return slots.map(({ starts_at, ends_at }) => ({ starts_at, ends_at }));
}

type Reservation = {
  organizationId: string; resources: AgendaResource[]; leadId: string; start: Date; party: number; key: string;
  conversationId?: string | null; agentId?: string | null; replace?: { id: string; version: number; resourceId: string } | null;
  /** Present (even null) when the booking keeps the catalog item and the service facts. */
  item?: string | null; customer?: boolean;
};
/** Books a table or person that is free now. Another customer may win the race, so the next free one is tried before giving up. */
export async function reserveFromPool(client: SupabaseClient, input: Reservation): Promise<{ data: AgendaBooking | null; error: string | null }> {
  const { resources, start, party } = input, at = start.toISOString();
  const notice = Math.min(...resources.map(r => r.min_notice_minutes ?? 0));
  if (input.customer && start.getTime() > Date.now() && start.getTime() < Date.now() + notice * 60000) return { data: null, error: "TOO_SOON" };
  // The key belongs to the request, not to the table: a repeated request finds the same booking.
  const previous = await client.from("customer_agenda_bookings").select("*").eq("organization_id", input.organizationId).eq("request_key", input.key).maybeSingle();
  if (previous.data) {
    const booking = previous.data as AgendaBooking;
    return booking.status === "booked" && booking.lead_id === input.leadId && Date.parse(booking.starts_at) === start.getTime() && booking.party_size === party
      ? { data: booking, error: null } : { data: null, error: "REQUEST_KEY_CONFLICT" };
  }
  // A customer never gets a paid service for free, whatever the way in. The team can.
  if (input.customer) {
    const { bookingCharge, chargeFor } = await import("./agenda-charges");
    if (!input.replace && await chargeFor(client, input.organizationId, resources, input.leadId, party)) return { data: null, error: "PAYMENT_REQUIRED" };
    // Moving a paid booking at the last minute would bring back a refund that had already been lost.
    const paid = input.replace ? await bookingCharge(client, input.organizationId, input.replace.id) : null;
    if (paid?.money === "held") {
      const { refundDeadline } = await import("./agenda-charge-view");
      const booking = await client.from("customer_agenda_bookings").select("starts_at").eq("organization_id", input.organizationId).eq("id", input.replace!.id).maybeSingle();
      if (!booking.data || refundDeadline(paid, booking.data.starts_at) <= Date.now()) return { data: null, error: "RESCHEDULE_LATE" };
    }
  }
  const direct = resources.length === 1 && !resources[0].google_connected;
  let error = "SLOT_UNAVAILABLE";
  for (let attempt = 0; attempt < (direct ? 1 : 4); attempt++) {
    let picked = { resource_id: resources[0]?.id, joined_resources: [] as string[] };
    if (!direct) {
      const slot = (await poolAppointments(client, input.organizationId, resources.map(r => r.id), start,
        { party, excludeBookingId: input.replace?.id, prefer: input.replace?.resourceId, customer: input.customer, leadId: input.leadId, limit: 1 }))[0];
      if (!slot || slot.starts_at !== at) return { data: null, error };
      picked = slot;
    }
    const saved = await client.rpc(input.item === undefined ? "reserve_customer_appointment" : "reserve_customer_appointment_item", {
      ...(input.item === undefined ? {} : { p_item: input.item }),
      p_org: input.organizationId, p_resource: picked.resource_id, p_lead: input.leadId, p_start: at, p_party: party, p_key: input.key,
      p_conversation: input.conversationId ?? null, p_agent: input.agentId ?? null,
      p_replace: input.replace?.id ?? null, p_version: input.replace?.version ?? null,
      ...(picked.joined_resources.length ? { p_joined: picked.joined_resources } : {}),
    });
    if (!saved.error) return { data: saved.data as AgendaBooking, error: null };
    error = saved.error.message;
    if (!error.includes("SLOT_UNAVAILABLE")) break;
  }
  return { data: null, error };
}

/** Alternatives on both sides of the requested time, then the next days. */
export async function closeAppointments(client: SupabaseClient, organizationId: string, resources: AgendaResource[], wanted: Date, party: number, timezone: string,
  options: { excludeBookingId?: string; prefer?: string; leadId?: string } = {}) {
  const dayOf = (at: string) => localContactTime(new Date(at), timezone).day;
  const day = dayOf(wanted.toISOString());
  const slots = (await poolAppointments(client, organizationId, resources.map(r => r.id), new Date(Math.max(Date.now(), wanted.getTime() - 86400000)),
    { party, ...options, customer: true, limit: 700 })).filter(s => dayOf(s.starts_at) >= day);
  return nearestSlots(slots, wanted.getTime(), dayOf);
}

/** Same service, for choosing another table without changing the promise made to the customer. */
export function sameServiceTables(resource: AgendaResource, resources: AgendaResource[]) {
  return resource.kind === "table" && !resource.google_connected
    ? resources.filter(r => r.enabled && !r.google_connected && poolKey(r) === poolKey(resource)) : [resource];
}
export function withinHours(resource: Pick<AgendaResource,"blocked_dates"|"weekly_hours"|"closed_on_holidays"|"open_holidays">,
  local: { day: string; minute: number }, finish: { day: string; minute: number }) {
  const closed = (day: string) => resource.blocked_dates.includes(day) || closedHoliday(resource, day) !== null;
  if (closed(local.day) || (finish.minute !== 0 && closed(finish.day))) return false;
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
      && end <= stop && !closed(previous);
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
    SERIES_RESOURCE: "Este atendimento está ligado ao Google Agenda e não aceita horário fixo.",
    SERIES_LIMIT: "Este cliente já tem cinco horários fixos. Encerre um antes de criar outro.",
    STALE_SERIES: "Esse horário fixo já foi encerrado ou mudou. Atualize antes de continuar.",
    RESCHEDULE_LATE: "O prazo para remarcar esta reserva paga já passou. Fale com a empresa.",
    PAYMENT_REQUIRED: "Este atendimento é reservado com pagamento, pelo WhatsApp da empresa.",
    TOO_SOON: "Esse horário está muito próximo. A empresa pede mais antecedência.",
    STALE_AGENDA_SETUP: "A agenda mudou em outra tela. Atualize e tente de novo.",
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
