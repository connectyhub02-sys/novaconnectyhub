import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation, type Row } from "./client";
import { kindLabels, metricFields, rates, readMetrics, sumMetrics, validDates, validId, type Metrics } from "./model";
import { productAdvice, type ProductRow } from "./product-model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v);
type Node = { path: string; id: string; parent: string; group: string; kind: string; excluded: boolean; item: string | null; byItem: boolean; bid: string | null };
type CaseValue = { productItemId?: { value?: string } } & Record<string, unknown>;
/** The products of a campaign are organized as a tree: one root, and under it the products left out plus "everything else". */
async function trees(ctx: GoogleAdsContext, campaignId: string, kind: string): Promise<Map<string, Node[]>> {
  const pmax = kind === "PERFORMANCE_MAX", id = validId(campaignId);
  const rows = await ctx.search(pmax
    ? `SELECT campaign.id, asset_group.resource_name, asset_group_listing_group_filter.resource_name, asset_group_listing_group_filter.id, asset_group_listing_group_filter.type, asset_group_listing_group_filter.parent_listing_group_filter, asset_group_listing_group_filter.case_value.product_item_id.value, asset_group_listing_group_filter.case_value.product_brand.value, asset_group_listing_group_filter.case_value.product_category.category_id, asset_group_listing_group_filter.case_value.product_type.value FROM asset_group_listing_group_filter WHERE campaign.id = ${id} AND asset_group.status != 'REMOVED' LIMIT 5000`
    : `SELECT campaign.id, ad_group.resource_name, ad_group_criterion.resource_name, ad_group_criterion.criterion_id, ad_group_criterion.negative, ad_group_criterion.cpc_bid_micros, ad_group_criterion.listing_group.type, ad_group_criterion.listing_group.parent_ad_group_criterion, ad_group_criterion.listing_group.case_value.product_item_id.value, ad_group_criterion.listing_group.case_value.product_brand.value, ad_group_criterion.listing_group.case_value.product_category.category_id, ad_group_criterion.listing_group.case_value.product_type.value FROM ad_group_criterion WHERE campaign.id = ${id} AND ad_group.status != 'REMOVED' AND ad_group_criterion.type = 'LISTING_GROUP' AND ad_group_criterion.status != 'REMOVED' LIMIT 5000`);
  const out = new Map<string, Node[]>();
  for (const r of rows) {
    const x = (pmax ? r.assetGroupListingGroupFilter : r.adGroupCriterion) ?? {}, g = (pmax ? x : x.listingGroup ?? {}) as { type?: string; parentListingGroupFilter?: string; parentAdGroupCriterion?: string; caseValue?: CaseValue }, group = s((pmax ? r.assetGroup : r.adGroup)?.resourceName), v = g.caseValue;
    const parent = s(g.parentListingGroupFilter ?? g.parentAdGroupCriterion);
    out.set(group, [...(out.get(group) ?? []), { path: s(x.resourceName), id: s(pmax ? x.id : x.criterionId), parent, group, kind: s(g.type), excluded: pmax ? g.type === "UNIT_EXCLUDED" : x.negative === true, item: v?.productItemId?.value ? s(v.productItemId.value) : null, byItem: Boolean(v && Object.keys(v).length && Object.keys(v).every(k => k === "productItemId")), bid: x.cpcBidMicros ? s(x.cpcBidMicros) : null }]);
  }
  return out;
}
const rootOf = (nodes: Node[]) => nodes.find(n => !n.parent);
/** Only trees split by product can be changed here; other splits (brand, category) were made at Google and stay as they are. */
const simple = (nodes: Node[]) => { const root = rootOf(nodes); return Boolean(root) && nodes.every(n => n === root || (n.parent === root!.path && n.byItem)); };

export async function readProducts(ctx: GoogleAdsContext, since: string, until: string): Promise<ProductRow[]> {
  const rows = await ctx.search(`SELECT campaign.id, campaign.name, campaign.advertising_channel_type, segments.product_item_id, segments.product_title, segments.product_brand, ${metricFields} FROM shopping_performance_view WHERE ${validDates(since, until)} ORDER BY metrics.cost_micros DESC LIMIT 5000`);
  const by = new Map<string, Omit<ProductRow, "advice" | "excluded">>();
  for (const r of rows) {
    const item = s(r.segments?.productItemId), campaignId = s(r.campaign?.id), key = `${campaignId}|${item}`, old = by.get(key), m: Metrics = readMetrics(r.metrics); if (!item) continue;
    if (old) old.metrics = sumMetrics([old.metrics, m]); else by.set(key, { item, title: s(r.segments?.productTitle) || item, brand: s(r.segments?.productBrand), campaignId, campaign: s(r.campaign?.name), kind: s(r.campaign?.advertisingChannelType), metrics: m });
  }
  const list = [...by.values()], cpa = rates(sumMetrics(list.map(p => p.metrics))).cpa, campaigns = [...new Map(list.map(p => [p.campaignId, p.kind]))], out = new Set<string>();
  await Promise.all(campaigns.slice(0, 20).map(async ([id, kind]) => { const t = await trees(ctx, id, kind).catch(() => new Map<string, Node[]>()), groups = [...t.values()]; if (!groups.length) return; for (const n of groups[0]) if (n.excluded && n.item && groups.every(g => g.some(x => x.excluded && x.item === n.item))) out.add(`${id}|${n.item.toLowerCase()}`); }));
  return list.map(p => { const excluded = out.has(`${p.campaignId}|${p.item.toLowerCase()}`); return { ...p, excluded, advice: excluded ? "watch" as const : productAdvice(p.metrics, cpa) }; }).sort((a, b) => b.metrics.cost - a.metrics.cost);
}
/** Takes products out of the ads of one campaign, or puts them back. The product stays in the store. */
export async function setProducts(ctx: GoogleAdsContext, actorId: string, campaignId: string, rawItems: string[], show: boolean) {
  const id = validId(campaignId), items = [...new Set(rawItems.map(i => i.trim()).filter(i => i && i.length <= 100))].slice(0, 200); if (!items.length) throw Error("Escolha pelo menos um produto.");
  const c = (await ctx.search(`SELECT campaign.id, campaign.name, campaign.advertising_channel_type FROM campaign WHERE campaign.id = ${id} LIMIT 1`) as Row[])[0]?.campaign, kind = s(c?.advertisingChannelType); if (kind !== "SHOPPING" && kind !== "PERFORMANCE_MAX") throw Error("Só campanhas com produtos da loja têm esta opção.");
  const pmax = kind === "PERFORMANCE_MAX", all = await trees(ctx, id, kind), ops: MutateOperation[] = [], op = pmax ? "assetGroupListingGroupFilterOperation" : "adGroupCriterionOperation"; let temp = 0;
  if (!all.size) throw Error("Não encontramos os produtos desta campanha no Google.");
  const remove = (path: string) => ops.push({ [op]: { remove: path as unknown as Record<string, unknown> } });
  const add = (group: string, type: "root" | "out" | "rest", parent: string, item: string | null, bid: string | null) => {
    const number = group.split("/").pop(), name = `${ctx.path(pmax ? "assetGroupListingGroupFilters" : "adGroupCriteria")}/${number}~${-(++temp)}`, caseValue = { productItemId: item ? { value: item } : {} };
    ops.push({ [op]: { create: pmax ? { resourceName: name, assetGroup: group, listingSource: "SHOPPING", type: type === "root" ? "SUBDIVISION" : type === "out" ? "UNIT_EXCLUDED" : "UNIT_INCLUDED", ...(type === "root" ? {} : { parentListingGroupFilter: parent, caseValue }) }
      : { resourceName: name, adGroup: group, status: "ENABLED", ...(type === "out" ? { negative: true } : {}), listingGroup: { type: type === "root" ? "SUBDIVISION" : "UNIT", ...(type === "root" ? {} : { parentAdGroupCriterion: parent, caseValue }) }, ...(type === "rest" && bid ? { cpcBidMicros: bid } : {}) } } }); return name;
  };
  for (const [group, nodes] of all) {
    if (!simple(nodes)) throw Error("Os produtos desta campanha foram divididos por marca ou categoria no Google Ads. Mude por lá para não perder essa divisão.");
    const root = rootOf(nodes)!, same = (n: Node, i: string) => n.item?.toLowerCase() === i.toLowerCase();
    if (show) { nodes.filter(n => n.excluded && items.some(i => same(n, i))).forEach(n => remove(n.path)); continue; }
    const fresh = items.filter(i => !nodes.some(n => n.excluded && same(n, i))); if (!fresh.length) continue;
    if (root.kind === "SUBDIVISION") { nodes.filter(n => !n.excluded && items.some(i => same(n, i))).forEach(n => remove(n.path)); fresh.forEach(i => add(group, "out", root.path, i, null)); }
    // Nothing was split yet: the single "all products" entry becomes a root with the products left out and all the others.
    else { remove(root.path); const next = add(group, "root", "", null, null); fresh.forEach(i => add(group, "out", next, i, null)); add(group, "rest", next, null, root.bid); }
  }
  if (!ops.length) throw Error("Nada para mudar.");
  await ctx.mutate(ops); await auditGoogleAds(ctx, actorId, show ? "products_show" : "products_hide", { campaign_id: id, name: s(c?.name), kind: kindLabels[kind], items }); return { ok: true, changed: items.length };
}
