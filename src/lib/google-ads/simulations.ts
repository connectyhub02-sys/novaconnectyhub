import "server-only";
import { campaignAsPlan, campaignSpend } from "./actions";
import type { GoogleAdsContext } from "./client";
import { keywordForecast } from "./keywords";
import { validId } from "./model";
import type { SimPoint, Simulation } from "./simulation-model";

type Raw = Record<string, string | number | undefined>;
const s = (v: unknown) => v === undefined || v === null ? "" : String(v), micro = (v: unknown) => (Number(v) || 0) / 1e6;
const lists: [Simulation["kind"], string, (p: Raw) => number][] = [
  ["BUDGET", "budgetPointList", p => micro(p.budgetAmountMicros)], ["CPC_BID", "cpcBidPointList", p => micro(p.cpcBidMicros)], ["TARGET_CPA", "targetCpaPointList", p => micro(p.targetCpaMicros)], ["TARGET_ROAS", "targetRoasPointList", p => Number(p.targetRoas) || 0],
];
export function readSimulation(raw: Record<string, unknown>): Simulation | null {
  const found = lists.find(l => l[0] === raw.type); if (!found) return null; const [kind, key, value] = found;
  const points = ((raw[key] as { points?: Raw[] })?.points ?? []).map((p): SimPoint => ({ value: value(p), cost: micro(p.costMicros), clicks: Number(p.clicks) || 0, impressions: Number(p.impressions) || 0, conversions: Number(p.biddableConversions) || 0, sales: Number(p.biddableConversionsValue) || 0 }))
    .filter(p => p.value > 0).sort((a, b) => a.value - b.value);
  return points.length > 1 ? { kind, since: s(raw.startDate), until: s(raw.endDate), points } : null;
}
/** What Google calculated from the last week: other budgets and other bids for a campaign that is running. */
export async function readSimulations(ctx: GoogleAdsContext, campaignId: string) {
  const id = validId(campaignId), [campaign, rows] = await Promise.all([campaignSpend(ctx, id),
    ctx.search(`SELECT campaign_simulation.type, campaign_simulation.start_date, campaign_simulation.end_date, campaign_simulation.budget_point_list.points, campaign_simulation.cpc_bid_point_list.points, campaign_simulation.target_cpa_point_list.points, campaign_simulation.target_roas_point_list.points FROM campaign_simulation WHERE campaign_simulation.campaign_id = ${id}`)]);
  return { campaign: { id, name: campaign.name, kind: campaign.kind, daily: campaign.daily, shared: campaign.shared }, simulations: rows.map(r => readSimulation(r.campaignSimulation ?? {})).filter((x): x is Simulation => Boolean(x)) };
}
/** A new campaign has no history yet: the keyword forecast answers the same question, for 30 days. */
export async function forecastBudgets(ctx: GoogleAdsContext, campaignId: string, wanted: number) {
  const { plan } = await campaignAsPlan(ctx, campaignId); if (plan.kind !== "SEARCH") throw Error("Esta previsão só existe para campanhas de Pesquisa.");
  if (!(wanted >= 1 && wanted <= 100000)) throw Error("Informe uma verba entre R$ 1 e R$ 100.000.");
  const values = [...new Set([plan.daily, Math.round(wanted * 100) / 100])], out: (SimPoint & { cpc: number })[] = [];
  for (const daily of values) { const f = await keywordForecast(ctx, { ...plan, daily }); if (!f) throw Error("Esta campanha não tem palavras-chave para calcular."); out.push({ value: daily, cost: f.cost, clicks: f.clicks, impressions: 0, conversions: 0, sales: 0, cpc: f.cpc }); }
  return { points: out };
}
