import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, MetaGraphError, requireMetaScopes } from "./ads-leads-context";
import { describeRule, ruleName, ruleSpec, studyCells, type RuleInput, type StudyInput } from "./ads-rules-model";

/**
 * Automatic rules and A/B tests of the connected ad account, kept at Meta (they run even with the panel closed).
 * Rules are switched off, never deleted. Every change is audited.
 */
async function audit(client: SupabaseClient, actorId: string, organizationId: string, event: string, metadata: Record<string, unknown>) {
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: event, target_table: "meta_ad_rules", metadata: { organization_id: organizationId, ...metadata } });
}

export async function listRules(client: SupabaseClient, organizationId: string) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.adAccountId) throw Error("Conecte a conta de anúncios.");
  const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/adrules_library`, { fields: "id,name,status,evaluation_spec,execution_spec,schedule_spec,created_time", limit: "50" }, false);
  const rules = (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(r => r.status !== "DELETED").map(r => ({
    id: String(r.id), name: String(r.name ?? ""), status: String(r.status ?? ""), description: describeRule(r.evaluation_spec, r.execution_spec),
    ours: String(r.name ?? "").startsWith("ConnectyHub ·"), created: typeof r.created_time === "string" ? r.created_time : null,
  }));
  return { rules };
}

export async function createRule(client: SupabaseClient, organizationId: string, actorId: string, input: RuleInput) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  requireMetaScopes(ctx, ["ads_management"]);
  const spec = ruleSpec(input), name = ruleName(input);
  let id = "";
  try {
    const created = await adsLeadsGraph(ctx, `${ctx.adAccountId}/adrules_library`, {
      name, status: "ENABLED", evaluation_spec: JSON.stringify(spec.evaluation_spec), execution_spec: JSON.stringify(spec.execution_spec), schedule_spec: JSON.stringify(spec.schedule_spec),
    }, false, "POST");
    id = String(created.id ?? "");
  } catch (e) {
    if (e instanceof MetaGraphError && e.definitive) throw e;
    throw Object.assign(Error("A Meta não confirmou a regra. Atualize a lista antes de repetir."), { uncertain: true });
  }
  await audit(client, actorId, organizationId, "meta_rule_create", { ad_account_id: ctx.adAccountId, rule_id: id, name, spec });
  return { ok: true, id };
}

export async function setRuleStatus(client: SupabaseClient, organizationId: string, actorId: string, id: string, enabled: boolean) {
  if (!/^\d{5,30}$/.test(id)) throw Error("Regra inválida.");
  const ctx = await loadAdsLeadsContext(client, organizationId);
  requireMetaScopes(ctx, ["ads_management"]);
  // Only rules of the connected account: the list read now must contain it.
  const { rules } = await listRules(client, organizationId);
  if (!rules.some(r => r.id === id)) throw Error("Regra fora da conta de anúncios conectada.");
  await adsLeadsGraph(ctx, id, { status: enabled ? "ENABLED" : "DISABLED" }, false, "POST");
  const after = await adsLeadsGraph(ctx, id, { fields: "status" }, false);
  await audit(client, actorId, organizationId, enabled ? "meta_rule_enable" : "meta_rule_disable", { ad_account_id: ctx.adAccountId, rule_id: id, status: after.status });
  if (after.status !== (enabled ? "ENABLED" : "DISABLED")) throw Object.assign(Error("A mudança ainda não aparece na Meta. Atualize em instantes."), { uncertain: true });
  return { ok: true };
}

/** A/B test: Meta splits the audience between the versions so nobody sees both, and says which wins. */
export async function createStudy(client: SupabaseClient, organizationId: string, actorId: string, input: StudyInput) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  requireMetaScopes(ctx, ["ads_management"]);
  const account = ctx.adAccountId.replace(/^act_/, "");
  for (const id of input.ids) {
    const item = await adsLeadsGraph(ctx, id, { fields: "id,account_id" }, false);
    if (String(item.account_id) !== account) throw Error("Item fora da conta de anúncios conectada.");
  }
  const owner = metaRecord((await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "business{id}" }, false)).business).id;
  if (typeof owner !== "string" || !/^\d{5,30}$/.test(owner)) throw Error("Para fazer teste A/B, a conta de anúncios precisa estar num Portfólio empresarial da Meta.");
  const start = Math.floor(Date.now() / 1000) + 600, end = start + input.days * 86400;
  const cells = studyCells(input);
  let id = "";
  try {
    const created = await adsLeadsGraph(ctx, `${owner}/ad_studies`, { name: input.name, type: "SPLIT_TEST", start_time: String(start), end_time: String(end), cells: JSON.stringify(cells) }, false, "POST");
    id = String(created.id ?? "");
  } catch (e) {
    if (e instanceof MetaGraphError && e.definitive) throw e;
    throw Object.assign(Error("A Meta não confirmou o teste. Confira em Experimentos no Gerenciador da Meta antes de repetir."), { uncertain: true });
  }
  await audit(client, actorId, organizationId, "meta_ab_test_create", { ad_account_id: ctx.adAccountId, study_id: id, name: input.name, level: input.level, ids: input.ids, days: input.days });
  return { ok: true, id, start: new Date(start * 1000).toISOString(), end: new Date(end * 1000).toISOString() };
}
