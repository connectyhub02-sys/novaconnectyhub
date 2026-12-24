import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation } from "./client";
import { cleanLine, LIMITS, micros, textProblem } from "./plan";
import { biddingLabels, emptyMetrics, metricFields, readMetrics, validDates, validId, type Metrics } from "./model";

/** Bidding goals shared by several campaigns ("portfolio strategies"), and callouts that follow every campaign of the account. */
export type StrategyType = "TARGET_CPA" | "TARGET_ROAS";
export type Strategy = { id: string; name: string; type: string; label: string; status: string; campaigns: number; target: number | null; editable: boolean; metrics: Metrics };
const s = (v: unknown) => v === undefined || v === null ? "" : String(v);
const fields = "bidding_strategy.id, bidding_strategy.name, bidding_strategy.status, bidding_strategy.type, bidding_strategy.non_removed_campaign_count, bidding_strategy.target_cpa.target_cpa_micros, bidding_strategy.target_roas.target_roas";
const read = (r: Record<string, unknown>, metrics: Metrics): Strategy => {
  const type = s(r.type), cpa = Number((r.targetCpa as { targetCpaMicros?: string })?.targetCpaMicros) / 1e6, roas = Number((r.targetRoas as { targetRoas?: number })?.targetRoas);
  return { id: s(r.id), name: s(r.name), type, label: type === "TARGET_CPA" ? "Custo por conversão desejado" : type === "TARGET_ROAS" ? "Retorno desejado" : biddingLabels[type] ?? "Outra", status: s(r.status), campaigns: Number(r.nonRemovedCampaignCount) || 0,
    target: (type === "TARGET_CPA" ? cpa : type === "TARGET_ROAS" ? roas : 0) || null, editable: type === "TARGET_CPA" || type === "TARGET_ROAS", metrics };
};
export async function listStrategies(ctx: GoogleAdsContext, since: string, until: string): Promise<Strategy[]> {
  const date = validDates(since, until), items = await ctx.search(`SELECT ${fields} FROM bidding_strategy WHERE bidding_strategy.status != 'REMOVED' ORDER BY bidding_strategy.name LIMIT 500`);
  const numbers = items.length ? await ctx.search(`SELECT bidding_strategy.id, ${metricFields} FROM bidding_strategy WHERE ${date}`) : [], by = new Map(numbers.map(r => [s(r.biddingStrategy?.id), readMetrics(r.metrics)]));
  return items.map(r => read(r.biddingStrategy, by.get(s(r.biddingStrategy.id)) ?? emptyMetrics()));
}
export async function findStrategy(ctx: GoogleAdsContext, id: string): Promise<Strategy> {
  const r = (await ctx.search(`SELECT ${fields} FROM bidding_strategy WHERE bidding_strategy.id = ${validId(id)} AND bidding_strategy.status != 'REMOVED' LIMIT 1`))[0];
  if (!r) throw Error("Estratégia não encontrada nesta conta."); return read(r.biddingStrategy, emptyMetrics());
}
/** The type of a strategy never changes: campaigns that use it keep learning for the same goal. */
export async function saveStrategy(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  const old = raw.id ? await findStrategy(ctx, s(raw.id)) : null, type = old ? old.type : raw.type, name = cleanLine(raw.name, 120), target = Math.round(Number(raw.target) * 100) / 100;
  if (type !== "TARGET_CPA" && type !== "TARGET_ROAS") throw Error("Esta estratégia só pode ser mudada no Google Ads.");
  if (name.length < 3) throw Error("Dê um nome à estratégia.");
  if (type === "TARGET_CPA" ? !(target >= 0.1 && target <= 100000) : !(target >= 0.01 && target <= 1000)) throw Error(type === "TARGET_CPA" ? "Informe quanto pode pagar por conversão." : "Informe o retorno desejado, em vezes o gasto.");
  if (old?.campaigns && raw.agree !== true) throw Error(`Confirme a mudança: ela vale para ${old.campaigns} campanha(s).`);
  const goal = type === "TARGET_CPA" ? { targetCpa: { targetCpaMicros: micros(target) } } : { targetRoas: { targetRoas: target } };
  const [resource] = await ctx.mutate([{ biddingStrategyOperation: old ? { updateMask: `name,${type === "TARGET_CPA" ? "targetCpa.targetCpaMicros" : "targetRoas.targetRoas"}`, update: { resourceName: ctx.path(`biddingStrategies/${old.id}`), name, ...goal } } : { create: { name, ...goal } } }]);
  await auditGoogleAds(ctx, actorId, "strategy_save", { name, target, type, ...(old ? { strategy_id: old.id, before: old.target } : {}) });
  return { ok: true, id: old?.id ?? s(resource).split("/").pop() ?? "" };
}

export type AccountCallout = { id: string; text: string; enabled: boolean; problem: string | null };
export async function listAccountCallouts(ctx: GoogleAdsContext): Promise<AccountCallout[]> {
  const rows = await ctx.search("SELECT customer_asset.resource_name, customer_asset.status, customer_asset.source, customer_asset.primary_status, asset.id, asset.callout_asset.callout_text FROM customer_asset WHERE customer_asset.field_type = 'CALLOUT' AND customer_asset.status != 'REMOVED' LIMIT 100");
  return rows.filter(r => r.customerAsset.source !== "AUTOMATICALLY_CREATED").map(r => ({ id: s(r.asset?.id), text: s((r.asset?.calloutAsset as { calloutText?: string })?.calloutText), enabled: r.customerAsset.status === "ENABLED", problem: r.customerAsset.status !== "ENABLED" ? null : r.customerAsset.primaryStatus === "PENDING" ? "Em análise" : r.customerAsset.primaryStatus === "NOT_ELIGIBLE" ? "Não está aparecendo" : null }));
}
export async function addAccountCallouts(ctx: GoogleAdsContext, actorId: string, raw: string[]) {
  const texts = [...new Set(raw.map(t => cleanLine(t)).filter(Boolean))], problem = texts.map(t => textProblem(t, LIMITS.callout, "Destaque", true)).find(Boolean); if (problem) throw Error(problem);
  const have = await listAccountCallouts(ctx), fresh = texts.filter(t => !have.some(h => h.text.toLowerCase() === t.toLowerCase())); if (!fresh.length) throw Error(texts.length ? "Estes destaques já estão na conta." : "Escreva pelo menos um destaque.");
  if (have.length + fresh.length > 20) throw Error("A conta aceita até 20 destaques.");
  await ctx.mutate(fresh.flatMap((calloutText, i): MutateOperation[] => { const resourceName = ctx.path(`assets/-${i + 1}`); return [{ assetOperation: { create: { resourceName, calloutAsset: { calloutText } } } }, { customerAssetOperation: { create: { asset: resourceName, fieldType: "CALLOUT" } } }]; }));
  await auditGoogleAds(ctx, actorId, "callouts", { words: fresh }); return { ok: true, added: fresh.length };
}
export async function toggleAccountCallout(ctx: GoogleAdsContext, actorId: string, id: string, enabled: boolean) {
  const resourceName = ctx.path(`customerAssets/${validId(id)}~CALLOUT`);
  await ctx.mutate([{ customerAssetOperation: { updateMask: "status", update: { resourceName, status: enabled ? "ENABLED" : "PAUSED" } } }]);
  await auditGoogleAds(ctx, actorId, "callouts", { name: enabled ? "Destaque ligado" : "Destaque desligado", ids: [id] }); return { ok: true };
}
