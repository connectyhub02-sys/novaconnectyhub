"use client";

import { useCallback, useMemo, type SetStateAction } from "react";
import type { PublicStorefrontCartLine, PublicStorefrontProduct } from "@/components/checkout/public-storefront";
import { useCommerceAgentCart } from "@/lib/commerce-agent/web-actions-client";
import { useStore } from "./store-state";

/** Deixa o agente de vendas (WhatsApp/site) adicionar itens e abrir o carrinho da Vitrine Pro. */
export function LiveAgentCartBridge({ rawProducts }: { rawProducts: PublicStorefrontProduct[] }) {
  const { live, cart, replaceCart, products, setCartOpen, cartReady } = useStore();
  const rawById = useMemo(() => new Map(rawProducts.map((p) => [p.id, p])), [rawProducts]);
  const rawCart = useMemo<PublicStorefrontCartLine[]>(
    () => cart.flatMap((line) => {
      const product = rawById.get(line.product.id);
      return product ? [{ product, quantity: line.quantity, ...(line.foodUnits ? { foodUnits: line.foodUnits } : {}) }] : [];
    }),
    [cart, rawById],
  );
  const setRawCart = useCallback((next: SetStateAction<PublicStorefrontCartLine[]>) => {
    const lines = typeof next === "function" ? next(rawCart) : next;
    replaceCart(lines.flatMap((line) => {
      const product = products.get(line.product.id);
      return product ? [{ product, quantity: line.quantity, ...(line.foodUnits ? { foodUnits: line.foodUnits } : {}) }] : [];
    }));
  }, [rawCart, replaceCart, products]);
  const setOpen = useCallback((next: SetStateAction<boolean>) => setCartOpen(typeof next === "function" ? next(false) : next), [setCartOpen]);

  useCommerceAgentCart({
    organizationId: live?.organizationId ?? "",
    products: rawProducts,
    cart: rawCart,
    setCart: setRawCart,
    setCartOpen: setOpen,
    ready: Boolean(live) && cartReady,
  });
  return null;
}
