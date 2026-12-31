import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { mapSalesCatalogShippingSettings } from "@/lib/client-os/sales-catalog";
import { validateResource, type AgendaResource } from "@/lib/automations/agenda";
import { listOrganizationLocations, replaceOrganizationLocations } from "@/lib/company-locations/server";
import { formatOrganizationLocationAddress } from "@/lib/company-locations/shared";
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { isMeetingLink } from "@/lib/automations/meeting-link";
import { planAgenda, type PlannedResource } from "./agenda-plan";
import { companyFacts, nothingLive, type LiveSetup } from "./facts";
import { activeAnswers, activityQuestions, answerIs, validAnswer, type Answers, type AnswerValue } from "./questions";

export const profileSteps = ["empresa", "atendimento", "entrega", "agente", "canais", "final"] as const;
export type ProfileStep = typeof profileSteps[number];
/** resources: calendars this setup created, with a fingerprint that shows whether someone edited them later. */
type Setup = { resources?: Record<string, string>; turned_on?: boolean; location?: boolean };
export type CompanyProfile = {
  organization_id: string; answers: Answers; step: ProfileStep; skipped: string[]; setup: Setup;
  finished_at: string | null; dismissed_at: string | null; tour_state: "waiting" | "skipped" | "done"; started_at: string; updated_at: string;
};

export class CompanyProfileError extends Error {}

export async function readCompanyProfile(client: SupabaseClient, organizationId: string): Promise<CompanyProfile | null> {
  const { data, error } = await client.from("company_profiles").select("*").eq("organization_id", organizationId).maybeSingle();
  if (error) throw new CompanyProfileError("Não foi possível carregar as respostas da empresa.");
  return data as CompanyProfile | null;
}

/** Only known questions and valid values are kept; null removes an answer. */
export function cleanAnswers(activity: AgentActivityId, input: unknown): Record<string, AnswerValue | null> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new CompanyProfileError("Respostas inválidas.");
  const questions = new Map(activityQuestions(activity).map(question => [question.id, question])), clean: Record<string, AnswerValue | null> = {};
  for (const [id, value] of Object.entries(input)) {
    const question = questions.get(id);
    if (!question) continue;
    if (value === null) { clean[id] = null; continue; }
    const valid = validAnswer(question, value);
    if (valid === null) throw new CompanyProfileError(`Confira a resposta: ${question.ask}`);
    clean[id] = valid;
  }
  return clean;
}

export async function saveCompanyAnswers(client: SupabaseClient, input: { organizationId: string; userId: string; answers: Record<string, AnswerValue | null>; step?: ProfileStep | null; skip?: ProfileStep | null }) {
  const { data, error } = await client.rpc("save_company_profile", {
    p_org: input.organizationId, p_user: input.userId, p_answers: input.answers, p_step: input.step ?? null, p_skip: input.skip ?? null,
  });
  if (error || !data) throw new CompanyProfileError("Não foi possível salvar as respostas. Tente novamente.");
  return data as CompanyProfile;
}

/** What the company really has switched on. agentId: a calendar attended by another agent does not count for this one. */
export async function readLiveSetup(client: SupabaseClient, organizationId: string, agentId?: string | null): Promise<LiveSetup> {
  const [settings, resources, google, shipping] = await Promise.all([
    client.from("customer_agenda_settings").select("enabled,booking_agent_id,whatsapp_enabled").eq("organization_id", organizationId).maybeSingle(),
    client.from("customer_agenda_resources").select("kind,service_name,name,weekly_hours,location_url").eq("organization_id", organizationId).eq("enabled", true),
    client.from("customer_agenda_google_connections").select("resource_id,meet").eq("organization_id", organizationId).eq("meet", true).limit(1),
    client.from("intelligence_memory").select("id, organization_id, title, content, metadata, created_at, updated_at").eq("scope", "organization")
      .eq("organization_id", organizationId).eq("memory_type", "sales_catalog_shipping_settings").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (settings.error || resources.error || google.error || shipping.error) throw new CompanyProfileError("Não foi possível conferir o que está ligado.");
  const on = settings.data?.enabled === true && settings.data.whatsapp_enabled !== false
    && (!agentId || !settings.data.booking_agent_id || settings.data.booking_agent_id === agentId);
  const open = on ? (resources.data ?? []).filter(row => Array.isArray(row.weekly_hours) && row.weekly_hours.length) : [];
  const delivery = shipping.data ? mapSalesCatalogShippingSettings(shipping.data as never) : null;
  return {
    tables: open.some(row => row.kind === "table"),
    services: [...new Set(open.filter(row => row.kind !== "table").map(row => String(row.service_name || row.name)))],
    meet: Boolean(google.data?.length) || open.some(row => isMeetingLink(row.location_url as string | null)),
    delivery: delivery ? { local: delivery.localDeliveryEnabled, national: delivery.shippingEnabled, pickup: delivery.localPickup } : null,
  };
}

/** The company's own answers for the agent's instructions. Without answers, nothing is said. */
export async function loadCompanyFacts(client: SupabaseClient, organizationId: string, agentId?: string | null, channel: "whatsapp" | "other" = "whatsapp"): Promise<string[]> {
  const profile = await readCompanyProfile(client, organizationId);
  if (!profile || !Object.keys(profile.answers ?? {}).length) return [];
  const activity = await getCompanyActivity(client, organizationId);
  if (!activity) return [];
  // Unknown state counts as switched off: the agent never promises what could not be checked.
  const [live, locations] = await Promise.all([readLiveSetup(client, organizationId, agentId).catch(() => nothingLive), listOrganizationLocations(client, organizationId).catch(() => [])]);
  return companyFacts(activity, withPlace(profile.answers, locations), live, channel);
}

/** Whether there is an address comes from the company's locations, so changing it there is enough. */
export function withPlace(answers: Answers, locations: ReadonlyArray<{ isPrimary: boolean; serviceMode: string }>): Answers {
  const main = locations.find(row => row.isPrimary) ?? locations[0];
  return { ...answers, fixed_place: main ? main.serviceMode === "no_fixed_location" ? "nao" : "sim" : undefined };
}

const fingerprint = (row: Pick<AgendaResource, "name" | "service_name" | "kind" | "duration_minutes" | "capacity" | "weekly_hours"> & { buffer_minutes?: number | null; pooled?: boolean | null; location_address?: string | null }) =>
  createHash("sha256").update(JSON.stringify([row.kind, row.name, row.service_name, row.duration_minutes, row.capacity, row.buffer_minutes ?? 0, row.pooled === true, row.location_address ?? null,
    (row.weekly_hours ?? []).map(shift => [[...shift.days].sort((x, y) => x - y), shift.start, shift.end])])).digest("hex").slice(0, 24);
const same = (row: { kind: string; name: string; service_name: string }) => [row.kind, row.service_name, row.name].map(text => text.trim().toLowerCase()).join("|");

export type AgendaSetupResult = { state: "unused" | "ready" | "pending" | "kept"; message: string };

/**
 * Turns the answers into calendars and switches the agenda on. Running it again creates nothing twice.
 * Calendars made or edited by hand are never changed; the ones this setup created follow the answers.
 */
export async function applyAgendaSetup(client: SupabaseClient, organizationId: string): Promise<AgendaSetupResult> {
  const [profile, activity] = await Promise.all([readCompanyProfile(client, organizationId), getCompanyActivity(client, organizationId)]);
  if (!profile || !activity) return { state: "unused", message: "Responda primeiro como a empresa atende." };
  const locations = await listOrganizationLocations(client, organizationId);
  const open = locations.find(row => row.isPrimary && row.serviceMode === "public_storefront") ?? locations.find(row => row.serviceMode === "public_storefront");
  const plan = planAgenda(activity, withPlace(profile.answers, locations), open?.address ? formatOrganizationLocationAddress(open) : null);
  const [settings, saved] = await Promise.all([
    client.from("customer_agenda_settings").select("enabled").eq("organization_id", organizationId).maybeSingle(),
    client.from("customer_agenda_resources").select("*").eq("organization_id", organizationId),
  ]);
  if (settings.error || saved.error) throw new CompanyProfileError("Não foi possível consultar a agenda.");
  const all = (saved.data ?? []) as AgendaResource[], rows = all.filter(row => !row.removed_at), ours = profile.setup.resources ?? {};
  const untouched = (row: AgendaResource) => ours[row.id] === fingerprint(row);
  const byHand = rows.filter(row => row.enabled && !untouched(row));
  const wantedKeys = new Map(plan.resources.map(row => [same(row), row]));
  const remember = { ...ours };

  // Calendars of an older answer rest, with their bookings kept. Nothing is deleted.
  const leaving = plan.missing.length ? [] : rows.filter(row => row.enabled && untouched(row) && !wantedKeys.has(same(row)));
  if (leaving.length) {
    const rest = await client.from("customer_agenda_resources").update({ enabled: false }).eq("organization_id", organizationId).in("id", leaving.map(row => row.id));
    if (rest.error) throw new CompanyProfileError("Não foi possível atualizar a agenda.");
  }
  if (!plan.wanted) {
    if (byHand.length && settings.data?.enabled) return { state: "kept", message: "Você respondeu que não marca horário, mas a agenda está ligada com cadastros feitos por você. Ela continua como está." };
    if (settings.data?.enabled && profile.setup.turned_on) {
      const off = await client.from("customer_agenda_settings").update({ enabled: false, updated_at: new Date().toISOString() }).eq("organization_id", organizationId);
      if (off.error) throw new CompanyProfileError("Não foi possível desligar a agenda.");
      await saveSetup(client, organizationId, { ...profile.setup, resources: remember, turned_on: false });
    }
    return { state: "unused", message: "Agenda desligada: o agente não oferece reserva nem horário." };
  }
  if (plan.missing.length) return { state: "pending", message: `Falta informar ${plan.missing.join(" e ")}.` };

  // A company that already organised tables or services by hand keeps its own.
  const kinds = new Set(byHand.map(row => row.kind));
  // What the company removed by hand stays away while the answer behind it is the same.
  const refused = new Set(all.filter(row => row.removed_at && ours[row.id]).map(row => `${same(row)}#${ours[row.id]}`));
  const wanted = plan.resources.filter(row => !kinds.has(row.kind) && !refused.has(`${same(row)}#${fingerprint(row)}`));
  if (!wanted.length && !rows.some(row => row.enabled)) return { state: "kept", message: "Os atendimentos que você excluiu não voltam sozinhos. Para usar a agenda, cadastre em Agenda." };
  const existing = new Map(rows.map(row => [same(row), row]));
  const create: PlannedResource[] = [];
  for (const row of wanted) {
    const current = existing.get(same(row));
    if (!current) { create.push(row); continue; }
    if (!untouched(current) || (current.enabled && fingerprint(current) === fingerprint({ ...row }))) continue;
    const update = await client.from("customer_agenda_resources").update({ ...row, enabled: true }).eq("organization_id", organizationId).eq("id", current.id);
    if (update.error) throw new CompanyProfileError("Não foi possível atualizar a agenda.");
    remember[current.id] = fingerprint(row);
  }
  const clean = create.map(row => validateResource({ ...row, min_notice_minutes: 60 }));
  if (!settings.data?.enabled) {
    const on = await client.from("customer_agenda_settings").upsert({ organization_id: organizationId, enabled: true, updated_at: new Date().toISOString() }, { onConflict: "organization_id" });
    if (on.error) throw new CompanyProfileError("Não foi possível ligar a agenda.");
  }
  if (clean.length) {
    const made = await client.rpc("create_agenda_resources", { p_org: organizationId, p_rows: clean, p_choice: null, p_join: kinds.has("table") || !clean.some(row => row.kind === "table") ? null : plan.joinTables });
    if (made.error && !made.error.message.includes("DUPLICATE_RESOURCE")) throw new CompanyProfileError(made.error.message.includes("AGENDA_LIMIT") ? "O limite é de 300 mesas e profissionais por empresa." : "Não foi possível criar os horários da agenda.");
    const after = await client.from("customer_agenda_resources").select("*").eq("organization_id", organizationId);
    if (after.error) throw new CompanyProfileError("Não foi possível conferir a agenda.");
    const known = new Set(rows.map(row => row.id)), created = new Set(clean.map(same));
    for (const row of (after.data ?? []) as AgendaResource[]) if (!known.has(row.id) && created.has(same(row))) remember[row.id] = fingerprint(row);
  } else if (!kinds.has("table") && wanted.some(row => row.kind === "table")) {
    await client.from("customer_agenda_settings").update({ join_tables: plan.joinTables, updated_at: new Date().toISOString() }).eq("organization_id", organizationId);
  }
  await saveSetup(client, organizationId, { ...profile.setup, resources: remember, turned_on: profile.setup.turned_on || !settings.data?.enabled });
  if (wanted.length < plan.resources.length) return { state: "kept", message: "Agenda ligada. Os cadastros que você já tinha foram mantidos." };
  const tables = wanted.filter(row => row.kind === "table").length, services = [...new Set(wanted.filter(row => row.kind === "service").map(row => row.service_name))];
  return { state: "ready", message: `Agenda ligada: ${[tables ? `${tables} mesas` : "", services.join(", ")].filter(Boolean).join(" e ")}.` };
}

async function saveSetup(client: SupabaseClient, organizationId: string, setup: Setup) {
  const { error } = await client.from("company_profiles").update({ setup }).eq("organization_id", organizationId);
  if (error) throw new CompanyProfileError("Não foi possível guardar a configuração.");
}

export async function markCompanyProfile(client: SupabaseClient, organizationId: string, mark: { finished_at?: string; dismissed_at?: string; tour_state?: CompanyProfile["tour_state"] }) {
  const { error } = await client.from("company_profiles").update({ ...mark, updated_at: new Date().toISOString() }).eq("organization_id", organizationId);
  if (error) throw new CompanyProfileError("Não foi possível salvar.");
}


export type LocationInput = { none?: boolean; cep?: string; address?: string; city?: string; uf?: string; latitude?: number | null; longitude?: number | null };

/** Saves the main address and keeps every other unit the company already had. */
export async function saveCompanyAddress(client: SupabaseClient, input: { organizationId: string; userId: string; location: LocationInput }) {
  const { location } = input, text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const address = text(location.address, 240), city = text(location.city, 80), uf = text(location.uf, 2).toUpperCase(), cep = text(location.cep, 9);
  if (!location.none && (!address || !city)) throw new CompanyProfileError("Informe o endereço e a cidade, ou marque que não tem endereço fixo.");
  const saved = await listOrganizationLocations(client, input.organizationId);
  const main = saved.find(row => row.isPrimary) ?? saved[0] ?? null;
  const point = Number.isFinite(location.latitude) && Number.isFinite(location.longitude) && location.latitude !== null && location.longitude !== null;
  // The old point belongs to the old address.
  const moved = !main || main.address !== address || main.city !== city;
  const next = location.none
    ? { label: "Sem endereço fixo", serviceMode: "no_fixed_location", isPrimary: true }
    : { ...(main && main.serviceMode !== "no_fixed_location" ? main : { label: "Endereço principal", serviceMode: "private_headquarters" }), address, city, region: uf || null, cep, isPrimary: true,
      latitude: point ? location.latitude : moved ? null : main?.latitude ?? null, longitude: point ? location.longitude : moved ? null : main?.longitude ?? null, mapsUrl: moved ? null : main?.mapsUrl ?? null };
  await replaceOrganizationLocations({ client, organizationId: input.organizationId, userId: input.userId, locations: [next, ...saved.filter(row => row !== main).map(row => ({ ...row, isPrimary: false }))] });
  const profile = await readCompanyProfile(client, input.organizationId);
  if (profile) await saveSetup(client, input.organizationId, { ...profile.setup, location: !main || profile.setup.location === true });
}

/** The address opens to the public when the answers say people go there. Only for an address saved by this setup. */
export async function applyAddressAudience(client: SupabaseClient, organizationId: string, userId: string) {
  const [profile, activity] = await Promise.all([readCompanyProfile(client, organizationId), getCompanyActivity(client, organizationId)]);
  if (!profile?.setup.location || !activity) return;
  const saved = await listOrganizationLocations(client, organizationId), main = saved.find(row => row.isPrimary);
  const a = activeAnswers(activity, withPlace(profile.answers, saved));
  const open = answerIs(a, "dine_in", "sim") || answerIs(a, "pickup", "sim") || answerIs(a, "storefront", "sim") || answerIs(a, "place", "own", "both") || answerIs(a, "sells_where", "store");
  const mode = open ? "public_storefront" : "private_headquarters";
  if (!main || main.serviceMode === "no_fixed_location" || main.serviceMode === mode) return;
  await replaceOrganizationLocations({ client, organizationId, userId, locations: saved.map(row => row === main ? { ...row, serviceMode: mode } : row) });
}

/** For a company that already works here: what its settings already tell, for the owner to confirm. */
export async function suggestAnswers(client: SupabaseClient, organizationId: string, activity: AgentActivityId): Promise<Answers> {
  const [live, resources] = await Promise.all([
    readLiveSetup(client, organizationId),
    client.from("customer_agenda_resources").select("kind,capacity,duration_minutes,buffer_minutes,weekly_hours").eq("organization_id", organizationId).eq("enabled", true),
  ]);
  const tables = (resources.data ?? []).filter(row => row.kind === "table"), services = (resources.data ?? []).filter(row => row.kind !== "table");
  const first = tables[0] ?? services[0];
  const guess: Answers = {
    ...(live.tables ? { dine_in: "sim", tables: "sim", tables_count: tables.length, tables_seats: tables[0]?.capacity, tables_minutes: tables[0]?.duration_minutes } : {}),
    ...(live.services.length ? { appointments: "sim", duration: services[0]?.duration_minutes, buffer: services[0]?.buffer_minutes ?? 0 } : {}),
    ...(live.meet ? { video: "sim" } : {}),
    ...(first?.weekly_hours ? { hours: first.weekly_hours } : {}),
    ...(live.delivery ? { delivery: live.delivery.local || live.delivery.national ? "sim" : undefined, pickup: live.delivery.pickup ? "sim" : undefined,
      sells_where: live.delivery.local && live.delivery.national ? "both" : live.delivery.national ? "brazil" : live.delivery.local ? "region" : undefined } : {}),
  };
  const kept: Answers = {};
  for (const question of activityQuestions(activity)) {
    const value = guess[question.id] === undefined ? null : validAnswer(question, guess[question.id]);
    if (value !== null) kept[question.id] = value;
  }
  return kept;
}
