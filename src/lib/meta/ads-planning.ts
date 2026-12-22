import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, MetaGraphError, requireMetaScopes, type AdsLeadsContext } from "./ads-leads-context";
import { activityEntry, audienceSize, boostPlan, forecastHistory, parsePreset, type ActivityEntry, type AudiencePreset } from "./ads-planning-model";
import { insightFields, managerMetrics } from "./ads-manager-model";
import { readInsights } from "./ads-analytics";
import { buildTargeting } from "./ad-structure";
import { loadInboxContext } from "./inbox-content";
import { listLeadForms } from "./lead-ads";
import { panelDailyBudgetCap } from "./campaign-control";

const minor = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
async function readable(client: SupabaseClient, organizationId: string) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.adAccountId || !ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) throw Error("Reconecte a Meta com acesso aos anúncios.");
  return ctx;
}

/** People Meta can reach with this audience (its public range), before anything is created. Reads only. */
export async function estimateAudience(client: SupabaseClient, organizationId: string, raw: Record<string, unknown>) {
  const ctx = await readable(client, organizationId);
  const keys = (Array.isArray(raw.city_keys) ? raw.city_keys : []).map(String);
  if (keys.length > 25 || keys.some(k => !/^\d{1,30}$/.test(k))) throw Error("Cidades inválidas.");
  const geo = keys.length ? { cities: keys.map(key => ({ key, radius: 25, distance_unit: "kilometer" })) } : { countries: ["BR"] };
  const targeting = buildTargeting(geo, raw.audience, raw.special === true);
  const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/reachestimate`, { targeting_spec: JSON.stringify(targeting) }, false);
  return { size: audienceSize(body) };
}

/** Real cost of the account in the last 30 days, to project results of a new ad set. Reads only. */
export async function readForecast(client: SupabaseClient, organizationId: string, objective: string, goal: string, pixelEvent: string | null) {
  if (!/^[A-Z_]{3,40}$/.test(objective) || !/^[A-Z_]{3,40}$/.test(goal)) throw Error("Objetivo inválido.");
  const ctx = await readable(client, organizationId);
  const rows = await readInsights(ctx, { date_preset: "last_30d", level: "adset", use_unified_attribution_setting: "true", action_report_time: "conversion", fields: `adset_id,objective,optimization_goal,${insightFields}` });
  return forecastHistory(rows.map(r => ({ objective: String(r.objective ?? ""), goal: String(r.optimization_goal ?? ""), metrics: managerMetrics(r) })), objective, goal, pixelEvent);
}

export async function listPresets(client: SupabaseClient, organizationId: string) {
  const rows = await client.from("meta_audience_presets").select("id,name,config,created_at").eq("organization_id", organizationId).is("archived_at", null).order("created_at", { ascending: false }).limit(100);
  if (rows.error) throw Error("Não foi possível abrir os públicos salvos.");
  return { presets: (rows.data ?? []).flatMap(r => { try { return [{ id: String(r.id), name: String(r.name), config: parsePreset(r.config) as AudiencePreset }]; } catch { return []; } }) };
}
export async function savePreset(client: SupabaseClient, organizationId: string, actorId: string, raw: Record<string, unknown>) {
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 2 || name.length > 80) throw Error("Use um nome de 2 a 80 letras.");
  const config = parsePreset(raw.config);
  const count = await client.from("meta_audience_presets").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).is("archived_at", null);
  if ((count.count ?? 0) >= 100) throw Error("Há 100 públicos salvos. Arquive algum antes de salvar outro.");
  const saved = await client.from("meta_audience_presets").insert({ organization_id: organizationId, name, config, created_by: actorId }).select("id").single();
  if (saved.error || !saved.data) throw Error("Não foi possível salvar o público.");
  return { id: String(saved.data.id), name, config };
}
export async function archivePreset(client: SupabaseClient, organizationId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw Error("Público inválido.");
  const now = new Date().toISOString();
  const done = await client.from("meta_audience_presets").update({ archived_at: now, updated_at: now }).eq("organization_id", organizationId).eq("id", id).is("archived_at", null).select("id");
  if (done.error || !done.data?.length) throw Error("Não foi possível arquivar o público.");
  return { ok: true };
}

/** Videos of the Page and of the ad account that can form an audience. A list Meta refuses is left out with a notice. */
export async function listAudienceVideos(client: SupabaseClient, organizationId: string) {
  const ctx = await loadInboxContext(client, organizationId);
  if (!ctx.adAccountId) throw Error("Escolha a conta de anúncios em Contas conectadas.");
  const read = async (path: string, page: boolean, origin: string) => {
    const body = await adsLeadsGraph({ ...ctx, pageToken: ctx.pageToken ?? "" }, path, { fields: "id,title,description,picture,created_time,length", limit: "50" }, page);
    return (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(v => /^\d{5,30}$/.test(String(v.id))).map(v => ({ id: String(v.id), origin,
      name: String(v.title || v.description || "Vídeo sem título").slice(0, 100), picture: typeof v.picture === "string" && v.picture.startsWith("https://") ? v.picture : null, created: typeof v.created_time === "string" ? v.created_time : null }));
  };
  const [page, ads] = await Promise.allSettled([ctx.pageId && ctx.pageToken ? read(`${ctx.pageId}/videos`, true, "Página") : Promise.resolve([]), read(`${ctx.adAccountId}/advideos`, false, "Anúncios")]);
  if (page.status === "rejected" && ads.status === "rejected") throw Error("A Meta não liberou a lista de vídeos agora. Tente de novo em instantes.");
  const all = [...(page.status === "fulfilled" ? page.value : []), ...(ads.status === "fulfilled" ? ads.value : [])];
  return { videos: [...new Map(all.map(v => [v.id, v])).values()], partial: page.status === "rejected" || ads.status === "rejected" };
}

/** Lead forms of the Page, for an audience of who opened or sent them. */
export async function listAudienceForms(client: SupabaseClient, organizationId: string) {
  const ctx = await loadInboxContext(client, organizationId);
  return { forms: await listLeadForms({ ...ctx, pageToken: ctx.pageToken ?? "" }) };
}

/* ---------- Budget increase on strong dates ---------- */
async function boostTarget(ctx: AdsLeadsContext, level: unknown, id: unknown) {
  if (level !== "campaign" && level !== "adset") throw Error("O aumento fica na campanha ou no conjunto.");
  if (typeof id !== "string" || !/^\d{5,30}$/.test(id)) throw Error("Item inválido.");
  const o = await adsLeadsGraph(ctx, id, { fields: "id,account_id,name,daily_budget" }, false);
  if (o.id !== id || String(o.account_id) !== ctx.adAccountId.replace(/^act_/, "")) throw Error("Item fora da conta de anúncios conectada.");
  return { level, id, name: String(o.name ?? id), dailyMinor: minor(o.daily_budget) } as { level: "campaign" | "adset"; id: string; name: string; dailyMinor: number };
}
const toIso = (v: unknown) => { const n = Number(v), t = Number.isFinite(n) && n > 1e9 ? n * 1000 : Date.parse(String(v)); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
async function readPeriods(ctx: AdsLeadsContext, id: string) {
  const body = await adsLeadsGraph(ctx, `${id}/budget_schedules`, { fields: "id,budget_value,budget_value_type,time_start,time_end", limit: "50" }, false);
  return (Array.isArray(body.data) ? body.data : []).map(metaRecord).map(p => ({ id: String(p.id ?? ""), value: Number(p.budget_value) || 0, type: String(p.budget_value_type ?? ""), start: toIso(p.time_start), end: toIso(p.time_end) }));
}
export async function listBoosts(client: SupabaseClient, organizationId: string, level: unknown, id: unknown) {
  const ctx = await readable(client, organizationId), target = await boostTarget(ctx, level, id);
  return { dailyMinor: target.dailyMinor, periods: target.dailyMinor ? await readPeriods(ctx, target.id) : [] };
}
/** Spends more on the chosen dates: needs the exact total per day the owner confirmed. Meta has no API to undo it. */
export async function createBoost(client: SupabaseClient, organizationId: string, actorId: string, raw: Record<string, unknown>) {
  if (raw.confirm !== true) throw Error("Confirme o aumento antes de continuar.");
  const ctx = await readable(client, organizationId);
  requireMetaScopes(ctx, ["ads_management"]);
  const target = await boostTarget(ctx, raw.level, raw.id);
  const plan = boostPlan({ dailyMinor: target.dailyMinor, percent: raw.percent, start: raw.start, end: raw.end, capMinor: panelDailyBudgetCap * 100 });
  if (Number(raw.approvedTotalMinor) !== plan.totalMinor) throw Error("O orçamento mudou desde a sua confirmação. Confira o novo total e confirme de novo.");
  const existing = await readPeriods(ctx, target.id);
  if (existing.some(p => p.start && p.end && Date.parse(p.start) < plan.end * 1000 && Date.parse(p.end) > plan.start * 1000)) throw Error("Já existe um aumento programado nesse período.");
  let uncertain = false, created = "";
  try {
    const r = await adsLeadsGraph(ctx, `${target.id}/budget_schedules`, { budget_value: String(plan.addMinor), budget_value_type: "ABSOLUTE", time_start: String(plan.start), time_end: String(plan.end) }, false, "POST");
    created = String(r.id ?? "");
  } catch (e) { if (e instanceof MetaGraphError && e.definitive) throw e; uncertain = true; }
  const periods = await readPeriods(ctx, target.id).catch(() => null);
  const confirmed = Boolean(periods?.some(p => p.start && Math.abs(Date.parse(p.start) - plan.start * 1000) < 60000 && p.value === plan.addMinor));
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: `meta_${target.level}_boost`, target_table: `meta_${target.level}`,
    metadata: { organization_id: organizationId, ad_account_id: ctx.adAccountId, id: target.id, name: target.name, daily_minor: plan.totalMinor, period_id: created || null, add_minor: plan.addMinor,
      description: `de ${new Date(plan.start * 1000).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} a ${new Date(plan.end * 1000).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`, confirmed } });
  if (!confirmed) throw Object.assign(Error(uncertain ? "A Meta não confirmou o aumento. Confira no Gerenciador da Meta antes de repetir." : "O aumento foi enviado, mas ainda não aparece na Meta. Confira antes de repetir."), { uncertain: true });
  return { periods, dailyMinor: target.dailyMinor };
}

/** What was changed directly at Meta (or by other tools) in the last 30 days; our own app's changes stay in the panel's list. */
export async function listMetaActivity(client: SupabaseClient, organizationId: string, after = "") {
  const ctx = await readable(client, organizationId);
  if (after && !/^[\w=+/.-]{1,600}$/.test(after)) throw Error("Página inválida.");
  const base = { fields: "actor_name,application_id,event_time,event_type,extra_data,object_id,object_name,object_type,translated_event_type", limit: "100", ...(after ? { after } : {}) };
  // Meta answers one week by default; the longer window is optional and falls back to it.
  const since = String(Math.floor(Date.now() / 1000) - 30 * 86400);
  let days = 30, body: Record<string, unknown>;
  try { body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/activities`, { ...base, since }, false); }
  catch (e) { if (!(e instanceof MetaGraphError && e.definitive)) throw e; days = 7; body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/activities`, base, false); }
  const paging = metaRecord(body.paging);
  return { days, entries: (Array.isArray(body.data) ? body.data : []).map((r, i) => activityEntry(r, ctx.config.appId, i)).filter((e): e is ActivityEntry => Boolean(e)), more: paging.next ? String(metaRecord(paging.cursors).after ?? "") || null : null };
}
