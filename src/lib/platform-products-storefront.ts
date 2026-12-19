import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeCurrencyAmount } from "@/lib/sales-catalog/mercado-pago";

import type { StorefrontProduct } from "@/lib/platform-products-storefront-shared";
export { storefrontPurchaseHref, type StorefrontProduct } from "@/lib/platform-products-storefront-shared";

type Row = { id: string; name: string; short_description: string | null; price: string | null; offer: Record<string, unknown> | null;
  billing_cycle: string | null; media: unknown; metadata: Record<string, unknown> | null; marketplace_status: string };

function cover(media: unknown) {
  const list = Array.isArray(media) ? media as Array<Record<string, unknown>> : [];
  const image = list.find(m => m?.kind === "image" || String(m?.content_type ?? m?.contentType ?? "").startsWith("image/"));
  const url = image?.storage_url ?? image?.storageUrl;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}

/**
 * Products ConnectyHub sells to its users ("Vender aos usuários" and visible).
 * Credits, balances and services carry a product_kind and are sold in their own screens.
 * Affiliation products are listed in Afiliados, never here.
 */
export async function listStorefrontProducts(client: SupabaseClient, limit = 60): Promise<StorefrontProduct[]> {
  const { data, error } = await client.from("platform_products")
    .select("id,name,short_description,price,offer,billing_cycle,media,metadata,marketplace_status")
    .eq("status", "active").eq("owner_type", "connectyhub").eq("sales_channel_type", "direct")
    .neq("marketplace_status", "hidden").order("updated_at", { ascending: false }).limit(limit);
  if (error) throw new Error("Não foi possível consultar os produtos ConnectyHub.");
  return ((data ?? []) as Row[]).filter(p => !p.metadata?.product_kind).map(p => ({
    id: p.id, name: p.name, description: p.short_description,
    price: normalizeCurrencyAmount(String(p.offer?.sale_price ?? p.offer?.salePrice ?? p.price ?? "")) ?? 0,
    recurring: p.billing_cycle === "recurring", featured: p.marketplace_status === "featured", image: cover(p.media),
  })).sort((a, b) => Number(b.featured) - Number(a.featured));
}
