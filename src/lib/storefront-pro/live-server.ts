import "server-only";

import type { PublicStorefrontProduct } from "@/components/checkout/public-storefront";
import { loadPublicStorefrontOrganization, loadPublicStorefrontPageData } from "@/lib/sales-catalog/public-storefront-loader";
import { liveDefaultStorefrontProConfig, toStorefrontProProduct, type StoreDeliveryFlags } from "./live";

// Dados reais da loja para o editor do painel (prévia com os produtos do cliente).

export function whatsappDigits(href: string | null | undefined) {
  if (!href) return "";
  const match = href.match(/wa\.me\/(\d{8,15})/);
  return match?.[1] ?? "";
}

/** Modelo inicial da Vitrine Pro a partir dos dados públicos da loja (sem nova consulta). */
export function liveConfigFromPageData(data: { products: PublicStorefrontProduct[]; branding: { displayName: string; logoUrl: string | null; whatsappHref?: string | null }; storefront?: { primaryColor: string | null } | null; delivery?: StoreDeliveryFlags | null; organizationCreatedAt?: string | null }) {
  return liveDefaultStorefrontProConfig({
    storeName: data.branding.displayName,
    products: data.products.map(toStorefrontProProduct),
    whatsappPhone: whatsappDigits(data.branding.whatsappHref),
    logoUrl: data.branding.logoUrl,
    primaryColor: data.storefront?.primaryColor ?? null,
    delivery: data.delivery ?? null,
    createdAt: data.organizationCreatedAt ?? null,
  });
}

export async function loadStorefrontProEditorData(input: { organizationId: string; storeName: string }) {
  const data = await loadPublicStorefrontPageData({ storeSlug: input.organizationId }).catch(() => null);
  if (!data || "unavailable" in data) {
    const organization = await loadPublicStorefrontOrganization(input.organizationId).catch(() => null);
    return { storeSlug: null, products: [], initialConfig: liveDefaultStorefrontProConfig({ storeName: input.storeName, products: [], createdAt: organization?.created_at ?? null }) };
  }
  const products = data.products.map(toStorefrontProProduct);
  return {
    storeSlug: data.storeSlug,
    products,
    initialConfig: liveConfigFromPageData(data),
  };
}
