import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation, type Row } from "./client";
import { preparePlanMedia } from "./media";
import { validId } from "./model";
import { extraAssets, extraProblems, normalizePlan, planProblems, textProblem, type CampaignKind } from "./plan";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), id = (resource: unknown) => s(resource).split("/").pop() ?? "", now = () => new Date().toISOString().slice(0, 16).replace("T", " ");

/* ---------- Links, phone, WhatsApp, prices... of a campaign that is already running ---------- */
export async function addExtras(ctx: GoogleAdsContext, actorId: string, campaignId: string, raw: Record<string, unknown>) {
  const r = (await ctx.search(`SELECT campaign.id, campaign.name, campaign.advertising_channel_type FROM campaign WHERE campaign.id = ${validId(campaignId)} AND campaign.status != 'REMOVED' LIMIT 1`))[0]; if (!r) throw Error("Campanha não encontrada no Google.");
  const kind = s(r.campaign.advertisingChannelType); if (kind !== "SEARCH" && kind !== "PERFORMANCE_MAX") throw Error("Este tipo de campanha não usa esses recursos.");
  const plan = normalizePlan({ ...raw, kind, name: r.campaign.name }), images = kind === "SEARCH" ? plan.images : [];
  // The same checks of a new campaign, without the parts that do not belong here.
  const known = planProblems({ ...normalizePlan({ kind: "SHOPPING", name: "Campanha", merchantId: "1234567", daily: 50, country: true }), sitelinks: plan.sitelinks, callouts: plan.callouts, services: plan.services, phone: plan.phone, whatsapp: plan.whatsapp, leadForm: plan.leadForm, prices: plan.prices, promotion: plan.promotion }), problem = known[0] ?? extraProblems(plan)[0] ?? (plan.sitelinks.some(l => !l.url) ? "Informe a página de cada link." : plan.leadForm && !plan.url ? "Informe a página da empresa." : null);
  if (problem) throw Error(problem);
  const items = extraAssets(plan, `${s(r.campaign.name).slice(0, 80)} · ${now()}`);
  if (images.length) { const m = await preparePlanMedia(ctx.client, ctx.organizationId, { kind: "DISPLAY", images, logos: [] }); for (const [i, data] of [...m.square, ...m.landscape].entries()) items.push({ fieldType: "AD_IMAGE", create: { name: `${s(r.campaign.name).slice(0, 80)} · foto ${i + 1} · ${now()}`, imageAsset: { data } } }); }
  if (!items.length) throw Error("Preencha pelo menos um recurso.");
  try {
    await ctx.mutate(items.flatMap((x, i): MutateOperation[] => [{ assetOperation: { create: { resourceName: ctx.path(`assets/${-(i + 1)}`), ...x.create } } }]).concat(items.map((x, i) => ({ campaignAssetOperation: { create: { campaign: ctx.path(`campaigns/${campaignId}`), asset: ctx.path(`assets/${-(i + 1)}`), fieldType: x.fieldType } } }))));
  } catch (e) {
    if (images.length && e instanceof Error && "issues" in e && (e.issues as { code: string }[]).some(i => i.code === "UNSUPPORTED_FIELD_TYPE")) throw Error("O Google ainda não liberou fotos na Pesquisa para esta conta. Ele costuma pedir 60 dias de conta e campanhas de Pesquisa com gasto recente. Nada foi alterado.");
    throw e;
  }
  await auditGoogleAds(ctx, actorId, "extras", { campaign_id: campaignId, name: s(r.campaign.name), added: items.map(x => x.fieldType) });
  return { ok: true, added: items.length };
}
/** Turned off, never deleted: it can come back at any time. */
export async function toggleExtra(ctx: GoogleAdsContext, actorId: string, path: string, enabled: boolean) {
  const m = /^customers\/(\d+)\/campaignAssets\/(\d+~\d+~[A-Z_]+)$/.exec(path); if (!m || m[1] !== ctx.customerId) throw Error("Recurso inválido.");
  await ctx.mutate([{ campaignAssetOperation: { updateMask: "status", update: { resourceName: path, status: enabled ? "ENABLED" : "PAUSED" } } }]);
  await auditGoogleAds(ctx, actorId, "extras", { item: m[2], enabled }); return { ok: true };
}

/* ---------- Texts, images and videos of visual ads, changed in place ---------- */
export type CreativeImage = { id: string; url: string; shape: "landscape" | "square" | "portrait" };
export type Creative = { id: string; kind: CampaignKind; type: "group" | "image" | "video"; name: string; status: string; url: string; headlines: string[]; longHeadlines: string[]; descriptions: string[]; businessName: string | null; images: CreativeImage[]; logos: { id: string; url: string }[]; videos: { id: string; youtube: string }[] };
type Ref = { asset?: string }; type Text = { text?: string };
const texts = (v: unknown) => (Array.isArray(v) ? v as Text[] : []).map(t => s(t.text)).filter(Boolean), refs = (v: unknown) => (Array.isArray(v) ? v as Ref[] : []).map(a => s(a.asset)).filter(Boolean);
const shapes = { MARKETING_IMAGE: "landscape", SQUARE_MARKETING_IMAGE: "square", PORTRAIT_MARKETING_IMAGE: "portrait" } as const;
const fields = { landscape: "marketingImages", square: "squareMarketingImages", portrait: "portraitMarketingImages" } as const;
const snake = (v: string) => v.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);
const adKinds = { RESPONSIVE_DISPLAY_AD: "responsiveDisplayAd", DEMAND_GEN_MULTI_ASSET_AD: "demandGenMultiAssetAd", DEMAND_GEN_VIDEO_RESPONSIVE_AD: "demandGenVideoResponsiveAd" } as const;
const adFields: Record<string, string[]> = { responsiveDisplayAd: ["headlines", "longHeadline", "descriptions", "businessName", "marketingImages", "squareMarketingImages", "squareLogoImages", "youtubeVideos"], demandGenMultiAssetAd: ["headlines", "descriptions", "businessName", "marketingImages", "squareMarketingImages", "portraitMarketingImages", "logoImages"], demandGenVideoResponsiveAd: ["headlines", "longHeadlines", "descriptions", "businessName", "logoImages", "videos"] };
const logoField = (k: string) => k === "responsiveDisplayAd" ? "squareLogoImages" : "logoImages", videoField = (k: string) => k === "responsiveDisplayAd" ? "youtubeVideos" : "videos";

type GroupAsset = { link: string; field: string; asset: string; text: string; image: string; youtube: string };
const readGroupAsset = (r: Row): GroupAsset => { const a = (r.asset ?? {}) as { id?: string; textAsset?: Text; imageAsset?: { fullSize?: { url?: string } }; youtubeVideoAsset?: { youtubeVideoId?: string } }; return { link: s(r.assetGroupAsset?.resourceName), field: s(r.assetGroupAsset?.fieldType), asset: s(a.id), text: s(a.textAsset?.text), image: s(a.imageAsset?.fullSize?.url), youtube: s(a.youtubeVideoAsset?.youtubeVideoId) }; };
const groupAssets = (ctx: GoogleAdsContext, where: string) => ctx.search(`SELECT asset_group.id, asset_group.name, asset_group.status, asset_group.final_urls, campaign.id, asset_group_asset.resource_name, asset_group_asset.field_type, asset.id, asset.text_asset.text, asset.image_asset.full_size.url, asset.youtube_video_asset.youtube_video_id FROM asset_group_asset WHERE ${where} AND asset_group.status != 'REMOVED' AND asset_group_asset.status != 'REMOVED' AND asset_group_asset.source = 'ADVERTISER' LIMIT 1000`);
const visualAds = (ctx: GoogleAdsContext, where: string) => ctx.search(`SELECT campaign.id, campaign.advertising_channel_type, ad_group.id, ad_group.name, ad_group_ad.status, ad_group_ad.ad.id, ad_group_ad.ad.name, ad_group_ad.ad.type, ad_group_ad.ad.final_urls, ${Object.entries(adFields).flatMap(([k, list]) => list.map(f => `ad_group_ad.ad.${snake(k)}.${snake(f)}`)).join(", ")} FROM ad_group_ad WHERE ${where} AND ad_group.status != 'REMOVED' AND ad_group_ad.status != 'REMOVED' AND ad_group_ad.ad.type IN ('RESPONSIVE_DISPLAY_AD', 'DEMAND_GEN_MULTI_ASSET_AD', 'DEMAND_GEN_VIDEO_RESPONSIVE_AD') LIMIT 50`);
function groupCreative(rows: Row[]): Creative {
  const g = rows[0].assetGroup, list = rows.map(readGroupAsset), of = (f: string) => list.filter(a => a.field === f).map(a => a.text).filter(Boolean);
  return { id: `group~${s(g?.id)}`, kind: "PERFORMANCE_MAX", type: "group", name: s(g?.name), status: s(g?.status), url: s((g?.finalUrls as string[])?.[0]), headlines: of("HEADLINE"), longHeadlines: of("LONG_HEADLINE"), descriptions: of("DESCRIPTION"), businessName: of("BUSINESS_NAME")[0] ?? null,
    images: list.filter(a => a.field in shapes).map(a => ({ id: a.asset, url: a.image, shape: shapes[a.field as keyof typeof shapes] })), logos: list.filter(a => a.field === "LOGO").map(a => ({ id: a.asset, url: a.image })), videos: list.filter(a => a.field === "YOUTUBE_VIDEO").map(a => ({ id: a.asset, youtube: a.youtube })) };
}
export async function listCreatives(ctx: GoogleAdsContext, campaignId: string): Promise<Creative[]> {
  const where = `campaign.id = ${validId(campaignId)}`, [groups, ads] = await Promise.all([groupAssets(ctx, where), visualAds(ctx, where)]);
  const by = new Map<string, Row[]>(); for (const r of groups) by.set(s(r.assetGroup?.id), [...(by.get(s(r.assetGroup?.id)) ?? []), r]);
  const parsed = ads.map(r => { const ad = (r.adGroupAd?.ad ?? {}) as Record<string, unknown>, key = adKinds[s(ad.type) as keyof typeof adKinds], body = (ad[key] ?? {}) as Record<string, unknown>; return { r, ad, key, body }; });
  const used = [...new Set(parsed.flatMap(({ key, body }) => [...Object.values(fields).flatMap(f => refs(body[f])), ...refs(body[logoField(key)]), ...refs(body[videoField(key)])]))].slice(0, 500);
  const media = new Map(used.length ? (await ctx.search(`SELECT asset.resource_name, asset.image_asset.full_size.url, asset.youtube_video_asset.youtube_video_id FROM asset WHERE asset.resource_name IN (${used.map(u => `'${u.replace(/[^\w/]/g, "")}'`).join(", ")})`)).map(r => [s(r.asset?.resourceName), { url: s((r.asset?.imageAsset as { fullSize?: { url?: string } })?.fullSize?.url), youtube: s((r.asset?.youtubeVideoAsset as { youtubeVideoId?: string })?.youtubeVideoId) }]) : []);
  return [...[...by.values()].map(groupCreative), ...parsed.map(({ r, ad, key, body }): Creative => ({ id: `ad~${s(r.adGroup?.id)}~${s(ad.id)}`, kind: s(r.campaign?.advertisingChannelType) as CampaignKind, type: key === "demandGenVideoResponsiveAd" ? "video" : "image", name: s(ad.name) || texts(body.headlines)[0] || "Anúncio", status: s(r.adGroupAd?.status), url: s((ad.finalUrls as string[])?.[0]),
    headlines: texts(body.headlines), longHeadlines: key === "responsiveDisplayAd" ? [s((body.longHeadline as Text)?.text)].filter(Boolean) : texts(body.longHeadlines), descriptions: texts(body.descriptions), businessName: key === "demandGenVideoResponsiveAd" ? s((body.businessName as Text)?.text) : s(body.businessName),
    images: (Object.keys(fields) as (keyof typeof fields)[]).flatMap(shape => refs(body[fields[shape]]).map(a => ({ id: id(a), url: media.get(a)?.url ?? "", shape }))), logos: refs(body[logoField(key)]).map(a => ({ id: id(a), url: media.get(a)?.url ?? "" })), videos: refs(body[videoField(key)]).map(a => ({ id: id(a), youtube: media.get(a)?.youtube ?? "" })) }))];
}
export type CreativeEdit = { url: string; headlines: string[]; longHeadlines: string[]; descriptions: string[]; businessName: string; keepImages: string[]; keepLogos: string[]; addImages: string[]; addLogos: string[]; videos: string[] };
/** What Google would refuse, before sending. `images` counts what stays plus what comes in. */
export function creativeProblem(c: Pick<Creative, "kind" | "type" | "businessName">, e: CreativeEdit): string | null {
  const many = c.kind === "PERFORMANCE_MAX", images = e.keepImages.length + e.addImages.length, logos = e.keepLogos.length + e.addLogos.length;
  if (!e.url) return "Informe a página de destino.";
  if (e.headlines.length < (many ? 3 : 1)) return many ? "Escreva pelo menos 3 títulos." : "Escreva pelo menos 1 título.";
  if (e.descriptions.length < (many ? 2 : 1)) return many ? "Escreva pelo menos 2 descrições." : "Escreva pelo menos 1 descrição.";
  if (c.type !== "image" || c.kind === "DISPLAY") if (!e.longHeadlines.length) return "Escreva o título longo.";
  if (c.businessName !== null && (!e.businessName || e.businessName.length > 25)) return "Informe o nome da empresa, com até 25 letras.";
  if (c.type !== "video" && !images) return "Deixe pelo menos uma imagem."; if (c.type === "video" && !e.videos.length) return "Deixe pelo menos um vídeo.";
  if (c.kind === "DEMAND_GEN" && !logos) return "Deixe pelo menos um logotipo.";
  return [...e.headlines.map(t => textProblem(t, c.kind === "DEMAND_GEN" ? 40 : 30, "Título", true)), ...e.longHeadlines.map(t => textProblem(t, 90, "Título longo", true)), ...e.descriptions.map(t => textProblem(t, 90, "Descrição"))].find(Boolean) ?? null;
}
export async function saveCreative(ctx: GoogleAdsContext, actorId: string, campaignId: string, creativeId: string, raw: Record<string, unknown>) {
  const c = (await listCreatives(ctx, campaignId)).find(x => x.id === creativeId); if (!c) throw Error("Este anúncio não está mais na campanha. Atualize a tela.");
  const plan = normalizePlan({ kind: c.kind, url: raw.url, businessName: raw.businessName, longHeadlines: raw.longHeadlines, images: raw.addImages, logos: raw.addLogos, videos: raw.videos }), ids = (v: unknown) => new Set((Array.isArray(v) ? v : []).map(String));
  const lines = (v: unknown, n: number) => [...new Set((Array.isArray(v) ? v : []).map(t => String(t).replace(/\s+/g, " ").trim()).filter(Boolean))].slice(0, n), keepI = ids(raw.keepImages), keepL = ids(raw.keepLogos), few = c.kind === "PERFORMANCE_MAX" ? 15 : 5, e: CreativeEdit = { url: plan.url, headlines: lines(raw.headlines, few), longHeadlines: plan.longHeadlines.slice(0, c.kind === "DISPLAY" ? 1 : 5), descriptions: lines(raw.descriptions, 5), businessName: plan.businessName, keepImages: c.images.filter(i => keepI.has(i.id)).map(i => i.id), keepLogos: c.logos.filter(i => keepL.has(i.id)).map(i => i.id), addImages: c.type === "video" ? [] : plan.images.slice(0, 10), addLogos: plan.logos, videos: c.kind === "DEMAND_GEN" && c.type === "image" ? [] : plan.videos };
  const problem = creativeProblem(c, e); if (problem) throw Error(problem);
  const media = await preparePlanMedia(ctx.client, ctx.organizationId, { kind: c.kind, images: e.addImages, logos: e.addLogos }), ops: MutateOperation[] = []; let temp = 0;
  const asset = (create: Record<string, unknown>) => { const resourceName = ctx.path(`assets/${-(++temp)}`); ops.push({ assetOperation: { create: { resourceName, ...create } } }); return resourceName; }, stamp = `${c.name.slice(0, 80)} · ${now()}`;
  const fresh = { landscape: media.landscape, square: media.square, portrait: c.kind === "DISPLAY" ? [] : media.portrait }, stays = (shape: CreativeImage["shape"]) => c.images.filter(i => i.shape === shape && keepI.has(i.id)).map(i => ctx.path(`assets/${i.id}`));
  if (c.type !== "video" && (["landscape", "square"] as const).some(k => !stays(k).length && !fresh[k].length)) throw Error("Deixe pelo menos uma imagem deitada e uma quadrada, ou inclua uma foto nova: o painel recorta nos dois formatos.");
  const images = Object.fromEntries((Object.keys(fields) as (keyof typeof fields)[]).map(k => [k, [...stays(k), ...fresh[k].map((data, i) => asset({ name: `${stamp} · ${k} ${i + 1}`, imageAsset: { data } }))]])) as Record<keyof typeof fields, string[]>;
  const logos = [...c.logos.filter(i => keepL.has(i.id)).map(i => ctx.path(`assets/${i.id}`)), ...media.logos.map((data, i) => asset({ name: `${stamp} · logo ${i + 1}`, imageAsset: { data } }))];
  const videos = e.videos.map((v, i) => { const have = c.videos.find(x => x.youtube === v); return have ? ctx.path(`assets/${have.id}`) : asset({ name: `${stamp} · vídeo ${i + 1}`, youtubeVideoAsset: { youtubeVideoId: v } }); });
  if (c.type === "group") {
    const group = validId(c.id.split("~")[1]), path = ctx.path(`assetGroups/${group}`), rows = (await groupAssets(ctx, `asset_group.id = ${group}`)).map(readGroupAsset), out: MutateOperation[] = [];
    // Links come and go in the same request, so the group never stays below Google's minimum.
    const swap = (field: string, wanted: string[]) => { for (const a of rows.filter(r => r.field === field && !wanted.includes(ctx.path(`assets/${r.asset}`)))) out.push({ assetGroupAssetOperation: { remove: a.link as unknown as Record<string, unknown> } }); for (const w of wanted) if (!rows.some(r => r.field === field && ctx.path(`assets/${r.asset}`) === w)) out.push({ assetGroupAssetOperation: { create: { assetGroup: path, asset: w, fieldType: field } } }); };
    const words = (field: string, list: string[]) => swap(field, list.map(t => { const have = rows.find(r => r.field === field && r.text === t); return have ? ctx.path(`assets/${have.asset}`) : asset({ textAsset: { text: t } }); }));
    words("HEADLINE", e.headlines); words("LONG_HEADLINE", e.longHeadlines); words("DESCRIPTION", e.descriptions); if (c.businessName !== null) words("BUSINESS_NAME", [e.businessName]);
    for (const [field, shape] of Object.entries(shapes)) swap(field, images[shape]); if (c.logos.length || logos.length) { if (c.logos.length && !logos.length) throw Error("Deixe pelo menos um logotipo."); swap("LOGO", logos); } swap("YOUTUBE_VIDEO", videos);
    if (e.url !== c.url) out.push({ assetGroupOperation: { updateMask: "finalUrls", update: { resourceName: path, finalUrls: [e.url] } } });
    if (!out.length) throw Error("Nada para mudar."); ops.push(...out);
  } else {
    const [, , ad] = c.id.split("~"), key = c.kind === "DISPLAY" ? "responsiveDisplayAd" : c.type === "video" ? "demandGenVideoResponsiveAd" : "demandGenMultiAssetAd", ref = (list: string[]) => list.map(asset => ({ asset })), text = (list: string[]) => list.map(t => ({ text: t }));
    const all: Record<string, unknown> = { headlines: text(e.headlines), longHeadline: { text: e.longHeadlines[0] }, longHeadlines: text(e.longHeadlines), descriptions: text(e.descriptions), businessName: key === "demandGenVideoResponsiveAd" ? { text: e.businessName } : e.businessName, marketingImages: ref(images.landscape), squareMarketingImages: ref(images.square), portraitMarketingImages: ref(images.portrait), logoImages: ref(logos), squareLogoImages: ref(logos), youtubeVideos: ref(videos), videos: ref(videos) };
    ops.push({ adOperation: { updateMask: ["finalUrls", ...adFields[key].map(f => `${key}.${f}`)].join(","), update: { resourceName: ctx.path(`ads/${validId(ad)}`), finalUrls: [e.url], [key]: Object.fromEntries(adFields[key].map(f => [f, all[f]])) } } });
  }
  await ctx.mutate(ops); await auditGoogleAds(ctx, actorId, "creative", { campaign_id: campaignId, item: c.id, name: c.name, before: { headlines: c.headlines, longHeadlines: c.longHeadlines, descriptions: c.descriptions, url: c.url, images: c.images.map(i => i.id), logos: c.logos.map(i => i.id), videos: c.videos.map(v => v.youtube) } });
  return { ok: true };
}
