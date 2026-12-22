"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PublicStorefrontTrackingParams } from "@/components/checkout/public-storefront";
import { foodLineQuote, foodUnitSummary, readFoodUnitSelections, type FoodUnitSelection } from "@/lib/sales-catalog/food-composition";
import type { StorefrontProProduct } from "@/lib/storefront-pro/types";

// Estado da loja na demonstração: carrinho, favoritos, vistos recentemente e
// aviso de "adicionado". Na versão real o carrinho usa o checkout existente.

/** foodUnits: uma montagem por unidade (pizza, lanche, combo), no mesmo formato do checkout. */
export type StoreCartLine = { product: StorefrontProProduct; quantity: number; foodUnits?: FoodUnitSelection[] };
type CartLine = StoreCartLine;

const isFood = (product: StorefrontProProduct) => Boolean(product.foodComposition?.enabled);

/** Valor da linha: preço × quantidade, ou o valor calculado das montagens. */
export function cartLineCents(line: StoreCartLine) {
  if (!isFood(line.product)) return line.product.priceCents * line.quantity;
  return foodLineQuote({ foodComposition: line.product.foodComposition ?? undefined, priceCents: null }, line.quantity, line.foodUnits).totalCents ?? 0;
}

/** Resumo de cada unidade montada ("Grande, meia Calabresa e meia Mussarela, borda recheada — R$ 59,90"). */
export function cartLineSummary(line: StoreCartLine): string[] {
  if (!isFood(line.product)) return [];
  const quote = foodLineQuote({ foodComposition: line.product.foodComposition ?? undefined, priceCents: null }, line.quantity, line.foodUnits);
  return quote.snapshot?.units.map((unit, index) => foodUnitSummary(unit, index, line.product.foodComposition?.groups).replace(/^\d+\.\s*/, "")) ?? [];
}

/** Loja real: carrinho salvo no navegador e pedido criado no checkout da ConnectyHub. */
export type StoreLiveOptions = {
  tableHref?: string | null;
  organizationId: string;
  storeSlug: string;
  tracking: PublicStorefrontTrackingParams;
  /** Prévia do editor: não salva o carrinho nem envia pedido. */
  preview?: boolean;
};

const MAX_LINE_QUANTITY = 20;
export type StoreView = "store" | "catalog" | "product" | "checkout" | "page";
export type CatalogPreset = { category?: string | null; brand?: string | null; onSale?: boolean; query?: string | null };

type StoreState = {
  products: Map<string, StorefrontProProduct>;
  cart: CartLine[];
  cartCount: number;
  cartTotalCents: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: StorefrontProProduct, options?: { silent?: boolean; quantity?: number }) => void;
  /** Montagem de comida: produto aberto no montador (null = fechado). */
  composerProductId: string | null;
  openComposer: (productId: string) => void;
  closeComposer: () => void;
  /** Adiciona uma unidade montada ao carrinho. */
  addFoodUnit: (product: StorefrontProProduct, unit: FoodUnitSelection) => void;
  clearCart: () => void;
  view: StoreView;
  setView: (view: StoreView) => void;
  productId: string | null;
  openProduct: (productId: string) => void;
  catalogPreset: CatalogPreset & { key: number };
  openCatalog: (preset?: CatalogPreset) => void;
  pageSlug: string | null;
  openPage: (slug: string) => void;
  /** Abre um link da loja ("/loja", "/categoria/X", "/pagina/slug", https://…). */
  navigate: (href: string) => void;
  /** No editor do painel: clique em "Editar" numa parte da loja. */
  onEdit: ((target: string) => void) | null;
  setQuantity: (productId: string, quantity: number) => void;
  wishlist: Set<string>;
  toggleWishlist: (productId: string) => void;
  recentlyViewed: string[];
  markViewed: (productId: string) => void;
  toast: { id: number; product: StorefrontProProduct } | null;
  dismissToast: () => void;
  live: StoreLiveOptions | null;
  cartReady: boolean;
  replaceCart: (lines: CartLine[]) => void;
};

const StoreContext = createContext<StoreState | null>(null);

export function StoreProvider({ products, children, onEdit = null, live = null }: { products: StorefrontProProduct[]; children: ReactNode; onEdit?: ((target: string) => void) | null; live?: StoreLiveOptions | null }) {
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(live ? [] : ["p2", "p12", "p7"]);
  const storageKey = live && !live.preview ? `connecty-store-cart:${live.organizationId}` : null;
  const [cartReady, setCartReady] = useState(!storageKey);

  // Loja real: lê o carrinho no mesmo formato usado pelas outras páginas da loja.
  useEffect(() => {
    if (!storageKey) return;
    const timer = window.setTimeout(() => {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]") as Array<{ productId?: string; quantity?: number; foodUnits?: unknown }>;
        const lines = (Array.isArray(parsed) ? parsed : [])
          .map((line) => {
            const product = line.productId ? productMap.get(line.productId) : undefined;
            if (!product || product.purchaseUrl) return null;
            const quantity = Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.floor(Number(line.quantity) || 1)));
            if (isFood(product)) {
              // Mantém as montagens feitas em qualquer página da loja; descarta só o que ficou incompleto.
              const foodUnits = readFoodUnitSelections(line.foodUnits).slice(0, quantity);
              if (!foodUnits.length) return null;
              const next = { product, quantity: foodUnits.length, foodUnits };
              return foodLineQuote({ foodComposition: product.foodComposition ?? undefined, priceCents: null }, next.quantity, foodUnits).error ? null : next;
            }
            if (line.foodUnits) return null;
            return { product, quantity };
          })
          .filter((line): line is CartLine => Boolean(line));
        setCart(lines);
      } catch {
        window.localStorage.removeItem(storageKey);
      } finally {
        setCartReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey, productMap]);

  useEffect(() => {
    if (!storageKey || !cartReady) return;
    window.localStorage.setItem(storageKey, JSON.stringify(cart.map((line) => ({ productId: line.product.id, quantity: line.quantity, ...(line.foodUnits ? { foodUnits: line.foodUnits } : {}) }))));
  }, [cart, cartReady, storageKey]);
  const [toast, setToast] = useState<StoreState["toast"]>(null);
  const toastTimer = useRef<number | null>(null);

  const [view, setViewState] = useState<StoreView>("store");
  const [productId, setProductId] = useState<string | null>(null);
  const setView = useCallback((next: StoreView) => {
    setViewState(next);
    setCartOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const [catalogPreset, setCatalogPreset] = useState<CatalogPreset & { key: number }>({ key: 0 });
  const openCatalog = useCallback((preset?: CatalogPreset) => {
    setCatalogPreset({ ...(preset ?? {}), key: Date.now() });
    setViewState("catalog");
    setCartOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const [pageSlug, setPageSlug] = useState<string | null>(null);
  const openPage = useCallback((slug: string) => {
    setPageSlug(slug);
    setViewState("page");
    setCartOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const openProduct = useCallback((id: string) => {
    setProductId(id);
    setRecentlyViewed((current) => [id, ...current.filter((x) => x !== id)].slice(0, 6));
    setViewState("product");
    setCartOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const [composerProductId, setComposerProductId] = useState<string | null>(null);
  const openComposer = useCallback((id: string) => {
    setCartOpen(false);
    setComposerProductId(id);
  }, []);
  const closeComposer = useCallback(() => setComposerProductId(null), []);

  const showToast = useCallback((product: StorefrontProProduct) => {
    setToast({ id: Date.now(), product });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const addFoodUnit = useCallback((product: StorefrontProProduct, unit: FoodUnitSelection) => {
    setCart((lines) => {
      const existing = lines.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= MAX_LINE_QUANTITY) return lines;
        const foodUnits = [...(existing.foodUnits ?? []), unit];
        return lines.map((l) => (l.product.id === product.id ? { ...l, quantity: foodUnits.length, foodUnits } : l));
      }
      return [...lines, { product, quantity: 1, foodUnits: [unit] }];
    });
    setComposerProductId(null);
    showToast(product);
  }, [showToast]);

  const addToCart = useCallback((product: StorefrontProProduct, options?: { silent?: boolean; quantity?: number }) => {
    // Pizzas, lanches e combos: abre o montador dentro da loja.
    if (isFood(product)) {
      openComposer(product.id);
      return;
    }
    // Agenda ou sem checkout: abre a página completa do produto.
    if (product.purchaseUrl) {
      window.location.assign(product.purchaseUrl);
      return;
    }
    const qty = Math.max(1, options?.quantity ?? 1);
    setCart((lines) => {
      const existing = lines.find((l) => l.product.id === product.id);
      if (existing) return lines.map((l) => (l.product.id === product.id ? { ...l, quantity: Math.min(live ? MAX_LINE_QUANTITY : 999, l.quantity + qty) } : l));
      return [...lines, { product, quantity: qty }];
    });
    if (options?.silent) return;
    showToast(product);
  }, [live, openComposer, showToast]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const capped = live ? Math.min(MAX_LINE_QUANTITY, quantity) : quantity;
    const line = cart.find((l) => l.product.id === productId);
    // Mais uma unidade de comida precisa ser montada; menos uma remove a última montagem.
    if (line && isFood(line.product) && capped > line.quantity) {
      openComposer(productId);
      return;
    }
    setCart((lines) =>
      capped <= 0
        ? lines.filter((l) => l.product.id !== productId)
        : lines.map((l) => (l.product.id === productId ? { ...l, quantity: capped, ...(l.foodUnits ? { foodUnits: l.foodUnits.slice(0, capped) } : {}) } : l)),
    );
  }, [live, cart, openComposer]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((current) => {
      const next = new Set(current);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }, []);

  const markViewed = useCallback((productId: string) => {
    setRecentlyViewed((current) => [productId, ...current.filter((id) => id !== productId)].slice(0, 6));
  }, []);

  const navigate = useCallback(
    (href: string) => {
      const target = parseStoreLink(href);
      switch (target.kind) {
        case "home":
          return setView("store");
        case "catalog":
          return openCatalog();
        case "offers":
          return openCatalog({ onSale: true });
        case "category":
          return openCatalog({ category: target.value });
        case "brand":
          return openCatalog({ brand: target.value });
        case "search":
          return openCatalog({ query: target.value });
        case "product":
          return productMap.has(target.value) ? openProduct(target.value) : undefined;
        case "page":
          return openPage(target.value);
        case "checkout":
          return setView("checkout");
        case "external":
          window.open(target.value, "_blank", "noopener,noreferrer");
          return;
        default:
          return;
      }
    },
    [setView, openCatalog, openProduct, openPage, productMap],
  );

  const value = useMemo<StoreState>(
    () => ({
      products: productMap,
      cart,
      cartCount: cart.reduce((sum, l) => sum + l.quantity, 0),
      cartTotalCents: cart.reduce((sum, l) => sum + cartLineCents(l), 0),
      cartOpen,
      setCartOpen,
      addToCart,
      composerProductId,
      openComposer,
      closeComposer,
      addFoodUnit,
      clearCart: () => setCart([]),
      view,
      setView,
      productId,
      openProduct,
      catalogPreset,
      openCatalog,
      pageSlug,
      openPage,
      navigate,
      onEdit,
      setQuantity,
      wishlist,
      toggleWishlist,
      recentlyViewed,
      markViewed,
      toast,
      dismissToast: () => setToast(null),
      live,
      cartReady,
      replaceCart: setCart,
    }),
    [productMap, cart, cartOpen, addToCart, composerProductId, openComposer, closeComposer, addFoodUnit, view, setView, productId, openProduct, catalogPreset, openCatalog, pageSlug, openPage, navigate, onEdit, setQuantity, wishlist, toggleWishlist, recentlyViewed, markViewed, toast, live, cartReady],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore precisa estar dentro de StoreProvider");
  return value;
}

export function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const categoryAliases: Record<string, string> = {
  "whey protein": "Proteínas",
  hipercaloricos: "Proteínas",
  "proteina vegana": "Proteínas",
  "omega 3": "Vitaminas",
};

/** Converte o rótulo de um link de menu ou banner em categoria do catálogo. */
export function categoryFromLabel(label: string, categories: string[]) {
  const n = normalize(label).trim();
  if (!n) return null;
  if (categoryAliases[n]) return categoryAliases[n];
  return categories.find((c) => normalize(c) === n || n.includes(normalize(c)) || normalize(c).includes(n)) ?? null;
}

export { normalize as normalizeText };

export type StoreLinkTarget =
  | { kind: "home" | "catalog" | "offers" | "checkout" | "none" }
  | { kind: "category" | "brand" | "search" | "product" | "page" | "external"; value: string };

/** Interpreta os links configurados no editor. */
export function parseStoreLink(href: string): StoreLinkTarget {
  const raw = (href ?? "").trim();
  if (!raw || raw.startsWith("#")) return { kind: "none" };
  if (/^(https?:|mailto:|tel:)/i.test(raw)) return { kind: "external", value: raw };
  const [path, ...restParts] = raw.replace(/^\/+/, "").split("/");
  const rest = decodeURIComponent(restParts.join("/"));
  switch (path) {
    case "":
      return { kind: "home" };
    case "loja":
      return { kind: "catalog" };
    case "ofertas":
      return { kind: "offers" };
    case "checkout":
      return { kind: "checkout" };
    case "categoria":
      return rest ? { kind: "category", value: rest } : { kind: "catalog" };
    case "marca":
      return rest ? { kind: "brand", value: rest } : { kind: "catalog" };
    case "busca":
      return rest ? { kind: "search", value: rest } : { kind: "catalog" };
    case "produto":
      return { kind: "product", value: rest };
    case "pagina":
      return { kind: "page", value: rest };
    default:
      return { kind: "none" };
  }
}
