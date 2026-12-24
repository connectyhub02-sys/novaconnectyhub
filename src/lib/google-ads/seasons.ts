import "server-only";
import { auditGoogleAds, type GoogleAdsContext } from "./client";
import { kindLabels, validId } from "./model";
import { seasonProblem, type Season } from "./season-model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), kinds = ["SEARCH", "SHOPPING", "PERFORMANCE_MAX", "DEMAND_GEN", "DISPLAY"];
export async function listSeasons(ctx: GoogleAdsContext): Promise<Season[]> {
  const f = "bidding_seasonality_adjustment", rows = await ctx.search(`SELECT ${["seasonality_adjustment_id", "name", "status", "scope", "start_date_time", "end_date_time", "conversion_rate_modifier", "advertising_channel_types", "campaigns"].map(x => `${f}.${x}`).join(", ")} FROM ${f} ORDER BY ${f}.start_date_time DESC LIMIT 200`);
  return rows.map(r => { const x = r.biddingSeasonalityAdjustment ?? {}, list = (v: unknown) => (Array.isArray(v) ? v : []).map(s); return { id: s(x.seasonalityAdjustmentId), name: s(x.name), cancelled: x.status === "REMOVED", since: s(x.startDateTime).slice(0, 10), until: s(x.endDateTime).slice(0, 10), change: Math.round((Number(x.conversionRateModifier) - 1) * 100) || 0,
    where: x.scope === "CAMPAIGN" ? `${list(x.campaigns).length} campanha(s)` : list(x.advertisingChannelTypes).map(k => kindLabels[k] ?? k).join(", ") || "Todas" }; });
}
/** Tells Google that people will buy more (or less) for a few days, so the bids follow before it learns by itself. */
export async function saveSeason(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>, today: string) {
  const name = s(raw.name).replace(/\s+/g, " ").trim().slice(0, 100), since = s(raw.since), until = s(raw.until), change = Math.round(Number(raw.change)), types = (Array.isArray(raw.kinds) ? raw.kinds : []).map(String).filter(k => kinds.includes(k)), campaigns = [...new Set((Array.isArray(raw.campaigns) ? raw.campaigns : []).map(String).map(validId))].slice(0, 200);
  const problem = seasonProblem({ name, since, until, change }, today); if (problem) throw Error(problem); if (!types.length && !campaigns.length) throw Error("Escolha em quais campanhas vale.");
  if (raw.agree !== true) throw Error("Confirme o aviso: durante estes dias o Google muda os lances.");
  await ctx.mutate([{ biddingSeasonalityAdjustmentOperation: { create: { name, startDateTime: `${since} 00:00:00`, endDateTime: `${until} 23:59:59`, conversionRateModifier: 1 + change / 100, ...(campaigns.length ? { scope: "CAMPAIGN", campaigns: campaigns.map(c => ctx.path(`campaigns/${c}`)) } : { scope: "CHANNEL", advertisingChannelTypes: types }) } } }]);
  await auditGoogleAds(ctx, actorId, "season", { name, since, until, change, kinds: types, campaigns }); return { ok: true };
}
/** Google keeps the cancelled notice in the list, but it stops counting and cannot be turned on again. */
export async function cancelSeason(ctx: GoogleAdsContext, actorId: string, id: string, agree: boolean) {
  if (!agree) throw Error("Confirme o cancelamento."); const season = (await listSeasons(ctx)).find(x => x.id === validId(id)); if (!season || season.cancelled) throw Error("Aviso não encontrado. Atualize a tela.");
  await ctx.mutate([{ biddingSeasonalityAdjustmentOperation: { remove: ctx.path(`biddingSeasonalityAdjustments/${season.id}`) as unknown as Record<string, unknown> } }]); await auditGoogleAds(ctx, actorId, "season_cancel", { name: season.name, season_id: season.id }); return { ok: true };
}
