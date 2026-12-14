import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listOrganizationSalesCatalog } from "@/lib/client-os/sales-catalog";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import { sendStorePushToLead } from "@/lib/push/web-push";

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : null);
const paidStatuses = ["paid", "in_preparation", "shipped", "delivered"];
/** A customer gets at most one promotion notice from the same store every 3 days. */
export const promotionPacingDays = 3;
const maxPerSend = 500;

export type PromotionSegment = "bought" | "viewed" | "everyone";
export type PromotionAudience = {
  bought: number;
  viewed: number;
  everyone: number;
  /** Customers who bought or looked at it but did not accept the store's notices: only the official WhatsApp reaches them. */
  whatsappOnly: number;
};
export type PromotionSuggestion = {
  id: string;
  productId: string;
  productTitle: string;
  salePrice: string | null;
  status: "suggested" | "sent" | "dismissed";
  audience: PromotionAudience;
  sentCount: number;
  sentAt: string | null;
};

/** The product's current sale (offer price in its window, or a SKU on sale), as a stable signature. */
export function activePromotion(item: ClientSalesCatalogItem, now = Date.now()) {
  if (item.status !== "active") return null;
  const starts = item.offer?.saleStartsAt ? Date.parse(item.offer.saleStartsAt) : -Infinity;
  const ends = item.offer?.saleEndsAt ? Date.parse(item.offer.saleEndsAt) : Infinity;
  const offerActive = Boolean(item.offer?.salePrice) && starts <= now && ends >= now;
  const skuSales = (item.skus ?? []).filter(sku => sku.status === "active" && sku.salePrice && sku.salePrice !== sku.price).map(sku => `${sku.id}:${sku.salePrice}`);
  if (!offerActive && !skuSales.length) return null;
  const salePrice = offerActive ? item.offer.salePrice : (item.skus ?? []).find(sku => sku.status === "active" && sku.salePrice)?.salePrice ?? null;
  const signature = createHash("sha256").update(JSON.stringify([
    offerActive ? [item.offer.salePrice, item.offer.saleStartsAt, item.offer.saleEndsAt, item.offer.couponCode] : null, skuSales.sort(),
  ])).digest("hex").slice(0, 24);
  return { signature, salePrice, couponCode: offerActive ? item.offer.couponCode : null, callToAction: offerActive ? item.offer.callToAction : null };
}

/** Ties browsers that accepted the store's notices before the store knew who they were. */
async function linkConsentsInBulk(client: SupabaseClient, organizationId: string) {
  const { data: pending } = await client.from("store_push_consents").select("id,visitor_cookie_id")
    .eq("organization_id", organizationId).is("lead_id", null).is("unsubscribed_at", null).limit(500);
  const visitors = [...new Set((pending ?? []).map(row => row.visitor_cookie_id as string))];
  if (!visitors.length) return;
  const { data: identities } = await client.from("lead_web_identities").select("identity_value,lead_id")
    .eq("organization_id", organizationId).eq("identity_type", "visitor_cookie").in("identity_value", visitors).not("lead_id", "is", null);
  const leadByVisitor = new Map((identities ?? []).map(row => [row.identity_value as string, row.lead_id as string]));
  for (const row of pending ?? []) {
    const leadId = leadByVisitor.get(row.visitor_cookie_id as string);
    if (leadId) await client.from("store_push_consents").update({ lead_id: leadId }).eq("id", row.id).is("lead_id", null);
  }
}

/** Who to tell about a product on sale, from this store's own customers only. */
export async function buildPromotionAudience(client: SupabaseClient, organizationId: string, productId: string, now = new Date()) {
  await linkConsentsInBulk(client, organizationId).catch(() => undefined);
  const since = new Date(now.getTime() - 180 * 86400000).toISOString();
  const { data: items } = await client.from("sales_catalog_order_items").select("order_id")
    .eq("organization_id", organizationId).eq("catalog_item_id", productId).gte("created_at", since).limit(2000);
  const orderIds = [...new Set((items ?? []).map(row => row.order_id as string))];
  const bought = new Set<string>();
  for (let index = 0; index < orderIds.length; index += 200) {
    const { data: orders } = await client.from("sales_catalog_orders").select("lead_id,status")
      .eq("organization_id", organizationId).in("id", orderIds.slice(index, index + 200));
    for (const order of orders ?? []) if (order.lead_id && paidStatuses.includes(order.status as string)) bought.add(order.lead_id as string);
  }
  const { data: sessions } = await client.from("commerce_sessions").select("lead_id,metadata")
    .eq("organization_id", organizationId).not("lead_id", "is", null)
    .gte("last_seen_at", new Date(now.getTime() - 30 * 86400000).toISOString()).limit(3000);
  const viewed = new Set<string>();
  for (const session of sessions ?? []) {
    const metadata = record(session.metadata);
    const seen = [metadata?.catalog_item_id, metadata?.product_id, metadata?.latest_product_id, metadata?.previous_product_id].map(text);
    if (seen.includes(productId) && !bought.has(session.lead_id as string)) viewed.add(session.lead_id as string);
  }
  const { data: consents } = await client.from("store_push_consents").select("lead_id")
    .eq("organization_id", organizationId).not("lead_id", "is", null).is("unsubscribed_at", null).limit(5000);
  const withPush = new Set((consents ?? []).map(row => row.lead_id as string));
  const leads = {
    bought: [...bought].filter(lead => withPush.has(lead)),
    viewed: [...viewed].filter(lead => withPush.has(lead)),
    everyone: [...withPush].filter(lead => !bought.has(lead) && !viewed.has(lead)),
  };
  const audience: PromotionAudience = {
    bought: leads.bought.length,
    viewed: leads.viewed.length,
    everyone: leads.everyone.length,
    whatsappOnly: [...bought, ...viewed].filter(lead => !withPush.has(lead)).length,
  };
  return { audience, leads };
}

/** Products now on sale become suggestions; their audience is refreshed each time the panel opens. */
export async function listPromotionSuggestions(client: SupabaseClient, organizationId: string, now = new Date()): Promise<PromotionSuggestion[]> {
  const catalog = await listOrganizationSalesCatalog(client, organizationId, 150).catch(() => [] as ClientSalesCatalogItem[]);
  for (const item of catalog) {
    const promotion = activePromotion(item, now.getTime());
    if (!promotion) continue;
    const { data: existing } = await client.from("store_promotion_announcements").select("id,status")
      .eq("organization_id", organizationId).eq("product_id", item.id).eq("offer_signature", promotion.signature).maybeSingle();
    if (existing && existing.status !== "suggested") continue;
    const { audience } = await buildPromotionAudience(client, organizationId, item.id, now);
    await client.from("store_promotion_announcements").upsert({
      organization_id: organizationId, product_id: item.id, offer_signature: promotion.signature,
      product_title: item.title, sale_price: promotion.salePrice, audience,
    }, { onConflict: "organization_id,product_id,offer_signature" });
  }
  const { data } = await client.from("store_promotion_announcements")
    .select("id,product_id,product_title,sale_price,status,audience,sent_count,sent_at")
    .eq("organization_id", organizationId).in("status", ["suggested", "sent"])
    .gte("created_at", new Date(now.getTime() - 30 * 86400000).toISOString())
    .order("created_at", { ascending: false }).limit(10);
  return (data ?? []).map(row => ({
    id: row.id as string, productId: row.product_id as string, productTitle: row.product_title as string,
    salePrice: (row.sale_price as string | null) ?? null, status: row.status as PromotionSuggestion["status"],
    audience: { bought: 0, viewed: 0, everyone: 0, whatsappOnly: 0, ...(record(row.audience) ?? {}) } as PromotionAudience,
    sentCount: Number(row.sent_count ?? 0), sentAt: (row.sent_at as string | null) ?? null,
  }));
}

export function promotionMessage(input: { segment: PromotionSegment; storeName: string; firstName: string | null; productTitle: string; salePrice: string | null; couponCode: string | null; callToAction: string | null }) {
  const hi = input.firstName ? `${input.firstName}, ` : "";
  const price = input.salePrice ? ` por ${input.salePrice}` : "";
  const coupon = input.couponCode ? ` com o cupom ${input.couponCode}` : "";
  const cta = input.callToAction ?? "Toque para aproveitar.";
  if (input.segment === "bought") return `${hi}sabe ${input.productTitle}, que você já pediu? Está em promoção${price}${coupon}! ${cta}`;
  if (input.segment === "viewed") return `${hi}${input.productTitle}, que você olhou, entrou em promoção${price}${coupon}. ${cta}`;
  return `${hi}promoção na ${input.storeName}: ${input.productTitle}${price}${coupon}. ${cta}`;
}

/** The owner chose to tell the customers: one notice per customer, respecting the 3-day pacing. */
export async function sendPromotionAnnouncement(client: SupabaseClient, input: { organizationId: string; announcementId: string; segments: PromotionSegment[]; actorId: string; now?: Date }) {
  const now = input.now ?? new Date();
  const segments = input.segments.filter((segment): segment is PromotionSegment => ["bought", "viewed", "everyone"].includes(segment));
  if (!segments.length) throw new Error("Escolha para quem avisar.");
  const { data: announcement } = await client.from("store_promotion_announcements").select("*")
    .eq("organization_id", input.organizationId).eq("id", input.announcementId).maybeSingle();
  if (!announcement) throw new Error("Promoção não encontrada.");
  if (announcement.status !== "suggested") throw new Error("Esta promoção já foi avisada.");
  const catalog = await listOrganizationSalesCatalog(client, input.organizationId, 150);
  const item = catalog.find(product => product.id === announcement.product_id);
  const promotion = item ? activePromotion(item, now.getTime()) : null;
  if (!item || !promotion || promotion.signature !== announcement.offer_signature) throw new Error("A promoção mudou ou acabou. Atualize a página.");
  // Claim before sending so a double click never sends twice.
  const { data: claimed } = await client.from("store_promotion_announcements").update({ status: "sent", segments, sent_by: input.actorId, sent_at: now.toISOString() })
    .eq("id", announcement.id).eq("status", "suggested").select("id").maybeSingle();
  if (!claimed) throw new Error("Esta promoção já foi avisada.");

  const { data: organization } = await client.from("organizations").select("name,slug,metadata").eq("id", input.organizationId).maybeSingle();
  const orgMetadata = record(organization?.metadata) ?? {};
  const storeName = text(orgMetadata.public_display_name) ?? text(organization?.name) ?? "Loja";
  const url = `/loja/${encodeURIComponent(text(organization?.slug) ?? input.organizationId)}/produto/${encodeURIComponent(item.id)}?utm_source=push&utm_medium=promotion`;
  const { leads } = await buildPromotionAudience(client, input.organizationId, item.id, now);
  const recent = new Date(now.getTime() - promotionPacingDays * 86400000).toISOString();
  let sent = 0, failed = 0, paced = 0;
  const done = new Set<string>();
  for (const segment of segments) {
    for (const leadId of leads[segment]) {
      if (done.has(leadId) || sent + failed >= maxPerSend) continue;
      done.add(leadId);
      const { data: lastNotice } = await client.from("store_push_consents").select("id").eq("organization_id", input.organizationId)
        .eq("lead_id", leadId).gte("last_sent_at", recent).limit(1);
      if (lastNotice?.length) { paced += 1; continue; }
      const { data: lead } = await client.from("leads").select("display_name,status,metadata").eq("organization_id", input.organizationId).eq("id", leadId).maybeSingle();
      const leadMetadata = record(lead?.metadata) ?? {};
      if (!lead || lead.status === "archived" || record(leadMetadata.opt_out)?.requested_at) continue;
      const result = await sendStorePushToLead({ client, organizationId: input.organizationId, leadId, message: {
        title: storeName,
        body: promotionMessage({ segment, storeName, firstName: text(lead.display_name)?.split(/\s+/)[0] ?? null, productTitle: item.title,
          salePrice: promotion.salePrice, couponCode: promotion.couponCode, callToAction: promotion.callToAction }),
        url, icon: text(orgMetadata.brand_logo_url), tag: `promo-${announcement.id.slice(0, 8)}`,
      } });
      sent += result.sent ? 1 : 0;
      failed += result.sent ? 0 : 1;
    }
  }
  await client.from("store_promotion_announcements").update({ sent_count: sent, failed_count: failed }).eq("id", announcement.id);
  return { sent, failed, paced };
}

export async function dismissPromotionAnnouncement(client: SupabaseClient, organizationId: string, announcementId: string) {
  const { data } = await client.from("store_promotion_announcements").update({ status: "dismissed" })
    .eq("organization_id", organizationId).eq("id", announcementId).eq("status", "suggested").select("id").maybeSingle();
  if (!data) throw new Error("Esta promoção já mudou. Atualize a página.");
  return { dismissed: true };
}
