import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eachGoogleAds } from "./automation";
import { loadGoogleAds, type GoogleAdsContext } from "./client";

const s = (v: unknown) => typeof v === "string" ? v : "";
type Field = { fieldType?: string; fieldValue?: string; questionText?: string };
/** Google's submission → the same shape every form lead has in the CRM. */
export function parseSubmission(row: Record<string, unknown>) {
  const fields: Record<string, string[]> = {};
  for (const f of [...(Array.isArray(row.leadFormSubmissionFields) ? row.leadFormSubmissionFields : []), ...(Array.isArray(row.customLeadFormSubmissionFields) ? row.customLeadFormSubmissionFields : [])] as Field[]) { const key = f.fieldType && f.fieldType !== "UNSPECIFIED" ? f.fieldType.toLowerCase() : s(f.questionText).slice(0, 200); if (key && f.fieldValue) fields[key] = [String(f.fieldValue).slice(0, 4000)]; }
  const one = (k: string) => fields[k]?.[0] ?? null;
  return { display_name: (one("full_name") ?? ([one("first_name"), one("last_name")].filter(Boolean).join(" ") || "Lead Google")).slice(0, 200), email: one("email") ?? one("work_email"), phone: one("phone_number") ?? one("work_phone"), city: one("city"), field_data: fields };
}
export async function importGoogleLeads(ctx: GoogleAdsContext) {
  const last = await ctx.client.from("google_ads_leads").select("submitted_at").eq("organization_id", ctx.organizationId).eq("customer_id", ctx.customerId).order("submitted_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  // Two days of overlap: Google may deliver a lead late, and repeated ones are recognized by their number.
  const from = Math.max(Date.now() - 59 * 86400000, last.data?.submitted_at ? Date.parse(last.data.submitted_at) - 2 * 86400000 : 0), since = new Date(from).toISOString().slice(0, 10);
  const rows = await ctx.search(`SELECT lead_form_submission_data.id, lead_form_submission_data.lead_form_submission_fields, lead_form_submission_data.custom_lead_form_submission_fields, lead_form_submission_data.gclid, lead_form_submission_data.submission_date_time, campaign.id, campaign.name FROM lead_form_submission_data WHERE lead_form_submission_data.submission_date_time >= '${since} 00:00:00' LIMIT 2000`);
  let imported = 0;
  for (const r of rows) {
    const x = r.leadFormSubmissionData ?? {}, at = s(x.submissionDateTime), when = at ? new Date(at.replace(" ", "T") + (/[+-]\d\d:\d\d$/.test(at) ? "" : "-03:00")) : null;
    const saved = await ctx.client.rpc("import_google_ads_lead", { p_organization_id: ctx.organizationId, p_customer_id: ctx.customerId, p_submission_id: s(x.id).slice(0, 300), p_campaign_id: s(r.campaign?.id), p_campaign_name: s(r.campaign?.name).slice(0, 200), p_gclid: s(x.gclid) || null, p_submitted_at: when && !Number.isNaN(when.getTime()) ? when.toISOString() : null, p_data: parseSubmission(x) });
    if (saved.error) throw Error("Não foi possível importar os leads do Google ao CRM."); if (saved.data) imported++;
  }
  return { found: rows.length, imported };
}
export async function importAllGoogleLeads(client: SupabaseClient) {
  const on = await client.from("google_ads_settings").select("organization_id").eq("leads_enabled", true).limit(500); if (on.error) throw Error("Falha ao abrir as configurações.");
  const r = await eachGoogleAds(client, importGoogleLeads, (on.data ?? []).map(x => String(x.organization_id))); return { checked: r.checked, failed: r.failed, imported: r.done.reduce((n, d) => n + d.imported, 0) };
}
export async function listGoogleLeads(client: SupabaseClient, organizationId: string) {
  const r = await client.from("google_ads_leads").select("id,campaign_name,submitted_at,created_at,lead:leads(id,display_name,status,metadata)").eq("organization_id", organizationId).order("submitted_at", { ascending: false, nullsFirst: false }).limit(200);
  if (r.error) throw Error("Não foi possível abrir os leads.");
  return (r.data ?? []).map(x => { const lead = (Array.isArray(x.lead) ? x.lead[0] : x.lead) as { id: string; display_name: string; status: string; metadata: Record<string, unknown> | null } | null; return { id: x.id, campaign: x.campaign_name, at: x.submitted_at ?? x.created_at, leadId: lead?.id ?? null, name: lead?.display_name ?? "Lead", phone: s(lead?.metadata?.phone) || null, email: s(lead?.metadata?.email) || null, status: lead?.status ?? null }; });
}
export { loadGoogleAds };
