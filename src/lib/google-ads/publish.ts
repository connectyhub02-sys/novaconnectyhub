import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayIn } from "@/lib/meta/date-presets";
import { auditGoogleAds, GoogleAdsError, type GoogleAdsContext } from "./client";
import { preparePlanMedia } from "./media";
import { resolvePlaces } from "./places";
import { buildOperations, normalizePlan, planProblems, planTotal, type CampaignPlan } from "./plan";

const table = "google_ads_campaigns", uuid = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
export type StoredCampaign = { id: string; name: string; kind: string; plan: CampaignPlan; status: string; google_campaign_id: string | null; error_message: string | null; updated_at: string };

export async function listDrafts(client: SupabaseClient, organizationId: string): Promise<StoredCampaign[]> {
  const r = await client.from(table).select("id,name,kind,plan,status,google_campaign_id,error_message,updated_at").eq("organization_id", organizationId).is("archived_at", null).neq("status", "published").order("updated_at", { ascending: false }).limit(100);
  if (r.error) throw Error("Não foi possível abrir os rascunhos.");
  return (r.data ?? []) as StoredCampaign[];
}
/** Keeps what was written so far. Nothing goes to Google. */
export async function saveDraft(ctx: Pick<GoogleAdsContext, "client" | "organizationId" | "customerId">, actorId: string, id: string, raw: unknown) {
  if (!uuid.test(id)) throw Error("Rascunho inválido.");
  const plan = normalizePlan(raw), old = await ctx.client.from(table).select("id,status").eq("id", id).eq("organization_id", ctx.organizationId).maybeSingle();
  if (old.data && !["draft", "failed"].includes(old.data.status)) throw Error("Esta campanha já foi enviada ao Google.");
  const values = { name: plan.name || "Campanha sem nome", kind: plan.kind, plan, status: "draft", error_message: null, customer_id: ctx.customerId, updated_at: new Date().toISOString() };
  const r = old.data ? await ctx.client.from(table).update(values).eq("id", id).eq("organization_id", ctx.organizationId).in("status", ["draft", "failed"]).select("id").maybeSingle()
    : await ctx.client.from(table).insert({ id, organization_id: ctx.organizationId, created_by: actorId, ...values }).select("id").maybeSingle();
  if (r.error || !r.data) throw Error("Não foi possível salvar o rascunho.");
  return { id, problems: planProblems(plan) };
}
export async function archiveDraft(client: SupabaseClient, organizationId: string, id: string) {
  const r = uuid.test(id) ? await client.from(table).update({ archived_at: new Date().toISOString() }).eq("id", id).eq("organization_id", organizationId).in("status", ["draft", "failed"]).select("id").maybeSingle() : null;
  if (!r?.data) throw Error("Rascunho não encontrado.");
  return { ok: true };
}
const stampOf = (id: string) => id.slice(0, 8);
async function findPublished(ctx: GoogleAdsContext, name: string) {
  const rows = await ctx.search(`SELECT campaign.id, campaign.name FROM campaign WHERE campaign.name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' AND campaign.status != 'REMOVED' LIMIT 1`);
  return rows[0]?.campaign?.id ? String(rows[0].campaign.id) : null;
}
async function operations(ctx: GoogleAdsContext, plan: CampaignPlan, id: string, status: "ENABLED" | "PAUSED") {
  const resolved = await resolvePlaces(ctx, plan), media = await preparePlanMedia(ctx.client, ctx.organizationId, plan);
  return buildOperations({ customerId: ctx.customerId, plan: resolved.plan, status, stamp: stampOf(id), media, today: todayIn(), geoTargets: resolved.geoTargets });
}
/** Google checks everything (texts, policies, budget, media) and creates nothing. */
export async function checkCampaign(ctx: GoogleAdsContext, id: string, raw: unknown) {
  const plan = normalizePlan(raw), problems = planProblems(plan);
  if (problems.length) return { ok: false, problems };
  try { await ctx.mutate(await operations(ctx, plan, uuid.test(id) ? id : "conferir0", "PAUSED"), true); return { ok: true, problems: [] as string[] }; }
  catch (e) { if (e instanceof GoogleAdsError && !e.definitive) throw e; return { ok: false, problems: e instanceof GoogleAdsError && e.issues.length ? [...new Set(e.issues.map(i => i.message))].slice(0, 8) : [e instanceof Error ? e.message : "O Google recusou."] }; }
}
/**
 * Creates the campaign at Google, already running. The owner confirms the exact budget. The same id never creates two
 * campaigns: an answer that did not arrive is looked up by its unique name before anything else.
 */
export async function publishCampaign(ctx: GoogleAdsContext, actorId: string, id: string, raw: unknown, confirmedDaily: number) {
  if (!uuid.test(id)) throw Error("Campanha inválida.");
  const plan = normalizePlan(raw), problems = planProblems(plan);
  if (problems.length) throw Error(problems[0]);
  if (Math.abs(confirmedDaily - plan.daily) > 0.001) throw Error("Confirme a verba por dia antes de publicar.");
  const row = await ctx.client.from(table).select("status,google_campaign_id,plan,customer_id").eq("id", id).eq("organization_id", ctx.organizationId).maybeSingle();
  if (row.data?.status === "published") return { id, campaignId: row.data.google_campaign_id as string, already: true };
  const done = async (campaignId: string) => {
    await ctx.client.from(table).update({ status: "published", google_campaign_id: campaignId, error_message: null, published_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", ctx.organizationId);
    // The form was offered as "the lead goes to the CRM", so the import is on from the first lead.
    if (plan.leadForm) await ctx.client.from("google_ads_settings").upsert({ organization_id: ctx.organizationId, leads_enabled: true, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "organization_id" });
    await auditGoogleAds(ctx, actorId, "campaign_publish", { campaign_id: campaignId, name: plan.name, kind: plan.kind, daily: plan.daily, days: plan.days, total: planTotal(plan) });
    return { id, campaignId, already: false };
  };
  if (row.data && ["publishing", "uncertain"].includes(row.data.status)) {
    if (row.data.customer_id !== ctx.customerId) throw Error("Esta campanha estava sendo enviada para outra conta do Google. Volte para aquela conta para conferir.");
    const found = await findPublished(ctx, `${(row.data.plan as CampaignPlan).name} · ${stampOf(id)}`);
    if (found) return done(found);
  }
  await saveDraft(ctx, actorId, id, plan).catch(e => { if (!row.data || !["publishing", "uncertain"].includes(row.data.status)) throw e; });
  const claim = await ctx.client.from(table).update({ status: "publishing", plan, updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", ctx.organizationId)
    .or(`status.in.(draft,failed,uncertain),and(status.eq.publishing,updated_at.lt.${new Date(Date.now() - 180000).toISOString()})`).select("id").maybeSingle();
  if (!claim.data) throw Object.assign(Error("Esta campanha está sendo enviada agora. Aguarde um instante."), { uncertain: true });
  try {
    const ops = await operations(ctx, plan, id, "ENABLED"), names = await ctx.mutate(ops);
    const campaignId = names.map(n => /\/campaigns\/(\d+)$/.exec(n)?.[1]).find(Boolean) ?? await findPublished(ctx, `${plan.name} · ${stampOf(id)}`);
    if (!campaignId) throw new GoogleAdsError("O Google respondeu sem o número da campanha. Confira a lista antes de repetir.", 502, false);
    return await done(campaignId);
  } catch (e) {
    const definitive = !(e instanceof GoogleAdsError) || e.definitive;
    if (!definitive) { const found = await findPublished(ctx, `${plan.name} · ${stampOf(id)}`).catch(() => null); if (found) return done(found); }
    await ctx.client.from(table).update({ status: definitive ? "failed" : "uncertain", error_message: (e instanceof Error ? e.message : "Falha ao publicar.").slice(0, 500), updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", ctx.organizationId);
    throw e;
  }
}
