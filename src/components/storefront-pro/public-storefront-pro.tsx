"use client";

import { useMemo } from "react";
import type { PublicStorefrontProduct, PublicStorefrontTrackingParams } from "@/components/checkout/public-storefront";
import { toStorefrontProProduct } from "@/lib/storefront-pro/live";
import type { StorefrontProConfig } from "@/lib/storefront-pro/types";
import { StorefrontPro } from "./storefront-pro";

// Loja pública com o visual da Vitrine Pro (ativado pela empresa no editor).

export function PublicStorefrontPro({
  config,
  tableHref,
  products,
  storeSlug,
  tracking,
  initialHref = null,
}: {
  config: StorefrontProConfig;
  tableHref?: string | null;
  products: PublicStorefrontProduct[];
  storeSlug: string;
  tracking: PublicStorefrontTrackingParams;
  /** Página inicial dentro da loja ("/loja", "/checkout", "/busca/termo"). */
  initialHref?: string | null;
}) {
  const proProducts = useMemo(() => products.map(toStorefrontProProduct), [products]);
  const live = useMemo(() => ({ organizationId: tracking.organizationId, storeSlug, tracking, tableHref }), [tracking, storeSlug, tableHref]);
  const navRequest = useMemo(() => (initialHref ? { href: initialHref, key: 1 } : null), [initialHref]);
  return <StorefrontPro config={config} products={proProducts} rawProducts={products} live={live} navRequest={navRequest} />;
}
