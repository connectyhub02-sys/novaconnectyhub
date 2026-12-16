import "server-only";

import { GatewayHttpError } from "./gateway";
import { assertMetaNumberGranted, type MetaGuardContext } from "./meta-guard";
import { metaApiActor, panelCall } from "./meta-actor";
import { parsePhoneList } from "./meta-api-policy";
import { officialConnection } from "@/lib/meta/whatsapp-cloud";
import { officialPhone } from "@/lib/meta/whatsapp-policy";
import { changeOfficialCampaign, officialCampaignBilling, officialCampaignDraft, prepareOfficialCampaign } from "@/lib/meta/whatsapp-campaigns";
import { officialCampaigns } from "@/lib/meta/whatsapp-inbox";
import { contactListId, loadContactList, saveContactList } from "@/lib/meta/contact-lists";
import { parseContactText } from "@/lib/meta/contact-list-policy";

/** WhatsApp campaigns, contact lists, opt-outs and number health through the public API (phase 1). */

const org = (context: MetaGuardContext) => context.auth.apiClient.organization_id;
const uuid = (value: unknown, label: string) => {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)) throw new GatewayHttpError(404, `${label}_not_found`, "Identificador não encontrado.");
  return value;
};
const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

/** Contacts as JSON become the same CSV the panel imports, so validation and limits stay identical. */
function contactsCsv(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 10000) throw new GatewayHttpError(400, "invalid_request", "contacts: envie de 1 a 10.000 contatos { phone, name? }.");
  const lines = (value as unknown[]).map((item, index) => {
    const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
    if (typeof row.phone !== "string") throw new GatewayHttpError(400, "invalid_request", `contacts[${index}].phone obrigatório.`);
    const name = typeof row.name === "string" ? row.name.slice(0, 120) : "";
    return `${csvCell(row.phone)};${csvCell(name)}`;
  });
  return `telefone;nome\n${lines.join("\n")}`;
}

export async function listCampaigns(context: MetaGuardContext) {
  return { data: await panelCall(() => officialCampaigns(context.auth.client, org(context))) };
}

export async function getCampaign(context: MetaGuardContext, id: string) {
  const row = await context.auth.client.from("meta_whatsapp_campaigns")
    .select("id,name,status,phone_number_id,template_name,language,scheduled_at,created_at,updated_at,pause_code,contact_list_id,contact_list_revision,template_snapshot")
    .eq("organization_id", org(context)).eq("id", uuid(id, "campaign")).maybeSingle();
  if (row.error) throw new GatewayHttpError(503, "campaign_unavailable", "Não foi possível consultar a campanha.");
  if (!row.data) throw new GatewayHttpError(404, "campaign_not_found", "Campanha não encontrada.");
  const loaded = row.data;
  const { template_snapshot: template, ...campaign } = loaded;
  const [billing, summaries] = await Promise.all([
    panelCall(() => officialCampaignBilling(context.auth.client, org(context), loaded)),
    panelCall(() => officialCampaigns(context.auth.client, org(context))),
  ]);
  const summary = (summaries as Array<Record<string, unknown>>).find((item) => item.id === campaign.id) ?? null;
  return { ...campaign, connection_id: campaign.phone_number_id, version: campaign.updated_at, template_components: (template as { components?: unknown })?.components ?? null, billing, summary };
}

/** Draft only: a campaign starts with POST /campaigns/{id}/start after the client reviews cost and audience. */
export async function createCampaign(context: MetaGuardContext, body: Record<string, unknown>) {
  const sender = await assertMetaNumberGranted(context.auth, body.connection_id);
  const { userId } = await metaApiActor(context.auth);
  const listId = body.list_id;
  if (!listId && body.contacts === undefined) throw new GatewayHttpError(400, "invalid_request", "Informe contacts ou list_id com list_revision.");
  const draft = await panelCall(() => prepareOfficialCampaign(context.auth.client, org(context), userId, {
    action: "campaign_prepare",
    requestKey: context.operationId,
    sender,
    name: body.name,
    templateName: body.template_name,
    language: body.language,
    parameters: body.parameters,
    consent: body.consent === true,
    consentNote: body.consent_note,
    scheduledAt: body.scheduled_at,
    ...(listId ? { listId, listRevision: body.list_revision } : { phones: contactsCsv(body.contacts) }),
  }));
  return { body: { id: draft.id, status: "draft", next: "Revise com GET /campaigns/{id} e inicie com POST /campaigns/{id}/start." }, status: 201 };
}

const actions = ["start", "pause", "cancel"] as const;
export async function changeCampaign(context: MetaGuardContext, id: string, action: string, body: Record<string, unknown>) {
  if (!(actions as readonly string[]).includes(action)) throw new GatewayHttpError(404, "action_not_found", "Use start, pause ou cancel.");
  await metaApiActor(context.auth);
  const campaign = await context.auth.client.from("meta_whatsapp_campaigns").select("phone_number_id").eq("organization_id", org(context)).eq("id", uuid(id, "campaign")).maybeSingle();
  if (campaign.error || !campaign.data) throw new GatewayHttpError(404, "campaign_not_found", "Campanha não encontrada.");
  await assertMetaNumberGranted(context.auth, campaign.data.phone_number_id);
  if (action === "start" && body.cost_accepted !== true) throw new GatewayHttpError(400, "cost_confirmation_required", "Confira o custo em GET /campaigns/{id} e envie cost_accepted: true com a version lida.");
  const result = await panelCall(() => changeOfficialCampaign(context.auth.client, org(context), id, action, body.cost_accepted === true, body.queue_accepted === true, typeof body.version === "string" ? body.version : undefined));
  return { id, action, result };
}

export async function campaignForEdit(context: MetaGuardContext, id: string) {
  return panelCall(() => officialCampaignDraft(context.auth.client, org(context), id));
}

export async function listContactLists(context: MetaGuardContext, offset: number) {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) throw new GatewayHttpError(400, "invalid_request", "offset inválido.");
  const result = await context.auth.client.from("meta_whatsapp_contact_lists").select("id,name,revision,contact_count,created_at,updated_at", { count: "exact" })
    .eq("organization_id", org(context)).is("archived_at", null).order("updated_at", { ascending: false }).order("id").range(offset, offset + 49);
  if (result.error) throw new GatewayHttpError(503, "lists_unavailable", "Não foi possível consultar as listas.");
  return { data: result.data, total: result.count, next_offset: offset + result.data.length < (result.count ?? 0) ? offset + result.data.length : null };
}

export async function getContactList(context: MetaGuardContext, id: string) {
  return { list: await panelCall(() => loadContactList(context.auth.client, org(context), id)) };
}

/** Creates a list, or a new revision of one (id + revision), from JSON contacts. */
export async function saveContactListFromApi(context: MetaGuardContext, body: Record<string, unknown>) {
  const { userId } = await metaApiActor(context.auth);
  const report = parseContactText(contactsCsv(body.contacts));
  if (!report.valid) return { body: { error: { code: "invalid_contacts", message: "Nenhum contato válido." }, report: report.rows.filter((row) => row.status !== "valid").slice(0, 100) }, status: 422 };
  const list = await panelCall(() => saveContactList(context.auth.client, org(context), userId, { id: body.id ?? null, revision: body.revision ?? 0, name: body.name }, report));
  return { body: { list, rejected: report.rows.filter((row) => row.status !== "valid").slice(0, 100) }, status: 201 };
}

export async function archiveContactList(context: MetaGuardContext, id: string) {
  await metaApiActor(context.auth);
  const result = await context.auth.client.from("meta_whatsapp_contact_lists").update({ archived_at: new Date().toISOString() })
    .eq("organization_id", org(context)).eq("id", contactListId(id)).is("archived_at", null).select("id").maybeSingle();
  if (result.error || !result.data) throw new GatewayHttpError(404, "list_not_found", "Lista não encontrada.");
  return { id, archived: true };
}

/** Opt-outs are permanent for campaigns: a contact who left is never messaged by campaigns again. */
export async function listOptOuts(context: MetaGuardContext, offset: number) {
  const result = await context.auth.client.from("meta_whatsapp_contacts").select("phone,consent_note,consent_at,last_inbound_at", { count: "exact" })
    .eq("organization_id", org(context)).eq("opted_out", true).order("phone").range(offset, offset + 199);
  if (result.error) throw new GatewayHttpError(503, "opt_outs_unavailable", "Não foi possível consultar os descadastros.");
  return { data: result.data, total: result.count, next_offset: offset + result.data.length < (result.count ?? 0) ? offset + result.data.length : null };
}

export async function addOptOuts(context: MetaGuardContext, body: Record<string, unknown>) {
  await metaApiActor(context.auth);
  let phones: string[];
  try { phones = parsePhoneList(body.phones).map((phone) => officialPhone(phone)); } catch (error) { throw new GatewayHttpError(400, "invalid_request", (error as Error).message); }
  const note = typeof body.reason === "string" ? body.reason.slice(0, 300) : "Descadastro informado pela API";
  const saved = await context.auth.client.from("meta_whatsapp_contacts").upsert(
    phones.map((phone) => ({ organization_id: org(context), phone, opted_out: true, consent_note: note })),
    { onConflict: "organization_id,phone" },
  );
  if (saved.error) throw new GatewayHttpError(503, "opt_outs_not_saved", "Não foi possível registrar os descadastros.");
  return { opted_out: phones.length };
}

export async function numberHealth(context: MetaGuardContext, connectionId: string, section: string, days: number) {
  await assertMetaNumberGranted(context.auth, connectionId);
  if (!["overview", "profile", "statistics", "links"].includes(section) || ![7, 30].includes(days)) throw new GatewayHttpError(400, "invalid_request", "section: overview, profile, statistics ou links; days: 7 ou 30.");
  const connection = await officialConnection(context.auth.client, org(context), connectionId);
  if (!connection) throw new GatewayHttpError(404, "connection_not_found", "Número não encontrado.");
  const { officialNumberInsights } = await import("@/lib/meta/number-insights");
  const { officialAccountCapacity } = await import("@/lib/meta/account-capacity");
  const [insights, capacity] = await Promise.all([
    panelCall(() => officialNumberInsights(context.auth.client, connection, section as import("@/lib/meta/number-insights-policy").NumberInsightSection, days as 7 | 30)),
    panelCall(() => officialAccountCapacity(context.auth.client, org(context))).catch(() => null),
  ]);
  return { connection_id: connectionId, insights, capacity };
}
