import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { attachSalesCatalogSkus, mapSalesCatalogItem } from "@/lib/client-os/sales-catalog";
import { mapPlatformProductRow, PLATFORM_PRODUCT_SELECT, type PlatformProduct, type PlatformProductRow } from "@/lib/platform-products";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";

type Shared = Pick<ClientSalesCatalogItem, "attributes" | "skus" | "offer" | "inventory" | "fulfillment" | "shipping" | "price" | "category" | "highlightLabel" | "billingCycle" | "billingInterval">;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
/** The parts that the two product screens fill in the same way. */
const shared = (p: Shared) => ({
  category: p.category, highlightLabel: p.highlightLabel, price: p.price, billingCycle: p.billingCycle, billingInterval: p.billingInterval,
  attributes: p.attributes, skus: p.skus,
  salePrice: p.offer.salePrice, saleStartsAt: p.offer.saleStartsAt, saleEndsAt: p.offer.saleEndsAt, couponCode: p.offer.couponCode, couponDescription: p.offer.couponDescription,
  callToAction: p.offer.callToAction, offerNotes: p.offer.notes,
  inventoryStatus: p.inventory.status, stockQuantity: p.inventory.quantity, lowStockThreshold: p.inventory.lowStockThreshold, allowBackorder: p.inventory.allowBackorder, inventoryNotes: p.inventory.notes,
  fulfillmentMode: p.fulfillment.mode, agendaResourceId: p.fulfillment.agendaResourceId, schedulingRequired: p.fulfillment.schedulingRequired, serviceDuration: p.fulfillment.serviceDuration,
  deliveryInstructions: p.fulfillment.deliveryInstructions, accessInstructions: p.fulfillment.accessInstructions,
  weightGrams: p.shipping.weightGrams, lengthCm: p.shipping.dimensions.lengthCm, widthCm: p.shipping.dimensions.widthCm, heightCm: p.shipping.dimensions.heightCm,
  shippingProfile: p.shipping.profile, shippingNotes: p.shipping.notes,
});
export const platformProductFields = (p: PlatformProduct) => ({
  ...shared(p), name: p.name, productCode: p.productCode, slug: p.slug, shortDescription: p.shortDescription, commercialDescription: p.commercialDescription, currency: p.currency,
  status: p.status, marketplaceStatus: p.marketplaceStatus, ownerType: p.ownerType, salesChannelType: p.salesChannelType, revenueOwnerType: p.revenueOwnerType,
  commissionPolicyType: p.commissionPolicyType, payoutTargetType: p.payoutTargetType, commissionPercentage: p.commissionPercentage, commissionBase: p.commissionBase,
  commissionReleaseDays: p.commissionReleaseDays, recurringCommissionMonths: p.recurringCommissionMonths, refundWindowDays: p.refundWindowDays,
  agentTag: p.agentTag, agentPrompt: p.agentPrompt, salesNotes: p.salesNotes,
});
export const catalogItemFields = (i: ClientSalesCatalogItem) => ({
  ...shared(i), title: i.title, description: i.description, currency: "BRL", storeFeatured: i.storeFeatured, storeFeaturedRank: i.storeFeaturedRank,
  salesDestination: i.salesDestination, productUrl: i.productUrl, returnAfterDays: i.returnAfterDays, returnRepeat: i.returnRepeat === true, externalButtonLabel: i.externalLinkButtonLabel ?? i.title,
  pageFullDescription: i.pageContent.fullDescription, pageUsage: i.pageContent.usage, pageShippingInfo: i.pageContent.shippingInfo, pageFaq: i.pageContent.faq,
  pageImportantNotice: i.pageContent.importantNotice, pageQuickDetails: i.pageContent.quickDetails, status: i.status === "archived" ? "draft" : i.status,
});
export async function readPlatformProduct(client: SupabaseClient, id: string) {
  const r = await client.from("platform_products").select(PLATFORM_PRODUCT_SELECT).eq("id", id).maybeSingle<PlatformProductRow>();
  if (r.error || !r.data) throw Error("Não achei esse produto da ConnectyHub.");
  return mapPlatformProductRow(r.data);
}
export async function readCatalogItem(client: SupabaseClient, company: string, id: string) {
  const r = await client.from("intelligence_memory").select("id, organization_id, title, content, metadata, created_at, updated_at")
    .eq("id", id).eq("scope", "organization").eq("organization_id", company).eq("memory_type", "sales_catalog_item").maybeSingle();
  if (r.error || !r.data) throw Error("Não achei esse produto no catálogo.");
  // Without the variations the save would erase them, so a failure here stops everything.
  return (await attachSalesCatalogSkus(client, [mapSalesCatalogItem(r.data as never)], { strict: true }))[0];
}
/** What the form starts with when an existing product is changed. New products start empty. */
export async function productForm(client: SupabaseClient, route: string, body: Record<string, unknown>, company?: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  if (route === "/api/admin/platform-products" && uuid.test(String(body.productId))) return platformProductFields(await readPlatformProduct(client, String(body.productId)));
  if (route === "/api/dashboard/sales-catalog" && uuid.test(String(body.itemId))) return catalogItemFields(await readCatalogItem(client, String(body.companyId ?? company), String(body.itemId)));
  // The text and the files of a digital product live together: sending a file must not clear the text.
  const content = route === "/api/admin/platform-products/[productId]/content" && uuid.test(String(params.productId))
    ? await client.from("platform_product_contents").select("body").eq("product_id", String(params.productId)).maybeSingle() : null;
  if (content?.error) throw Error("Não consegui ler o conteúdo atual do produto.");
  return content?.data ? { body: content.data.body } : {};
}
