import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation } from "./client";
import { validId } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), last = (v: unknown) => s(v).split("/").pop() ?? "";
export type Brand = { id: string; name: string; site: string };
export type BrandList = { id: string; name: string; brands: (Brand & { criterion: string })[]; campaigns: { id: string; name: string }[] };
/** Google only accepts brand lists in Performance Max and in Search with its AI on; common Search blocks the name as a word. */
export type BrandCampaign = { id: string; name: string; kind: string; accepts: boolean };
export async function suggestBrands(ctx: GoogleAdsContext, text: string): Promise<Brand[]> {
  const brandPrefix = text.replace(/\s+/g, " ").trim().slice(0, 80); if (brandPrefix.length < 2) return [];
  const data = await ctx.call(`${ctx.path("").replace(/\/$/, "")}:suggestBrands`, { brandPrefix });
  return (Array.isArray(data.brands) ? data.brands as { id?: string; name?: string; urls?: string[]; state?: string }[] : []).filter(b => b.id && b.name && !["REJECTED", "CANCELLED", "DEPRECATED"].includes(s(b.state))).slice(0, 30).map(b => ({ id: s(b.id), name: s(b.name), site: s(b.urls?.[0]).replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") }));
}
export async function listBrandLists(ctx: GoogleAdsContext): Promise<{ lists: BrandList[]; campaigns: BrandCampaign[] }> {
  const only = "shared_set.type = 'BRANDS' AND shared_set.status = 'ENABLED'";
  const [sets, brands, links, all] = await Promise.all([
    ctx.search(`SELECT shared_set.id, shared_set.name FROM shared_set WHERE ${only} LIMIT 50`),
    ctx.search(`SELECT shared_set.id, shared_criterion.criterion_id, shared_criterion.brand.entity_id, shared_criterion.brand.display_name, shared_criterion.brand.primary_url FROM shared_criterion WHERE ${only} LIMIT 5000`),
    ctx.search("SELECT campaign.id, campaign.name, campaign_criterion.criterion_id, campaign_criterion.negative, campaign_criterion.brand_list.shared_set FROM campaign_criterion WHERE campaign_criterion.type = 'BRAND_LIST' AND campaign_criterion.negative = TRUE AND campaign_criterion.status != 'REMOVED' AND campaign.status != 'REMOVED' LIMIT 1000"),
    ctx.search("SELECT campaign.id, campaign.name, campaign.advertising_channel_type, campaign.serving_status, campaign.ai_max_setting.enable_ai_max FROM campaign WHERE campaign.status != 'REMOVED' AND campaign.advertising_channel_type IN ('SEARCH', 'PERFORMANCE_MAX') LIMIT 500"),
  ]);
  return {
    lists: sets.map(r => { const id = s(r.sharedSet?.id); return { id, name: s(r.sharedSet?.name),
      brands: brands.filter(b => s(b.sharedSet?.id) === id).map(b => { const x = (b.sharedCriterion?.brand ?? {}) as { entityId?: string; displayName?: string; primaryUrl?: string }; return { criterion: s(b.sharedCriterion?.criterionId), id: s(x.entityId), name: s(x.displayName) || "Marca", site: s(x.primaryUrl).replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") }; }),
      campaigns: links.filter(l => last((l.campaignCriterion?.brandList as { sharedSet?: string })?.sharedSet) === id).map(l => ({ id: s(l.campaign?.id), name: s(l.campaign?.name) })) }; }),
    campaigns: all.filter(r => r.campaign?.servingStatus !== "ENDED").map(r => ({ id: s(r.campaign?.id), name: s(r.campaign?.name), kind: s(r.campaign?.advertisingChannelType), accepts: r.campaign?.advertisingChannelType === "PERFORMANCE_MAX" || (r.campaign?.aiMaxSetting as { enableAiMax?: boolean })?.enableAiMax === true })),
  };
}
/** Creates a list or makes an existing one match the screen: brands and campaigns. */
export async function saveBrandList(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  const name = s(raw.name).replace(/\s+/g, " ").trim().slice(0, 100), strings = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(String))], brands = strings(raw.brands), campaigns = strings(raw.campaigns).map(validId).slice(0, 200);
  if (name.length < 2) throw Error("Dê um nome para a lista."); if (!brands.length) throw Error("Escolha pelo menos uma marca."); if (brands.length > 200) throw Error("Use até 200 marcas por lista."); if (brands.some(b => !/^\/[a-z]\/[\w-]{2,40}$/.test(b))) throw Error("Escolha a marca na lista do Google.");
  const now = await listBrandLists(ctx), old = raw.id ? now.lists.find(l => l.id === String(raw.id)) : null; if (raw.id && !old) throw Error("Lista não encontrada. Atualize a tela.");
  const refused = campaigns.map(id => now.campaigns.find(c => c.id === id)).find(c => !c?.accepts && !old?.campaigns.some(x => x.id === c?.id)); if (campaigns.length && refused) throw Error(`"${refused.name}" não aceita lista de marcas. Bloqueie o nome da marca como palavra.`);
  if (campaigns.some(id => !now.campaigns.some(c => c.id === id) && !old?.campaigns.some(c => c.id === id))) throw Error("Campanha não encontrada. Atualize a tela.");
  const set = ctx.path(`sharedSets/${old?.id ?? "-1"}`), ops: MutateOperation[] = [], remove = (operation: string, path: string) => ops.push({ [operation]: { remove: path as unknown as Record<string, unknown> } });
  if (!old) ops.push({ sharedSetOperation: { create: { resourceName: set, name, type: "BRANDS" } } }); else if (old.name !== name) ops.push({ sharedSetOperation: { updateMask: "name", update: { resourceName: set, name } } });
  old?.brands.filter(b => !brands.includes(b.id)).forEach(b => remove("sharedCriterionOperation", ctx.path(`sharedCriteria/${old.id}~${b.criterion}`)));
  for (const entityId of brands) if (!old?.brands.some(b => b.id === entityId)) ops.push({ sharedCriterionOperation: { create: { sharedSet: set, brand: { entityId } } } });
  if (old) for (const c of old.campaigns) if (!campaigns.includes(c.id)) { const links = await ctx.search(`SELECT campaign_criterion.resource_name, campaign_criterion.brand_list.shared_set FROM campaign_criterion WHERE campaign.id = ${c.id} AND campaign_criterion.type = 'BRAND_LIST' AND campaign_criterion.negative = TRUE AND campaign_criterion.status != 'REMOVED'`); links.filter(l => last((l.campaignCriterion?.brandList as { sharedSet?: string })?.sharedSet) === old.id).forEach(l => remove("campaignCriterionOperation", s(l.campaignCriterion?.resourceName))); }
  for (const c of campaigns) if (!old?.campaigns.some(x => x.id === c)) ops.push({ campaignCriterionOperation: { create: { campaign: ctx.path(`campaigns/${c}`), negative: true, brandList: { sharedSet: set } } } });
  if (!ops.length) throw Error("Nada para mudar.");
  const names = await ctx.mutate(ops); await auditGoogleAds(ctx, actorId, "brand_list", { name, brands: brands.slice(0, 200), campaigns, ...(old ? { list_id: old.id, before: old.brands.map(b => b.name).slice(0, 200) } : {}) });
  return { ok: true, id: old?.id ?? last(names.find(n => n.includes("/sharedSets/"))) };
}
