import "server-only";
import { auditGoogleAds, type GoogleAdsContext } from "./client";
import { cleanSuffix, suffixProblem } from "./tracking-model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v);
export type Tracking = { account: string; campaigns: { id: string; name: string; suffix: string }[] };
export async function readTracking(ctx: GoogleAdsContext): Promise<Tracking> {
  const [account, campaigns] = await Promise.all([ctx.search("SELECT customer.final_url_suffix FROM customer LIMIT 1"), ctx.search("SELECT campaign.id, campaign.name, campaign.final_url_suffix FROM campaign WHERE campaign.status != 'REMOVED' ORDER BY campaign.id DESC LIMIT 500")]);
  return { account: s(account[0]?.customer?.finalUrlSuffix), campaigns: campaigns.map(r => ({ id: s(r.campaign?.id), name: s(r.campaign?.name), suffix: s(r.campaign?.finalUrlSuffix) })).filter(c => c.suffix) };
}
export async function saveTracking(ctx: GoogleAdsContext, actorId: string, raw: unknown) {
  const suffix = cleanSuffix(raw), problem = suffixProblem(suffix); if (problem) throw Error(problem);
  await ctx.mutate([{ customerOperation: { updateMask: "finalUrlSuffix", update: { resourceName: `customers/${ctx.customerId}`, ...(suffix ? { finalUrlSuffix: suffix } : {}) } } }]); await auditGoogleAds(ctx, actorId, "tracking", { name: suffix || "Sem código" }); return { ok: true, suffix };
}
