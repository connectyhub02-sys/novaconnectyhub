import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeBrazilianWhatsappPhone } from "@/lib/agents/responsible-human";
import { getContractAccess } from "@/lib/billing/contract-access";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { resolveConversationSender } from "@/lib/whatsapp/conversation-sender";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { poolAppointments, reserveFromPool, type AgendaBooking, type AgendaResource, type AgendaSlot } from "./agenda";
import { localContactTime } from "./contact-window";
import { prepareLeadContact } from "./lead-contact-preferences";
import { chargeFor } from "./agenda-charges";
import { waitlistPeriod, type WaitlistEntry } from "./agenda-waitlist-view";

const columns = "id,organization_id,lead_id,conversation_id,agent_id,resource_ids,catalog_item_id,party_size,first_day,last_day,from_time,to_time,replace_booking_id,status,booking_id,offer_token,offered_resource,offered_joined,offered_start,offered_end,offer_expires_at,seen_starts,missed,check_due,attempts,problem,created_at";
const dayPattern = /^\d{4}-\d{2}-\d{2}$/, timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = 86400000;
/** A time starting sooner than this is not worth asking about. */
const nearest = 45 * 60000;

export type WaitlistWindow = Pick<WaitlistEntry, "first_day" | "last_day" | "from_time" | "to_time">;

/** Checks the days and the part of the day the customer accepts. */
export function readWaitlistWindow(input: { firstDay: unknown; lastDay?: unknown; fromTime?: unknown; toTime?: unknown }, today: string): WaitlistWindow {
  const first = input.firstDay, last = input.lastDay || first, from = input.fromTime || null, to = input.toTime || null;
  if (typeof first !== "string" || typeof last !== "string" || !dayPattern.test(first) || !dayPattern.test(last) || !Number.isFinite(Date.parse(first)) || !Number.isFinite(Date.parse(last)))
    throw new Error("Informe os dias que servem para o cliente.");
  if (last < first || last < today) throw new Error("O último dia precisa ser hoje ou depois do primeiro dia.");
  if (Date.parse(last) - Date.parse(first) > 31 * DAY) throw new Error("A espera vale para um período de até 31 dias.");
  if (Date.parse(last) - Date.parse(today) > 365 * DAY) throw new Error("Escolha dias dentro do próximo ano.");
  if (!from && !to) return { first_day: first, last_day: last, from_time: null, to_time: null };
  const start = from ?? "00:00", end = to ?? "23:59";
  if (typeof start !== "string" || typeof end !== "string" || !timePattern.test(start) || !timePattern.test(end) || end <= start) throw new Error("Confira o horário que serve para o cliente.");
  return { first_day: first, last_day: last, from_time: start, to_time: end };
}

/** Openings inside what the customer accepts, soonest first. */
export async function waitlistOpenings(client: SupabaseClient, org: string, timezone: string,
  entry: WaitlistWindow & { resource_ids: string[]; party_size: number; lead_id: string; replace_booking_id?: string | null }, options: { first?: boolean; notBefore?: number } = {}) {
  const found: AgendaSlot[] = [], from = entry.from_time?.slice(0, 5), to = entry.to_time?.slice(0, 5);
  const notBefore = options.notBefore ?? Date.now();
  let cursor = Math.max(notBefore, Date.parse(`${entry.first_day}T00:00:00Z`) - 14 * 3600000);
  const end = Date.parse(`${entry.last_day}T00:00:00Z`) + 38 * 3600000;
  for (; cursor < end; cursor += 7 * DAY) {
    const slots = await poolAppointments(client, org, entry.resource_ids, new Date(cursor),
      { party: entry.party_size, customer: true, leadId: entry.lead_id, excludeBookingId: entry.replace_booking_id ?? undefined, limit: 700 });
    for (const slot of slots) {
      const at = Date.parse(slot.starts_at), local = localContactTime(new Date(at), timezone);
      const clock = `${String(Math.floor(local.minute / 60)).padStart(2, "0")}:${String(local.minute % 60).padStart(2, "0")}`;
      if (at < notBefore || at >= cursor + 7 * DAY || local.day < entry.first_day || local.day > entry.last_day || (from && clock < from) || (to && clock > to)) continue;
      found.push(slot);
    }
    if (options.first && found.length) break;
  }
  return found;
}

export async function listWaitlist(client: SupabaseClient, org: string, leadId?: string) {
  let query = client.from("customer_agenda_waitlist").select(`${columns},lead:leads(display_name,phone_number)`).eq("organization_id", org).in("status", ["waiting", "offered"]);
  if (leadId) query = query.eq("lead_id", leadId);
  const result = await query.order("created_at").limit(leadId ? 10 : 300);
  if (result.error) throw new Error("Não foi possível consultar a lista de espera.");
  return ((result.data ?? []) as unknown as Array<WaitlistEntry & { lead?: unknown }>).map(row => ({ ...row, lead: (Array.isArray(row.lead) ? row.lead[0] : row.lead) ?? null })) as WaitlistEntry[];
}

/** One place per person and service: asking again only changes the days and hours, never the place in line. */
export async function joinWaitlist(client: SupabaseClient, input: WaitlistWindow & {
  org: string; leadId: string; resourceIds: string[]; party: number; item?: string | null; replaceBookingId?: string | null; conversationId?: string | null; agentId?: string | null;
}) {
  const current = await listWaitlist(client, input.org, input.leadId);
  const same = current.find(row => row.resource_ids.some(id => input.resourceIds.includes(id)));
  if (same?.status === "offered") throw new Error("Já existe uma vaga guardada para este cliente. Responda a ela antes de mudar a espera.");
  const values = {
    first_day: input.first_day, last_day: input.last_day, from_time: input.from_time, to_time: input.to_time, resource_ids: input.resourceIds, party_size: input.party,
    catalog_item_id: input.item ?? null, replace_booking_id: input.replaceBookingId ?? null,
    ...(input.conversationId ? { conversation_id: input.conversationId } : {}), ...(input.agentId ? { agent_id: input.agentId } : {}),
    seen_starts: [], missed: 0, attempts: 0, problem: null, check_due: new Date().toISOString(), updated_at: new Date().toISOString(),
  };
  if (!same && current.length >= 3) throw new Error("Este cliente já está em três listas de espera. Tire uma antes de incluir outra.");
  const saved = same
    ? await client.from("customer_agenda_waitlist").update(values).eq("organization_id", input.org).eq("id", same.id).eq("status", "waiting").select("id").maybeSingle()
    : await client.from("customer_agenda_waitlist").insert({ ...values, organization_id: input.org, lead_id: input.leadId }).select("id").maybeSingle();
  if (saved.error || !saved.data) throw new Error("Não foi possível entrar na lista de espera.");
  return { id: String((saved.data as { id: string }).id), updated: Boolean(same) };
}

export async function releaseWaitlist(client: SupabaseClient, entry: Pick<WaitlistEntry, "id" | "organization_id" | "offer_token">, reason: "passed" | "missed" | "unsent" | "left") {
  const result = await client.rpc("release_agenda_waitlist", { p_org: entry.organization_id, p_entry: entry.id, p_token: entry.offer_token, p_reason: reason });
  if (result.error) throw new Error("Não foi possível atualizar a lista de espera.");
  return result.data as string | null;
}

const longWhen = (at: string, timezone: string) => {
  const date = new Date(at);
  return `${date.toLocaleDateString("pt-BR", { timeZone: timezone, weekday: "long", day: "2-digit", month: "2-digit" })}, às ${date.toLocaleTimeString("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" })}`;
};

export function waitlistMessage(input: { service: string; person?: string | null; party: number; start: string; expires: string; timezone: string; replaces?: string | null }) {
  const until = new Date(input.expires), day = (at: Date) => localContactTime(at, input.timezone).day;
  const clock = until.toLocaleTimeString("pt-BR", { timeZone: input.timezone, hour: "2-digit", minute: "2-digit" });
  return [
    "Abriu uma vaga!",
    `${input.service}${input.person && input.person !== input.service ? ` · ${input.person}` : ""}${input.party > 1 ? ` · ${input.party} pessoas` : ""}`,
    `📅 ${longWhen(input.start, input.timezone)}.`,
    ...(input.replaces ? [`Ela entra no lugar do seu horário de ${longWhen(input.replaces, input.timezone)}.`] : []),
    `Guardei para você até ${clock}${day(until) !== day(new Date()) ? " de amanhã" : ""}. Quer ficar com ela?`,
  ].join("\n");
}

type Company = { enabled: boolean; whatsapp_enabled: boolean; timezone: string; waitlist_minutes: number; booking_agent_id: string | null };

async function sendOffer(client: SupabaseClient, entry: WaitlistEntry, company: Company, resources: AgendaResource[]) {
  const org = entry.organization_id;
  const lead = await client.from("leads").select("id,phone_number,status,metadata").eq("organization_id", org).eq("id", entry.lead_id).maybeSingle();
  if (lead.error) throw new Error("contact_unavailable");
  const metadata = (lead.data?.metadata ?? {}) as { whatsapp_opt_out?: boolean; opt_out?: { requested_at?: string } };
  const phone = normalizeBrazilianWhatsappPhone(lead.data?.phone_number ?? "");
  if (!lead.data || !phone || lead.data.status === "archived" || metadata.whatsapp_opt_out === true || metadata.opt_out?.requested_at || !(await prepareLeadContact(client, org, entry.lead_id))) return "stopped" as const;
  let agentId = entry.agent_id ?? company.booking_agent_id;
  let sender = await resolveConversationSender(client, { organizationId: org, leadId: entry.lead_id, conversationId: entry.conversation_id, agentId });
  if (!sender && !agentId && !entry.conversation_id) {
    // Added by the team, without a conversation: only when there is a single WhatsApp to choose.
    const lines = await client.from("whatsapp_instances").select("metadata").eq("organization_id", org).eq("status", "connected").limit(2);
    agentId = lines.data?.length === 1 ? (lines.data[0].metadata as { agent_id?: string } | null)?.agent_id ?? null : null;
    if (agentId) sender = await resolveConversationSender(client, { organizationId: org, leadId: entry.lead_id, agentId });
  }
  if (!sender?.whatsappInstanceId) throw new Error("whatsapp_unavailable");
  const instance = await client.from("whatsapp_instances").select("id,instance_token_encrypted").eq("organization_id", org).eq("id", sender.whatsappInstanceId).eq("status", "connected").maybeSingle();
  if (instance.error || !instance.data?.instance_token_encrypted) throw new Error("whatsapp_unavailable");
  const resource = resources.find(r => r.id === entry.offered_resource)!;
  const replaces = entry.replace_booking_id ? await client.from("customer_agenda_bookings").select("starts_at").eq("organization_id", org).eq("id", entry.replace_booking_id).eq("status", "booked").maybeSingle() : null;
  const text = waitlistMessage({ service: resource.service_name || resource.name, person: resource.kind === "table" ? null : resource.name, party: entry.party_size,
    start: entry.offered_start!, expires: entry.offer_expires_at!, timezone: company.timezone, replaces: replaces?.data?.starts_at as string | undefined });
  const [credentials, agent] = [await loadUazapiCredentials(client), sender.agentId ? await client.from("agent_registry").select("persona_name,name").eq("organization_id", org).eq("id", sender.agentId).maybeSingle() : null];
  const token = decryptCredentialValue(instance.data.instance_token_encrypted);
  const conversationId = entry.conversation_id ?? sender.conversation?.id ?? null;
  let response: Response;
  try {
    response = await fetchWhatsappOutbound(`${credentials.baseUrl}/send/menu`, {
      method: "POST", headers: { "Content-Type": "application/json", token }, signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ number: phone, type: "button", text, choices: [["Quero essa vaga", "take"], ["Não posso", "pass"], ["Sair da lista", "leave"]].map(([label, action]) => `${label}|agenda-wait:${entry.offer_token}:${action}`),
        footerText: agent?.data?.persona_name ?? agent?.data?.name ?? "Agenda", track_source: "connectyhub", track_id: `agenda_wait_${entry.offer_token}` }),
    }, { instanceId: instance.data.id, client });
  } catch (error) {
    // It may have left: keep the time held until the deadline instead of writing twice.
    if (error instanceof Error && /timeout|aborted/i.test(`${error.name} ${error.message}`)) return "uncertain" as const;
    throw error;
  }
  if (!response.ok) throw new Error("delivery_refused");
  if (conversationId) await client.from("conversation_messages").insert({
    organization_id: org, conversation_id: conversationId, lead_id: entry.lead_id, whatsapp_instance_id: instance.data.id, provider: "uazapi", direction: "outbound",
    message_type: "interactive", text_content: text, occurred_at: new Date().toISOString(), payload: { delivery_source: "customer_agenda_waitlist", waitlist_id: entry.id },
  });
  return "sent" as const;
}

/** Every two minutes: offers that got no answer go to the next person, and what opened goes to the first in line. */
export async function sweepWaitlist(client: SupabaseClient, now = Date.now()) {
  const summary = { offered: 0, missed: 0, closed: 0, errors: 0 };
  const late = await client.from("customer_agenda_waitlist").select(columns).eq("status", "offered").lte("offer_expires_at", new Date(now).toISOString()).limit(100);
  if (late.error) throw new Error(late.error.message);
  for (const entry of (late.data ?? []) as unknown as WaitlistEntry[]) { await releaseWaitlist(client, entry, "missed"); summary.missed++; }
  const past = await client.from("customer_agenda_waitlist").update({ status: "expired", check_due: null, updated_at: new Date(now).toISOString() })
    .eq("status", "waiting").lt("last_day", new Date(now - 36 * 3600000).toISOString().slice(0, 10)).select("id");
  if (past.error) throw new Error(past.error.message);
  summary.closed = past.data?.length ?? 0;

  const due = await client.from("customer_agenda_waitlist").select("organization_id").eq("status", "waiting").lte("check_due", new Date(now).toISOString()).order("check_due").limit(500);
  if (due.error) throw new Error(due.error.message);
  for (const org of [...new Set((due.data ?? []).map(row => String(row.organization_id)))].slice(0, 30)) {
    try { summary.offered += await serveCompany(client, org, now); }
    catch (error) { summary.errors++; console.error("agenda_waitlist_failed", org, error instanceof Error ? error.message : "unknown"); }
  }
  return summary;
}

async function serveCompany(client: SupabaseClient, org: string, now: number) {
  const settings = await client.from("customer_agenda_settings").select("enabled,whatsapp_enabled,timezone,waitlist_minutes,booking_agent_id").eq("organization_id", org).maybeSingle();
  const company = settings.data as Company | null;
  if (settings.error) throw new Error("settings_unavailable");
  if (!company?.enabled || company.whatsapp_enabled === false || !company.waitlist_minutes) return 0;
  // Nobody is written to at night: what opened stays marked until the morning.
  const { minute } = localContactTime(new Date(now), company.timezone);
  if (minute < 8 * 60 || minute >= 20 * 60) return 0;
  if (!(await getContractAccess(org, client)).allowed) return 0;
  const [line, all] = await Promise.all([
    client.from("customer_agenda_waitlist").select(columns).eq("organization_id", org).eq("status", "waiting").lte("check_due", new Date(now).toISOString()).order("created_at").limit(60),
    client.from("customer_agenda_resources").select("*").eq("organization_id", org).eq("enabled", true),
  ]);
  if (line.error || all.error) throw new Error("line_unavailable");
  const resources = (all.data ?? []) as AgendaResource[];
  let offered = 0;
  for (const entry of (line.data ?? []) as unknown as WaitlistEntry[]) {
    const checked = () => client.from("customer_agenda_waitlist").update({ check_due: null }).eq("id", entry.id).eq("status", "waiting").eq("check_due", entry.check_due!);
    const pool = entry.resource_ids.filter(id => resources.some(r => r.id === id));
    if (!pool.length) { await checked(); continue; }
    const seen = new Set(entry.seen_starts.map(at => Date.parse(at)));
    const openings = await waitlistOpenings(client, org, company.timezone, { ...entry, resource_ids: pool }, { notBefore: now + nearest });
    const slot = openings.find(s => !seen.has(Date.parse(s.starts_at)));
    if (!slot) { await checked(); continue; }
    const start = Date.parse(slot.starts_at), expires = Math.min(now + company.waitlist_minutes * 60000, start - 30 * 60000);
    const held = await client.rpc("offer_agenda_waitlist", { p_org: org, p_entry: entry.id, p_resource: slot.resource_id, p_joined: slot.joined_resources, p_start: slot.starts_at, p_end: slot.ends_at, p_expires: new Date(expires).toISOString() });
    if (held.error) throw new Error("hold_failed");
    if (!held.data) continue;
    const offer = held.data as WaitlistEntry;
    // Someone may have booked between the reading and the hold. From here on nobody else can.
    const still = await poolAppointments(client, org, [slot.resource_id, ...slot.joined_resources], new Date(start), { party: entry.party_size, customer: true, leadId: entry.lead_id, excludeBookingId: entry.replace_booking_id ?? undefined, limit: 1 });
    if (still[0]?.starts_at !== slot.starts_at) { await releaseWaitlist(client, offer, "passed"); continue; }
    try {
      const result = await sendOffer(client, offer, company, resources);
      if (result === "stopped") { await releaseWaitlist(client, offer, "left"); continue; }
      await client.from("customer_agenda_waitlist").update({ problem: result === "uncertain" ? "delivery_unconfirmed" : null, attempts: 0 }).eq("id", entry.id);
      offered++;
    } catch (error) {
      await releaseWaitlist(client, offer, "unsent");
      await client.from("customer_agenda_waitlist").update({ problem: error instanceof Error ? error.message.slice(0, 120) : "offer_failed" }).eq("id", entry.id);
    }
  }
  return offered;
}

export type WaitlistAnswer = { action: "take" | "pass" | "leave"; result: "booked" | "pay" | "gone" | "waiting" | "left" | "closed"; entry: WaitlistEntry; booking?: AgendaBooking };

/** Takes the held time. After the deadline it still works if nobody else got it. */
export async function takeWaitlistOffer(client: SupabaseClient, entry: WaitlistEntry): Promise<{ data: AgendaBooking | null; error: string | null }> {
  if (!entry.offered_start || !entry.offered_resource) return { data: null, error: "SLOT_UNAVAILABLE" };
  const org = entry.organization_id;
  const [all, previous] = await Promise.all([
    client.from("customer_agenda_resources").select("*").eq("organization_id", org).eq("enabled", true),
    entry.replace_booking_id ? client.from("customer_agenda_bookings").select("id,version,resource_id,status,appointment_context").eq("organization_id", org).eq("id", entry.replace_booking_id).maybeSingle() : null,
  ]);
  if (all.error || previous?.error) return { data: null, error: "UNAVAILABLE" };
  const resources = (all.data ?? []) as AgendaResource[];
  const chosen = resources.find(r => r.id === entry.offered_resource);
  if (!chosen) return { data: null, error: "SLOT_UNAVAILABLE" };
  const old = previous?.data?.status === "booked" ? previous.data : null;
  if (!old && await chargeFor(client, org, [chosen], entry.lead_id, entry.party_size)) return { data: null, error: "PAYMENT_REQUIRED" };
  return reserveFromPool(client, {
    organizationId: org, resources: chosen.kind === "table" ? resources.filter(r => entry.resource_ids.includes(r.id)) : [chosen],
    leadId: entry.lead_id, start: new Date(entry.offered_start), party: entry.party_size, key: `waitlist:${entry.id}:${new Date(entry.offered_start).toISOString()}`,
    conversationId: entry.conversation_id, agentId: entry.agent_id,
    item: old ? ((old.appointment_context as Record<string, string | null> | null)?.catalog_item_id ?? null) : entry.catalog_item_id,
    replace: old ? { id: old.id, version: old.version, resourceId: old.resource_id } : null,
  });
}

/** A tapped button of the offer. Only the phone that received it can answer. */
export async function answerWaitlistOffer(client: SupabaseClient, input: { organizationId: string; phone: string; token: string; action: WaitlistAnswer["action"] }): Promise<WaitlistAnswer | null> {
  const found = await client.from("customer_agenda_waitlist").select(`${columns},lead:leads(display_name,phone_number)`).eq("organization_id", input.organizationId).eq("offer_token", input.token).maybeSingle();
  if (found.error) throw new Error("waitlist_unavailable");
  const row = found.data as unknown as (WaitlistEntry & { lead: unknown }) | null;
  if (!row) return null;
  const entry = { ...row, lead: (Array.isArray(row.lead) ? row.lead[0] : row.lead) ?? null } as WaitlistEntry;
  if (normalizeBrazilianWhatsappPhone(entry.lead?.phone_number ?? "") !== normalizeBrazilianWhatsappPhone(input.phone)) return null;
  if (entry.status === "booked") return { action: input.action, result: input.action === "take" ? "booked" : "closed", entry };
  if (input.action === "leave") { await releaseWaitlist(client, entry, "left"); return { action: input.action, result: "left", entry }; }
  if (input.action === "pass") {
    if (entry.status === "offered") await releaseWaitlist(client, entry, "passed");
    return { action: input.action, result: ["waiting", "offered"].includes(entry.status) ? "waiting" : "closed", entry };
  }
  if (entry.status === "left") return { action: input.action, result: "closed", entry };
  const saved = await takeWaitlistOffer(client, entry);
  if (saved.data) {
    // The booking closes the wait by itself; this covers a wait that had already run out.
    await client.from("customer_agenda_waitlist").update({ status: "booked", booking_id: saved.data.id, check_due: null }).eq("id", entry.id);
    return { action: input.action, result: "booked", entry, booking: saved.data };
  }
  // The time stays held; the agent explains the price and sends the Pix when the customer agrees.
  if (saved.error === "PAYMENT_REQUIRED") return { action: input.action, result: "pay", entry };
  if (!/SLOT_UNAVAILABLE|OUTSIDE_HOURS|INVALID_APPOINTMENT|TOO_SOON|STALE_BOOKING|AGENDA_/.test(saved.error ?? "")) throw new Error("waitlist_booking_failed");
  if (entry.status === "offered") await releaseWaitlist(client, entry, "passed");
  return { action: input.action, result: entry.status === "expired" ? "closed" : "gone", entry };
}

export const waitlistWhen = longWhen;
export { waitlistPeriod };
