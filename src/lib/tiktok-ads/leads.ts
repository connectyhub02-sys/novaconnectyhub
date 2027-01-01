import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TikTokAdsError, type TikTokAdsContext } from "./client";
import { parseLeads } from "./lead-file";

export type LeadForm = { id: string; name: string; published: boolean };
export async function listForms(ctx: TikTokAdsContext): Promise<LeadForm[]> {
  return (await ctx.list("page/get", { business_type: "LEAD_GEN", page_size: 100 })).map(p => ({ id: String(p.page_id ?? ""), name: String(p.title ?? p.page_name ?? "Formulário").slice(0, 160), published: String(p.status ?? "").toUpperCase() === "PUBLISHED" })).filter(f => /^\d{1,25}$/.test(f.id));
}
async function download(ctx: TikTokAdsContext, pageId: string, wait: (ms: number) => Promise<void>) {
  let d = await ctx.post("page/lead/task", { page_id: pageId }); const task = String(d.task_id ?? ""); if (!task) throw Error("O TikTok não preparou a lista de leads.");
  for (let turn = 0; d.status !== "SUCCEED"; turn++) { if (d.status === "FAILED") throw Error("O TikTok não conseguiu preparar os leads deste formulário."); if (turn >= 12) throw Error("O TikTok ainda está preparando os leads. Tentaremos de novo na próxima hora."); await wait(2500); d = await ctx.post("page/lead/task", { page_id: pageId, task_id: task }); }
  if (d.file_type === "zip") throw Error("São muitos leads de uma vez: baixe o arquivo no TikTok Ads.");
  const url = new URL("https://business-api.tiktok.com/open_api/v1.3/page/lead/task/download/"); url.searchParams.set("advertiser_id", ctx.advertiserId); url.searchParams.set("task_id", task);
  const r = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60000), headers: { "Access-Token": ctx.token } }).catch(() => null);
  if (!r?.ok) throw new TikTokAdsError("O TikTok não entregou o arquivo de leads.", 0, true); const text = await r.text();
  if (/^\s*\{/.test(text)) throw new TikTokAdsError("O TikTok não liberou os leads. Só administradores da conta de anúncios podem baixar.", 0, true); return text;
}
/** Every form of the account. One that fails does not stop the others, and repeated leads are recognized by their number. */
export async function importTikTokLeads(ctx: TikTokAdsContext, wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms))) {
  const forms = (await listForms(ctx)).filter(f => f.published).slice(0, 20), errors: string[] = []; let found = 0, imported = 0;
  for (const form of forms) try {
    for (const lead of parseLeads(await download(ctx, form.id, wait))) {
      found++; const saved = await ctx.client.rpc("import_tiktok_ads_lead", { p_organization_id: ctx.organizationId, p_advertiser_id: ctx.advertiserId, p_submission_id: lead.id, p_campaign_id: lead.campaignId, p_campaign_name: lead.campaignName, p_form_name: lead.formName ?? form.name, p_submitted_at: lead.at, p_data: lead.data });
      if (saved.error) throw Error("Não foi possível guardar os leads no CRM."); if (saved.data) imported++;
    }
  } catch (e) { errors.push(`${form.name}: ${e instanceof Error ? e.message : "falhou"}`); }
  if (forms.length && errors.length === forms.length) throw Error(errors[0]);
  return { forms: forms.length, found, imported, errors };
}
export async function listTikTokLeads(client: SupabaseClient, organizationId: string) {
  const r = await client.from("tiktok_ads_leads").select("id,campaign_name,form_name,submitted_at,created_at,lead:leads(id,display_name,metadata)").eq("organization_id", organizationId).order("submitted_at", { ascending: false, nullsFirst: false }).limit(200);
  if (r.error) throw Error("Não foi possível abrir os leads.");
  return (r.data ?? []).map(x => { const lead = (Array.isArray(x.lead) ? x.lead[0] : x.lead) as { id: string; display_name: string; metadata: Record<string, unknown> | null } | null, text = (v: unknown) => typeof v === "string" && v ? v : null; return { id: x.id, campaign: [x.campaign_name, x.form_name].filter(Boolean).join(" · "), at: x.submitted_at ?? x.created_at, name: lead?.display_name ?? "Lead", phone: text(lead?.metadata?.phone), email: text(lead?.metadata?.email) }; });
}
