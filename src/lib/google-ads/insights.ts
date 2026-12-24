import "server-only";
import type { GoogleAdsContext } from "./client";
import { assetFieldLabels, emptyMetrics, metricFields, readMetrics, sumMetrics, validDates, validId, type Metrics } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), num = (v: unknown) => v === undefined || v === null || !Number.isFinite(Number(v)) ? null : Number(v) * 100;
/** Share of the available showings, in percent. Google never tells below 10% nor above 90%: 9.99 and 90.01 mean "less" and "more". */
export type Loss = { id: string; name: string; kind: string; shown: number | null; budget: number | null; rank: number | null; top: number | null; metrics: Metrics };
export async function readLosses(ctx: GoogleAdsContext, since: string, until: string): Promise<Loss[]> {
  const rows = await ctx.search(`SELECT campaign.id, campaign.name, campaign.advertising_channel_type, metrics.search_impression_share, metrics.search_budget_lost_impression_share, metrics.search_rank_lost_impression_share, metrics.search_top_impression_share, metrics.content_impression_share, metrics.content_budget_lost_impression_share, metrics.content_rank_lost_impression_share, ${metricFields} FROM campaign WHERE ${validDates(since, until)} AND metrics.impressions > 0 ORDER BY metrics.cost_micros DESC LIMIT 200`);
  return rows.map(r => { const m = r.metrics ?? {}, content = m.searchImpressionShare === undefined; return { id: s(r.campaign?.id), name: s(r.campaign?.name), kind: s(r.campaign?.advertisingChannelType), shown: num(content ? m.contentImpressionShare : m.searchImpressionShare), budget: num(content ? m.contentBudgetLostImpressionShare : m.searchBudgetLostImpressionShare), rank: num(content ? m.contentRankLostImpressionShare : m.searchRankLostImpressionShare), top: num(m.searchTopImpressionShare), metrics: readMetrics(m) }; });
}
export type PageRow = { url: string; metrics: Metrics };
export async function readPages(ctx: GoogleAdsContext, since: string, until: string): Promise<PageRow[]> {
  const rows = await ctx.search(`SELECT landing_page_view.unexpanded_final_url, ${metricFields} FROM landing_page_view WHERE ${validDates(since, until)} AND metrics.impressions > 0 ORDER BY metrics.cost_micros DESC LIMIT 500`), by = new Map<string, Metrics>();
  for (const r of rows) { const url = s(r.landingPageView?.unexpandedFinalUrl) || "Sem página"; by.set(url, sumMetrics([by.get(url) ?? emptyMetrics(), readMetrics(r.metrics)])); }
  return [...by].map(([url, metrics]) => ({ url, metrics })).sort((a, b) => b.metrics.cost - a.metrics.cost);
}
export type AssetRow = { id: string; field: string; text: string; image: string; youtube: string; campaign: string; label: string | null; metrics: Metrics };
/** Each text, image and video with its own numbers. An ad shows several at once, so the lines are not meant to be added up. */
export async function readAssets(ctx: GoogleAdsContext, since: string, until: string, campaignId?: string): Promise<AssetRow[]> {
  const where = `${validDates(since, until)} AND metrics.impressions > 0${campaignId ? ` AND campaign.id = ${validId(campaignId)}` : ""}`, content = "asset.id, asset.text_asset.text, asset.image_asset.full_size.url, asset.youtube_video_asset.youtube_video_id, campaign.id, campaign.name";
  const [ads, groups] = await Promise.all([
    ctx.search(`SELECT ad_group_ad_asset_view.field_type, ad_group_ad_asset_view.performance_label, ${content}, ${metricFields} FROM ad_group_ad_asset_view WHERE ${where} ORDER BY metrics.impressions DESC LIMIT 1000`),
    ctx.search(`SELECT asset_group_asset.field_type, ${content}, ${metricFields} FROM asset_group_asset WHERE ${where} ORDER BY metrics.impressions DESC LIMIT 1000`).catch(() => []),
  ]), by = new Map<string, AssetRow>();
  for (const r of [...ads, ...groups]) {
    const a = (r.asset ?? {}) as { id?: string; textAsset?: { text?: string }; imageAsset?: { fullSize?: { url?: string } }; youtubeVideoAsset?: { youtubeVideoId?: string } }, view = r.adGroupAdAssetView ?? r.assetGroupAsset, field = s(view?.fieldType), key = `${s(r.campaign?.id)}|${field}|${s(a.id)}`, old = by.get(key), m = readMetrics(r.metrics); if (!assetFieldLabels[field]) continue;
    if (old) old.metrics = sumMetrics([old.metrics, m]); else by.set(key, { id: key, field, text: s(a.textAsset?.text), image: s(a.imageAsset?.fullSize?.url), youtube: s(a.youtubeVideoAsset?.youtubeVideoId), campaign: s(r.campaign?.name), label: s(r.adGroupAdAssetView?.performanceLabel) || null, metrics: m });
  }
  return [...by.values()].sort((a, b) => b.metrics.impressions - a.metrics.impressions);
}
export type PlacementRow = { key: string; name: string; type: string; url: string; block: { kind: "site" | "channel" | "app"; value: string } | null; metrics: Metrics };
const placeTypes: Record<string, string> = { WEBSITE: "Site", MOBILE_APPLICATION: "Aplicativo", YOUTUBE_CHANNEL: "Canal do YouTube", YOUTUBE_VIDEO: "Vídeo do YouTube", MOBILE_APP_CATEGORY: "Categoria de aplicativos", GOOGLE_PRODUCTS: "Página do Google" };
export function placementBlock(type: string, placement: string): PlacementRow["block"] {
  if (type === "WEBSITE" && placement) return { kind: "site", value: placement }; if (type === "YOUTUBE_CHANNEL" && /^UC[\w-]{22}$/.test(placement)) return { kind: "channel", value: placement };
  const app = placement.replace(/^mobileapp::/, ""); return type === "MOBILE_APPLICATION" && /^[12]-[\w.]+$/.test(app) ? { kind: "app", value: app } : null;
}
/** Sites, apps and channels where the ads really appeared. */
export async function readPlacements(ctx: GoogleAdsContext, since: string, until: string): Promise<PlacementRow[]> {
  const date = validDates(since, until), [groups, pmax] = await Promise.all([
    ctx.search(`SELECT group_placement_view.display_name, group_placement_view.placement, group_placement_view.placement_type, group_placement_view.target_url, ${metricFields} FROM group_placement_view WHERE ${date} AND metrics.impressions > 0 ORDER BY metrics.cost_micros DESC LIMIT 500`),
    ctx.search(`SELECT performance_max_placement_view.display_name, performance_max_placement_view.placement, performance_max_placement_view.placement_type, performance_max_placement_view.target_url, metrics.impressions FROM performance_max_placement_view WHERE ${date} AND metrics.impressions > 0 LIMIT 500`).catch(() => []),
  ]), by = new Map<string, PlacementRow>();
  for (const r of [...groups, ...pmax]) { const v = r.groupPlacementView ?? r.performanceMaxPlacementView ?? {}, type = s(v.placementType), placement = s(v.placement), key = `${type}|${placement}`, old = by.get(key), m = readMetrics(r.metrics); if (old) old.metrics = sumMetrics([old.metrics, m]); else by.set(key, { key, name: s(v.displayName) || placement || "Sem nome", type: placeTypes[type] ?? "Outro lugar", url: s(v.targetUrl), block: placementBlock(type, placement), metrics: m }); }
  return [...by.values()].sort((a, b) => b.metrics.cost - a.metrics.cost || b.metrics.impressions - a.metrics.impressions);
}
