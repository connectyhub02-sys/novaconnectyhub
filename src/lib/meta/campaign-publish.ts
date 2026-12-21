import "server-only";
import { adsLeadsGraph, metaRecord } from "./ads-leads-context";

type Ctx = Parameters<typeof adsLeadsGraph>[0];
const minor = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
const live = (s: unknown) => s === "ACTIVE" || s === "PAUSED";

export type CampaignTree = {
  id: string; name: string; status: string; accountId: string;
  campaignDailyMinor: number; campaignLifetimeMinor: number;
  adSets: { id: string; status: string; dailyMinor: number; lifetimeMinor: number; start: string | null; end: string | null; ads: { id: string; status: string }[] }[];
};

/** Campaign, its ad sets and ads (only those not deleted or archived), read from Meta now. */
export async function readCampaignTree(ctx: Ctx, campaignId: string): Promise<CampaignTree> {
  const c = await adsLeadsGraph(ctx, campaignId, { fields: "id,name,account_id,status,daily_budget,lifetime_budget" }, false);
  const sets = await adsLeadsGraph(ctx, `${campaignId}/adsets`, { fields: "id,status,daily_budget,lifetime_budget,start_time,end_time", limit: "100" }, false);
  const ads = await adsLeadsGraph(ctx, `${campaignId}/ads`, { fields: "id,status,adset_id", limit: "200" }, false);
  const adRows = (Array.isArray(ads.data) ? ads.data : []).map(metaRecord).filter(a => live(a.status));
  return {
    id: String(c.id), name: String(c.name || campaignId), status: String(c.status || ""), accountId: String(c.account_id || ""),
    campaignDailyMinor: minor(c.daily_budget), campaignLifetimeMinor: minor(c.lifetime_budget),
    adSets: (Array.isArray(sets.data) ? sets.data : []).map(metaRecord).filter(s => live(s.status)).map(s => ({
      id: String(s.id), status: String(s.status), dailyMinor: minor(s.daily_budget), lifetimeMinor: minor(s.lifetime_budget),
      start: typeof s.start_time === "string" ? s.start_time : null, end: typeof s.end_time === "string" ? s.end_time : null,
      ads: adRows.filter(a => String(a.adset_id) === String(s.id)).map(a => ({ id: String(a.id), status: String(a.status) })),
    })),
  };
}

/** What the person approves: the most it can spend per day and in total, and when delivery begins. */
export function treeSpend(t: CampaignTree) {
  const sets = t.adSets.filter(s => s.ads.length);
  const daily = t.campaignDailyMinor || sets.reduce((n, s) => n + s.dailyMinor, 0);
  const lifetime = t.campaignLifetimeMinor || sets.reduce((n, s) => n + s.lifetimeMinor, 0);
  const starts = sets.map(s => s.start).filter((s): s is string => Boolean(s)).map(s => Date.parse(s)).filter(Number.isFinite);
  const start = starts.length ? new Date(Math.min(...starts)).toISOString() : null;
  return { dailyMinor: daily, lifetimeMinor: lifetime, start, adSets: sets.length, ads: sets.reduce((n, s) => n + s.ads.length, 0) };
}

/** Turns on the ads, then the ad sets, then the campaign. A start in the future keeps Meta waiting until then. */
export async function activateTree(ctx: Ctx, t: CampaignTree) {
  for (const set of t.adSets.filter(s => s.ads.length)) {
    for (const ad of set.ads) if (ad.status !== "ACTIVE") await adsLeadsGraph(ctx, ad.id, { status: "ACTIVE" }, false, "POST");
    if (set.status !== "ACTIVE") await adsLeadsGraph(ctx, set.id, { status: "ACTIVE" }, false, "POST");
  }
  if (t.status !== "ACTIVE") await adsLeadsGraph(ctx, t.id, { status: "ACTIVE" }, false, "POST");
  return readCampaignTree(ctx, t.id);
}
