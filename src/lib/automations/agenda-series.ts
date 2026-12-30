import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { poolAppointments, type AgendaResource } from "./agenda";
import { calendarDate, minutesInDay, shiftDate } from "./calendar-view";
import type { AgendaSeries, SeriesDates } from "./agenda-series-view";

const columns = "id,organization_id,lead_id,resource_id,joined_resources,party_size,first_day,start_time,every_weeks,last_day,made_until,skipped,status,created_at";
/** Days already on the calendar. Beyond them the time is kept, without a booking yet. */
export const seriesHorizon = (weeks: number) => weeks <= 2 ? 60 : 90;

export async function listSeries(client: SupabaseClient, org: string, leadId?: string) {
  let query = client.from("customer_agenda_series").select(`${columns},lead:leads(display_name)`).eq("organization_id", org).eq("status", "active");
  if (leadId) query = query.eq("lead_id", leadId);
  const result = await query.order("created_at").limit(leadId ? 10 : 500);
  if (result.error) throw new Error("Não foi possível consultar os horários fixos.");
  return ((result.data ?? []) as unknown as Array<AgendaSeries & { lead?: unknown }>).map(row => ({ ...row, lead: (Array.isArray(row.lead) ? row.lead[0] : row.lead) ?? null })) as AgendaSeries[];
}

type NewSeries = {
  org: string; leadId: string; pool: AgendaResource[]; party: number; start: Date; weeks: number; lastDay?: string | null; timezone: string; key: string;
  item?: string | null; conversationId?: string | null; agentId?: string | null; replaceId?: string | null; joinTables?: boolean; customer?: boolean;
};

/** Looks for who can keep the time on most days. Nothing is written: the answer says which days work and which do not. */
export async function planSeries(client: SupabaseClient, input: NewSeries): Promise<{ data: (SeriesDates & { joined: string[] }) | null; error: string | null }> {
  const { pool, party } = input, table = pool[0]?.kind === "table";
  if (input.customer && input.start.getTime() < Date.now() + Math.min(...pool.map(r => r.min_notice_minutes ?? 0)) * 60000) return { data: null, error: "TOO_SOON" };
  let options = pool.filter(r => !r.google_connected && (!table || r.capacity >= party)).sort((a, b) => table ? a.capacity - b.capacity : 0).slice(0, 12)
    .map(resource => ({ resource_id: resource.id, joined: [] as string[] }));
  if (!options.length && table && input.joinTables) {
    const slot = (await poolAppointments(client, input.org, pool.map(r => r.id), input.start, { party, leadId: input.leadId, limit: 1 }))[0];
    if (slot?.starts_at === input.start.toISOString()) options = [{ resource_id: slot.resource_id, joined: slot.joined_resources }];
  }
  let best: (SeriesDates & { joined: string[] }) | null = null, error = pool.length && pool.every(r => r.google_connected) ? "SERIES_RESOURCE" : "SLOT_UNAVAILABLE";
  for (const option of options) {
    const tried = await call(client, input, option, true);
    if (tried.error) { error = tried.error; continue; }
    if (!tried.data?.made.length) continue;
    // The first day asked weighs more than any other.
    const score = (dates: SeriesDates) => dates.skipped.length + (dates.made[0] === calendarDate(input.start, input.timezone) ? 0 : 100);
    if (!best || score(tried.data) < score(best)) best = { ...tried.data, joined: option.joined };
    if (score(best) === 0) break;
  }
  return best ? { data: best, error: null } : { data: null, error };
}

export async function createSeries(client: SupabaseClient, input: NewSeries, plan: { resource_id: string; joined: string[] }) {
  return call(client, input, plan, false);
}

async function call(client: SupabaseClient, input: NewSeries, option: { resource_id: string; joined: string[] }, dry: boolean): Promise<{ data: SeriesDates | null; error: string | null }> {
  const minute = minutesInDay(input.start.toISOString(), input.timezone), today = calendarDate(new Date(), input.timezone), first = calendarDate(input.start, input.timezone);
  const result = await client.rpc("create_agenda_series", {
    p_org: input.org, p_lead: input.leadId, p_resource: option.resource_id, p_joined: option.joined, p_party: input.party, p_first: first,
    p_time: `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`, p_weeks: input.weeks, p_last: input.lastDay ?? null,
    p_item: input.item ?? null, p_conversation: input.conversationId ?? null, p_agent: input.agentId ?? null, p_key: dry ? `plan:${input.key}`.slice(0, 180) : input.key,
    p_until: shiftDate(first > today ? first : today, seriesHorizon(input.weeks)), p_replace: input.replaceId ?? null, p_dry: dry,
  });
  return result.error ? { data: null, error: result.error.message } : { data: result.data as SeriesDates, error: null };
}

export async function endSeries(client: SupabaseClient, org: string, id: string, actor: string) {
  const result = await client.rpc("end_agenda_series", { p_org: org, p_series: id, p_actor: actor, p_silent: false });
  if (result.error) throw new Error("Não foi possível encerrar o horário fixo.");
  return result.data as number | null;
}

/** Keeps the coming weeks on the calendar. Once a day is enough for each fixed time. */
export async function sweepSeries(client: SupabaseClient, now = Date.now()) {
  const today = new Date(now - 3 * 3600000).toISOString().slice(0, 10), summary = { extended: 0, ended: 0, errors: 0 };
  const over = await client.from("customer_agenda_series").update({ status: "ended", ended_at: new Date(now).toISOString() }).eq("status", "active").lt("last_day", shiftDate(today, -1)).select("id");
  if (over.error) throw new Error(over.error.message);
  summary.ended = over.data?.length ?? 0;
  const due = await client.from("customer_agenda_series").select("id,every_weeks,made_until").eq("status", "active").lt("made_until", shiftDate(today, 90)).order("made_until").limit(1000);
  if (due.error) throw new Error(due.error.message);
  for (const row of (due.data ?? []) as Array<{ id: string; every_weeks: number; made_until: string }>) {
    const until = shiftDate(today, seriesHorizon(row.every_weeks));
    if (row.made_until >= until) continue;
    const result = await client.rpc("extend_agenda_series", { p_series: row.id, p_until: until });
    if (!result.error) summary.extended++;
    // A paused calendar waits for its return.
    else if (!result.error.message.includes("AGENDA_UNAVAILABLE")) { summary.errors++; console.error("agenda_series_failed", row.id, result.error.message.slice(0, 120)); }
    if (summary.extended >= 200) break;
  }
  return summary;
}
