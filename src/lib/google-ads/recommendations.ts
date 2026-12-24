import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type Row } from "./client";
import { cleanLine, LIMITS, textProblem } from "./plan";

type Impact = { impressions?: number; clicks?: number; costMicros?: string; conversions?: number };
export type Recommendation = { resource: string; title: string; text: string; campaign: string | null; extraClicks: number | null; extraConversions: number | null; extraCost: number | null; newDaily: number | null; currentDaily: number | null;
  /** What changes besides the budget, in words, shown before applying. */ change: string | null; ad: { headlines: string[]; descriptions: string[] } | null; /** Short texts the owner reviews before applying. */ callouts: string[] | null };
type Data = Record<string, unknown>;
type Known = { title: string; text: string; field?: string; /** What Google needs to apply it. `null`: the suggestion came incomplete and is not shown. */ apply?: (d: Data, callouts: string[]) => Data | null; change?: (d: Data) => string | null };
const s = (v: unknown) => v === undefined || v === null ? "" : String(v), n = (v: unknown) => Number(v) > 0 ? Number(v) : null, reais = (v: unknown) => (Number(v) / 1e6).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), times = (v: unknown) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const texts = (v: unknown) => (Array.isArray(v) ? v : []).map(x => s((x as { text?: string })?.text)).filter(Boolean);
const budget = { apply: (d: Data) => n(d.recommendedBudgetAmountMicros) ? {} : null };
const cpa = (field: string, parameter: string) => ({ field, apply: (d: Data) => n(d.recommendedTargetCpaMicros) ? { [parameter]: { targetCpaMicros: s(d.recommendedTargetCpaMicros) } } : null, change: (d: Data) => `Custo por conversão desejado: ${reais(d.recommendedTargetCpaMicros)}` });
const roas = (field: string, parameter: string) => ({ field, apply: (d: Data) => n(d.recommendedTargetRoas) ? { [parameter]: { targetRoas: Number(d.recommendedTargetRoas) } } : null, change: (d: Data) => `Retorno desejado: ${times(d.recommendedTargetRoas)} vezes o gasto` });
const factor = (d: Data) => n((d.targetAdjustment as Data | undefined)?.recommendedTargetMultiplier ?? d.recommendedTargetMultiplier);
const multiply = (field: string, parameter: string, key: string, what: string) => ({ field, apply: (d: Data) => factor(d) ? { [parameter]: { [key]: factor(d) } } : null, change: (d: Data) => { const f = factor(d) ?? 1; return `${what}: ${f > 1 ? "sobe" : "desce"} ${times(Math.abs(f - 1) * 100)}%`; } });
/** Only what can be read and applied here is listed: Google asks that nothing is shown without the button to apply it. */
const known: Record<string, Known> = {
  CAMPAIGN_BUDGET: { title: "Aumentar a verba", text: "A campanha está parando antes do fim do dia por falta de verba.", field: "campaign_budget_recommendation", ...budget }, FORECASTING_CAMPAIGN_BUDGET: { title: "Aumentar a verba nos próximos dias", text: "O Google espera mais buscas e a verba atual não vai cobrir.", field: "forecasting_campaign_budget_recommendation", ...budget },
  MARGINAL_ROI_CAMPAIGN_BUDGET: { title: "Aumentar a verba", text: "Mais verba deve trazer resultado parecido com o de hoje.", field: "marginal_roi_campaign_budget_recommendation", ...budget },
  RAISE_BUDGET_PERFORMANCE_TOO_LOW: { title: "Aumentar a verba", text: "A verba de hoje é baixa para a campanha dar resultado.", field: "raise_budget_performance_too_low_recommendation", apply: d => n(d.recommendedBudgetAmountMicros) ? { raiseBudgetPerformanceTooLow: { newBudgetAmountMicros: s(d.recommendedBudgetAmountMicros) } } : null },
  KEYWORD: { title: "Adicionar uma palavra-chave", text: "Uma busca ligada ao seu anúncio ainda não está na campanha.", field: "keyword_recommendation", apply: d => (d.keyword as Data)?.text ? {} : null },
  MAXIMIZE_CONVERSIONS_OPT_IN: { title: "Mirar em conversões", text: "O Google passa a buscar quem tem mais chance de virar cliente. Só vale a pena com conversões medidas.", field: "maximize_conversions_opt_in_recommendation" }, MAXIMIZE_CLICKS_OPT_IN: { title: "Mirar em cliques", text: "O Google passa a buscar mais visitas com a mesma verba.", field: "maximize_clicks_opt_in_recommendation" },
  SEARCH_PARTNERS_OPT_IN: { title: "Aparecer em sites parceiros de busca", text: "Amplia o alcance para fora do Google." }, OPTIMIZE_AD_ROTATION: { title: "Mostrar mais o melhor anúncio", text: "O Google passa a preferir o anúncio com melhor resultado." },
  TARGET_CPA_OPT_IN: { title: "Definir custo por conversão", text: "O Google ajusta os lances para chegar perto deste custo por cliente.", ...cpa("target_cpa_opt_in_recommendation", "targetCpaOptIn") }, SET_TARGET_CPA: { title: "Definir custo por conversão", text: "Um custo desejado ajuda a controlar o gasto.", ...cpa("set_target_cpa_recommendation", "setTargetCpa") },
  FORECASTING_SET_TARGET_CPA: { title: "Definir custo por conversão", text: "O Google espera mais procura e sugere um custo desejado para esse período.", ...cpa("forecasting_set_target_cpa_recommendation", "forecastingSetTargetCpa") },
  TARGET_ROAS_OPT_IN: { title: "Definir o retorno desejado", text: "O Google ajusta os lances para chegar perto deste retorno.", ...roas("target_roas_opt_in_recommendation", "targetRoasOptIn") }, SET_TARGET_ROAS: { title: "Definir o retorno desejado", text: "Um retorno desejado ajuda a controlar o gasto.", ...roas("set_target_roas_recommendation", "setTargetRoas") },
  FORECASTING_SET_TARGET_ROAS: { title: "Definir o retorno desejado", text: "O Google espera mais procura e sugere um retorno para esse período.", ...roas("forecasting_set_target_roas_recommendation", "forecastingSetTargetRoas") },
  RAISE_TARGET_CPA: { title: "Subir o custo por conversão desejado", text: "O valor de hoje limita quantas pessoas veem o anúncio.", ...multiply("raise_target_cpa_recommendation", "raiseTargetCpa", "targetCpaMultiplier", "Custo por conversão desejado") }, RAISE_TARGET_CPA_BID_TOO_LOW: { title: "Subir o custo por conversão desejado", text: "O valor está baixo demais e a campanha quase não aparece.", ...multiply("raise_target_cpa_bid_too_low_recommendation", "raiseTargetCpaBidTooLow", "targetMultiplier", "Custo por conversão desejado") },
  RAISE_TARGET_CPA_PERFORMANCE_BID_TOO_LOW: { title: "Subir o custo por conversão desejado", text: "O valor está baixo demais para a campanha dar resultado.", ...multiply("raise_target_cpa_performance_bid_too_low_recommendation", "raiseTargetCpaPerformanceBidTooLow", "targetCpaMultiplier", "Custo por conversão desejado") },
  LOWER_TARGET_ROAS: { title: "Baixar o retorno desejado", text: "O retorno pedido hoje limita quantas pessoas veem o anúncio.", ...multiply("lower_target_roas_recommendation", "lowerTargetRoas", "targetRoasMultiplier", "Retorno desejado") }, LOWER_TARGET_ROAS_PERFORMANCE_BID_TOO_LOW: { title: "Baixar o retorno desejado", text: "O retorno pedido está alto demais para a campanha dar resultado.", ...multiply("lower_target_roas_performance_bid_too_low_recommendation", "lowerTargetRoasPerformanceBidTooLow", "targetRoasMultiplier", "Retorno desejado") },
  RESPONSIVE_SEARCH_AD: { title: "Adicionar um anúncio de pesquisa", text: "Um grupo está sem anúncio suficiente. O Google sugere este.", field: "responsive_search_ad_recommendation", apply: d => { const ad = (d.ad ?? {}) as Data, x = (ad.responsiveSearchAd ?? {}) as Data, headlines = texts(x.headlines), descriptions = texts(x.descriptions), url = Array.isArray(ad.finalUrls) ? s(ad.finalUrls[0]) : "";
    return headlines.length >= 3 && descriptions.length >= 2 && url ? { responsiveSearchAd: { ad: { finalUrls: [url], responsiveSearchAd: { headlines: headlines.map(text => ({ text })), descriptions: descriptions.map(text => ({ text })), ...(x.path1 ? { path1: x.path1 } : {}), ...(x.path1 && x.path2 ? { path2: x.path2 } : {}) } } } } : null; } },
  CALLOUT_ASSET: { title: "Adicionar destaques", text: "Frases curtas sobre o que diferencia a sua empresa.", field: "callout_asset_recommendation", apply: (_, callouts) => ({ calloutAsset: { adAssetApplyParameters: { newAssets: callouts.map(calloutText => ({ calloutAsset: { calloutText } })), scope: "CAMPAIGN" } } }) },
};
export const recommendationQuery = `SELECT recommendation.resource_name, recommendation.type, recommendation.impact, recommendation.campaign, recommendation.dismissed, ${[...new Set(Object.values(known).map(k => k.field).filter(Boolean))].map(f => `recommendation.${f}`).join(", ")}, campaign.name FROM recommendation LIMIT 200`;
const metric = (i: { baseMetrics?: Impact; potentialMetrics?: Impact } | undefined, k: keyof Impact) => i?.potentialMetrics?.[k] === undefined ? null : Math.max(0, Math.round((Number(i.potentialMetrics[k]) - Number(i.baseMetrics?.[k] ?? 0)) * 10) / 10) || null;
const camel = (f: string) => f.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
type Item = Recommendation & { parameters: (callouts: string[]) => Data };
export function readRecommendation(r: Row): Item | null {
  const x = r.recommendation, type = s(x.type), k = Object.hasOwn(known, type) ? known[type] : null; if (!k || x.dismissed === true) return null;
  const d = (k.field ? x[camel(k.field)] ?? {} : {}) as Data, first = k.apply ? k.apply(d, []) : {}; if (!first) return null;
  const impact = x.impact as { baseMetrics?: Impact; potentialMetrics?: Impact } | undefined, cost = metric(impact, "costMicros"), word = s((d.keyword as Data | undefined)?.text), daily = n(d.recommendedBudgetAmountMicros), ad = ((d.ad as Data | undefined)?.responsiveSearchAd ?? null) as Data | null;
  const suggested = [d.recommendedCampaignCalloutAssets, d.recommendedCustomerCalloutAssets].flatMap(v => Array.isArray(v) ? v : []).map(a => s(((a as Data).calloutAsset as Data | undefined)?.calloutText)).filter(Boolean);
  return { resource: s(x.resourceName), title: word ? `${k.title}: ${word}` : k.title, text: k.text, campaign: s(r.campaign?.name) || null, extraClicks: metric(impact, "clicks"), extraConversions: metric(impact, "conversions"), extraCost: cost ? Math.round(cost / 1e4) / 100 : null,
    newDaily: daily ? daily / 1e6 : null, currentDaily: n(d.currentBudgetAmountMicros) ? Number(d.currentBudgetAmountMicros) / 1e6 : null, change: k.change?.(d) ?? null, ad: ad ? { headlines: texts(ad.headlines), descriptions: texts(ad.descriptions) } : null, callouts: type === "CALLOUT_ASSET" ? [...new Set(suggested)].slice(0, 10) : null, parameters: c => k.apply?.(d, c) ?? {} };
}
const items = async (ctx: GoogleAdsContext) => (await ctx.search(recommendationQuery)).map(readRecommendation).filter((r): r is Item => r !== null);
export async function listRecommendations(ctx: GoogleAdsContext): Promise<Recommendation[]> {
  return (await items(ctx)).map(r => { const { parameters, ...view } = r; void parameters; return view; });
}
export async function applyRecommendation(ctx: GoogleAdsContext, actorId: string, resource: string, action: "apply" | "dismiss", confirmedDaily: number | null, rawCallouts: string[] = [], seen: string | null = null) {
  const item = (await items(ctx)).find(r => r.resource === resource); if (!item) throw Error("Esta recomendação não está mais disponível.");
  const callouts = [...new Set(rawCallouts.map(t => cleanLine(t)).filter(Boolean))].slice(0, 10);
  if (action === "apply") {
    if (item.newDaily && Math.abs((confirmedDaily ?? 0) - item.newDaily) > 0.001) throw Error("Confirme a nova verba por dia.");
    // Google may have changed the suggested number after the screen was opened.
    if (item.change && item.change !== seen) throw Error("O Google mudou esta recomendação. Atualize a lista e confira de novo.");
    if (item.callouts) { const problem = !callouts.length ? "Escreva pelo menos um destaque." : callouts.map(t => textProblem(t, LIMITS.callout, "Destaque", true)).find(Boolean); if (problem) throw Error(problem); }
  }
  await ctx.call(`customers/${ctx.customerId}/recommendations:${action}`, { operations: [{ resourceName: resource, ...(action === "apply" ? item.parameters(callouts) : {}) }] });
  await auditGoogleAds(ctx, actorId, "recommendation", { name: item.title, action, campaign: item.campaign, ...(item.change ? { change: item.change } : {}), ...(item.newDaily ? { from: item.currentDaily ?? 0, to: item.newDaily } : {}) }); return { ok: true };
}
