import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, metaRecord, MetaGraphError, requireMetaScopes } from "./ads-leads-context";
import { loadInboxContext } from "./inbox-content";
import { buildTargeting } from "./ad-structure";
import { pixelConfiguration } from "./pixel-conversions";
import { recordCampaign } from "./lead-journey";
import { AD_URL_TAGS, createAdPart } from "./expanded-ads";
import { catalogItem, catalogName, parseCatalogCampaign, productSetPlan, retireRequests, type StoreProduct } from "./ads-catalog-model";
import { listOrganizationSalesCatalog } from "@/lib/client-os/sales-catalog";
import { catalogImageSource } from "@/lib/sales-catalog/whatsapp-catalog-payload";
import { buildSalesCatalogStoreProductUrl, buildSalesCatalogStoreUrl } from "@/lib/sales-catalog/public-urls";
import { isPublicCommerceAvailable } from "@/lib/sales-catalog/public-commerce-access";
import { parseDailyBudget } from "../connectyhub-api/meta-api-policy";

/**
 * Catalog ads of the company's own ConnectyHub store: products go to a Meta catalog of the company's business,
 * and the campaign leads every click to the product page in our store. Products are never deleted at Meta:
 * the ones that left the store become "out of stock".
 */
async function context(client: SupabaseClient, organizationId: string) {
  const base = await loadInboxContext(client, organizationId);
  const ctx = { ...base, pageToken: base.pageToken ?? "" };
  if (!ctx.adAccountId || !ctx.pageId) throw Error("Selecione a página e a conta de anúncios em Conexões.");
  const missing = ["catalog_management", "ads_management"].filter(s => !ctx.scopes.includes(s));
  if (missing.length) throw Error("Reconecte a Meta autorizando o catálogo de produtos e a gestão de anúncios.");
  const account = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,currency,account_status,business{id,name}" }, false);
  if (account.id !== ctx.adAccountId) throw Error("A Meta não confirmou a conta de anúncios.");
  const business = String(metaRecord(account.business).id ?? "");
  if (!/^\d{5,30}$/.test(business)) throw Error("A conta de anúncios precisa estar num portfólio empresarial (Business) da Meta para usar catálogo.");
  const org = await client.from("organizations").select("slug,name").eq("id", organizationId).maybeSingle();
  if (org.error) throw Error("Não foi possível abrir os dados da loja.");
  const slug = String(org.data?.slug || organizationId), brand = String(org.data?.name || "Loja");
  return { ctx, business, account, slug, brand };
}
type Ctx = Awaited<ReturnType<typeof context>>;

async function storeProducts(client: SupabaseClient, organizationId: string, slug: string) {
  const items = await listOrganizationSalesCatalog(client, organizationId, 500);
  return items.map(item => ({ product: { id: item.id, title: item.title, description: item.description, category: item.category, price: item.price, currency: item.currency || "BRL",
    status: item.status, image: catalogImageSource(item), salePrice: item.offer?.salePrice ?? null } as StoreProduct,
    url: buildSalesCatalogStoreProductUrl({ storeSlug: slug, productId: item.id }) }));
}
async function findCatalog(c: Ctx) {
  const body = await adsLeadsGraph(c.ctx, `${c.business}/owned_product_catalogs`, { fields: "id,name,product_count", limit: "100" }, false);
  const found = (Array.isArray(body.data) ? body.data : []).map(metaRecord).find(r => r.name === catalogName(c.slug));
  return found ? { id: String(found.id), name: String(found.name), productCount: Number(found.product_count) || 0 } : null;
}
async function productSets(c: Ctx, catalogId: string) {
  const body = await adsLeadsGraph(c.ctx, `${catalogId}/product_sets`, { fields: "id,name,product_count", limit: "100" }, false);
  return (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(r => /^\d{5,30}$/.test(String(r.id)))
    .map(r => ({ id: String(r.id), name: String(r.name ?? ""), productCount: Number(r.product_count) || 0 }));
}
async function audit(client: SupabaseClient, actorId: string, organizationId: string, event: string, metadata: Record<string, unknown>) {
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: event, target_table: "meta_catalog", metadata: { organization_id: organizationId, ...metadata } });
}

/** What exists today: the store's products ready for Meta, the catalog and its product sets. Reads only. */
export async function catalogStatus(client: SupabaseClient, organizationId: string) {
  const c = await context(client, organizationId);
  const [products, catalog, available] = await Promise.all([storeProducts(client, organizationId, c.slug), findCatalog(c), isPublicCommerceAvailable(organizationId, client).catch(() => false)]);
  const checked = products.map(p => ({ title: p.product.title, result: catalogItem(p.product, { productUrl: p.url, brand: c.brand }) }));
  const sets = catalog ? await productSets(c, catalog.id) : [];
  return { storeUrl: buildSalesCatalogStoreUrl(c.slug), storeAvailable: available, business: c.business, catalog, sets,
    ready: checked.filter(x => !("skip" in x.result)).length, skipped: checked.filter(x => "skip" in x.result).map(x => ({ title: x.title, reason: (x.result as { skip: string }).skip })).slice(0, 50),
    pixel: Boolean((await pixelConfiguration(client, organizationId).catch(() => null))?.pixel_id) };
}

/** Sends the store's products to the catalog (creating it once) and keeps one product set per category. */
export async function syncCatalog(client: SupabaseClient, organizationId: string, actorId: string) {
  const c = await context(client, organizationId);
  if (!(await isPublicCommerceAvailable(organizationId, client).catch(() => false))) throw Error("A loja da empresa está fechada: abra a loja antes de anunciar os produtos, para os cliques chegarem nela.");
  const products = await storeProducts(client, organizationId, c.slug);
  const items = products.map(p => catalogItem(p.product, { productUrl: p.url, brand: c.brand })).filter((x): x is Exclude<typeof x, { skip: string }> => !("skip" in x));
  if (!items.length) throw Error("Nenhum produto da loja está pronto: cada produto precisa de nome, preço e foto JPG ou PNG.");
  let catalog = await findCatalog(c), created = false;
  if (!catalog) {
    try {
      const made = await adsLeadsGraph(c.ctx, `${c.business}/owned_product_catalogs`, { name: catalogName(c.slug) }, false, "POST");
      catalog = { id: String(made.id), name: catalogName(c.slug), productCount: 0 }; created = true;
    } catch (e) {
      if (e instanceof MetaGraphError && e.definitive) throw e;
      throw Object.assign(Error("A Meta não confirmou o catálogo. Atualize antes de repetir."), { uncertain: true });
    }
    if (!/^\d{5,30}$/.test(catalog.id)) throw Error("A Meta não devolveu o catálogo criado.");
  }
  // Products of the catalog that left the store: marked out of stock, never deleted.
  const existing = await adsLeadsGraph(c.ctx, `${catalog.id}/products`, { fields: "retailer_id", limit: "500" }, false).catch(() => ({ data: [] }));
  const retire = retireRequests((Array.isArray(existing.data) ? existing.data : []).map(r => String(metaRecord(r).retailer_id ?? "")), products.map(p => p.product.id));
  const requests = [...items.map(i => ({ method: "UPDATE", data: i.data })), ...retire];
  const handles: string[] = [], errors: string[] = [];
  for (let i = 0; i < requests.length; i += 1000) {
    const result = await adsLeadsGraph(c.ctx, `${catalog.id}/items_batch`, { item_type: "PRODUCT_ITEM", allow_upsert: "true", requests: JSON.stringify(requests.slice(i, i + 1000)) }, false, "POST");
    if (Array.isArray(result.handles)) handles.push(...result.handles.map(String));
    for (const v of (Array.isArray(result.validation_status) ? result.validation_status : []).map(metaRecord))
      for (const e of (Array.isArray(v.errors) ? v.errors : []).map(metaRecord)) errors.push(`${v.retailer_id ?? ""}: ${String(e.message ?? "")}`.slice(0, 200));
  }
  const sets = await productSets(c, catalog.id);
  const made: string[] = [];
  for (const plan of productSetPlan(products.map(p => p.product.category))) {
    if (sets.some(s => s.name === plan.name)) continue;
    const r = await adsLeadsGraph(c.ctx, `${catalog.id}/product_sets`, { name: plan.name, filter: JSON.stringify(plan.filter) }, false, "POST").catch(() => null);
    if (r?.id) made.push(plan.name);
  }
  await audit(client, actorId, organizationId, "meta_catalog_sync", { business_id: c.business, catalog_id: catalog.id, catalog_created: created, sent: items.length, retired: retire.length, sets_created: made, handles });
  return { ok: true, catalogId: catalog.id, created, sent: items.length, retired: retire.length, setsCreated: made, errors: errors.slice(0, 10) };
}

/**
 * Catalog campaign, created paused: campaign (catalog) › ad set (product set, Brazil, age) › ad (Meta's product
 * template). Published only when the owner chose "Publicar agora" and confirmed the daily amount.
 */
export async function createCatalogCampaign(client: SupabaseClient, organizationId: string, actorId: string, raw: unknown) {
  const input = parseCatalogCampaign(raw);
  const c = await context(client, organizationId), ctx = c.ctx, account = ctx.adAccountId;
  requireMetaScopes(ctx, ["ads_management"]);
  if (c.account.currency !== "BRL" || Number(c.account.account_status) !== 1) throw Error("Use uma conta de anúncios ativa em reais.");
  const catalog = await findCatalog(c);
  if (!catalog) throw Error("Envie os produtos para a Meta primeiro.");
  if (!(await productSets(c, catalog.id)).some(s => s.id === input.productSetId)) throw Error("Este grupo de produtos não é do catálogo da loja.");
  if (!(await isPublicCommerceAvailable(organizationId, client).catch(() => false))) throw Error("A loja da empresa está fechada: abra a loja antes de anunciar.");
  const pixel = await pixelConfiguration(client, organizationId).catch(() => null);
  const pixelId = pixel?.pixel_id ? String(pixel.pixel_id) : null;
  const cents = parseDailyBudget(input.dailyBudget, 100000);
  const made: Record<string, string> = {};
  async function write(path: string, args: Record<string, string>) {
    try {
      const r = await adsLeadsGraph(ctx, `${account}/${path}`, args, false, "POST");
      const id = String(r.id ?? "");
      if (!/^\d{5,30}$/.test(id)) throw Error("A Meta não devolveu o item criado.");
      return id;
    } catch (e) {
      const done = Object.keys(made).length ? ` Já ficaram criados (pausados, sem gastar): ${Object.entries(made).map(([k, v]) => `${k} ${v}`).join(", ")}.` : "";
      if (e instanceof MetaGraphError && e.definitive) throw new MetaGraphError(e.message + done, true);
      throw Object.assign(Error("Resposta incerta da Meta. Confira a conta de anúncios antes de repetir." + done), { uncertain: true });
    }
  }
  const campaignArgs = { name: input.name, status: "PAUSED", special_ad_categories: "[]", is_adset_budget_sharing_enabled: "false", promoted_object: JSON.stringify({ product_catalog_id: catalog.id }) };
  let objective = "OUTCOME_SALES";
  try { made.campanha = await write("campaigns", { ...campaignArgs, objective }); }
  catch (e) {
    // Older accounts still name the catalog objective PRODUCT_CATALOG_SALES.
    if (!(e instanceof MetaGraphError && e.definitive)) throw e;
    objective = "PRODUCT_CATALOG_SALES";
    made.campanha = await write("campaigns", { ...campaignArgs, objective });
  }
  await recordCampaign(client, organizationId, { campaign_id: made.campanha, ad_account_id: account, name: input.name, destination: "WEBSITE", objective, created_by: "panel" });
  made.conjunto = await write("adsets", { name: `${input.name} · Produtos`.slice(0, 150), campaign_id: made.campanha, status: "PAUSED", daily_budget: String(cents),
    billing_event: "IMPRESSIONS", bid_strategy: "LOWEST_COST_WITHOUT_CAP", optimization_goal: pixelId ? "OFFSITE_CONVERSIONS" : "LINK_CLICKS",
    promoted_object: JSON.stringify({ product_set_id: input.productSetId, ...(pixelId ? { pixel_id: pixelId, custom_event_type: "PURCHASE" } : {}) }),
    targeting: JSON.stringify(buildTargeting({ countries: ["BR"] }, { ageMin: input.ageMin, ageMax: input.ageMax }, false)) });
  const storeUrl = buildSalesCatalogStoreUrl(c.slug);
  const creative = await write("adcreatives", { name: `${input.name} · Catálogo`.slice(0, 150), product_set_id: input.productSetId, url_tags: AD_URL_TAGS,
    object_story_spec: JSON.stringify({ page_id: ctx.pageId, ...(ctx.instagramId ? { instagram_user_id: ctx.instagramId } : {}),
      template_data: { message: input.message, name: input.headline, description: input.description, link: storeUrl, call_to_action: { type: "SHOP_NOW" }, multi_share_end_card: false } }) });
  made.criativo = creative;
  made.anúncio = await write("ads", { name: `${input.name} · Catálogo`.slice(0, 150), adset_id: made.conjunto, creative: JSON.stringify({ creative_id: creative }), status: "PAUSED" });
  await audit(client, actorId, organizationId, "meta_catalog_campaign", { ad_account_id: account, catalog_id: catalog.id, product_set_id: input.productSetId, campaign_id: made.campanha, objective, daily_minor: cents, optimization: pixelId ? "purchase" : "link_clicks" });
  if (!input.publish) return { ok: true, campaignId: made.campanha, published: false, message: "Rascunho salvo: a campanha de catálogo está pausada, sem gastar. Publique quando quiser na aba Campanhas." };
  const published = await createAdPart(client, organizationId, "publish_campaign", { campaign_id: made.campanha, confirmed: true, approved_daily_brl: input.dailyBudget }, 100000, { source: "panel" });
  return { ok: true, campaignId: made.campanha, published: true, message: String(metaRecord(published).message ?? "Publicada.") };
}
