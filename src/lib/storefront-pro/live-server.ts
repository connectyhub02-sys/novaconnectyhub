import "server-only";

import { loadPublicStorefrontPageData } from "@/lib/sales-catalog/public-storefront-loader";
import { liveDefaultStorefrontProConfig, toStorefrontProProduct } from "./live";

// Dados reais da loja para o editor do painel (prévia com os produtos do cliente).

export function whatsappDigits(href: string | null | undefined) {
  if (!href) return "";
  const match = href.match(/wa\.me\/(\d{8,15})/);
  return match?.[1] ?? "";
}

export async function loadStorefrontProEditorData(input: { organizationId: string; storeName: string }) {
  const data = await loadPublicStorefrontPageData({ storeSlug: input.organizationId }).catch(() => null);
  if (!data || "unavailable" in data) {
    return { storeSlug: null, products: [], initialConfig: liveDefaultStorefrontProConfig({ storeName: input.storeName, products: [] }) };
  }
  const products = data.products.map(toStorefrontProProduct);
  return {
    storeSlug: data.storeSlug,
    products,
    initialConfig: liveDefaultStorefrontProConfig({
      storeName: data.branding.displayName || input.storeName,
      products,
      whatsappPhone: whatsappDigits(data.branding.whatsappHref),
      logoUrl: data.branding.logoUrl,
    }),
  };
}
