import type { PublicStorefrontProduct } from "@/components/checkout/public-storefront";
import { foodCompositionStartingCents } from "@/lib/sales-catalog/food-composition";
import { storefrontProDemoConfig } from "./demo-config";
import type { StorefrontProConfig, StorefrontProProduct, StorefrontProSection } from "./types";

// Ligação da Vitrine Pro com a loja real: converte produtos do catálogo e
// monta um modelo inicial neutro (sem depoimentos, políticas ou contatos inventados).

export function toRelativeStoreHref(url: string) {
  try {
    const parsed = new URL(url, "https://connectyhub.local");
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

export function toStorefrontProProduct(product: PublicStorefrontProduct): StorefrontProProduct {
  // Comida montável com checkout: o cliente monta dentro da loja, sem ir para a página antiga do produto.
  const food = product.canCheckout && product.foodComposition?.enabled ? product.foodComposition : null;
  const startingCents = food ? foodCompositionStartingCents(food) : null;
  const priceCents = typeof product.priceCents === "number" ? product.priceCents : startingCents ?? 0;
  const simple = product.canCheckout && typeof product.priceCents === "number" && !product.foodComposition?.enabled && !product.actionLabel;
  const images = (product.imageUrls?.length ? product.imageUrls : product.coverUrl ? [product.coverUrl] : []).filter(Boolean);
  return {
    id: product.id,
    name: product.title,
    brand: "",
    category: product.category,
    priceCents,
    compareAtCents: product.compareAtCents && product.compareAtCents > priceCents ? product.compareAtCents : null,
    rating: 0,
    reviews: 0,
    badge: product.isFeatured ? "featured" : product.compareAtCents ? "sale" : null,
    live: true,
    imageUrls: images,
    description: product.description,
    priceLabel: food ? (startingCents ? `A partir de ${(startingCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : product.priceLabel) : typeof product.priceCents === "number" && !product.foodComposition?.enabled ? null : product.priceLabel,
    stockLabel: product.stockLabel || null,
    fulfillmentLabel: product.fulfillmentLabel || null,
    purchaseUrl: (product.appointment?.whatsappOnly ? product.appointment.whatsappHref : null) ?? (simple || food ? null : toRelativeStoreHref(product.productUrl)),
    purchaseLabel: food ? "Montar pedido" : simple ? null : product.actionLabel ?? (product.foodComposition?.enabled ? "Montar pedido" : product.canCheckout ? "Ver opções" : product.quote ? "Pedir orçamento" : "Ver detalhes"),
    foodComposition: food,
  };
}

/** Modelo inicial para uma loja real, montado com as categorias e produtos dela. */
const HEX = /^#[0-9a-f]{6}$/i;

function readableText(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#111827" : "#ffffff";
}

export type StoreDeliveryFlags = { local: boolean; national: boolean; pickup: boolean };

/** Faixa de avisos conforme a entrega escolhida pela empresa. */
export function deliveryTickerItems(delivery: StoreDeliveryFlags | null | undefined) {
  const items = ["Atendimento pelo WhatsApp", "Pagamento seguro"];
  if (!delivery) return [...items, "Compre sem sair de casa"];
  if (delivery.national) items.push("Enviamos para outras cidades e estados");
  if (delivery.local) items.push("Entrega na sua região");
  if (delivery.pickup) items.push("Retire no local");
  if (!delivery.national && !delivery.local && !delivery.pickup) items.push("Compre pela loja e combine pelo WhatsApp");
  return items;
}

/**
 * Lojas criadas a partir daqui já nascem com o cadastro de e-mail no rodapé. O modelo inicial é
 * montado a cada visita, então sem esta data o campo apareceria sozinho nas lojas que já existiam.
 */
export const newsletterDefaultSince = "2026-12-25T04:00:00Z";

export function startsWithNewsletter(createdAt: string | null | undefined) {
  const created = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(created) && created >= Date.parse(newsletterDefaultSince);
}

export function liveDefaultStorefrontProConfig(input: { storeName: string; products: StorefrontProProduct[]; whatsappPhone?: string | null; logoUrl?: string | null; primaryColor?: string | null; delivery?: StoreDeliveryFlags | null; createdAt?: string | null }): StorefrontProConfig {
  const base = structuredClone(storefrontProDemoConfig);
  const name = input.storeName.trim().slice(0, 80) || "Minha loja";
  const categories = [...new Set(input.products.map((p) => p.category).filter((c) => c && !/^produtos?$/i.test(c)))].slice(0, 9);
  const featured = input.products.filter((p) => p.badge === "featured");
  const onSale = input.products.filter((p) => p.compareAtCents);
  const ids = (list: StorefrontProProduct[], n: number) => list.slice(0, n).map((p) => p.id);
  const all = input.products;
  // Sem fotos da demonstração: o banner principal usa a cor da loja até a empresa escolher uma imagem.
  const primary = input.primaryColor && HEX.test(input.primaryColor.trim()) ? input.primaryColor.trim().toLowerCase() : base.theme.primary;
  const primaryText = readableText(primary);
  const categoryImage = (category: string) => all.find((p) => p.category === category && p.imageUrls?.length)?.imageUrls?.[0] ?? null;
  const bannerCategories = categories.filter((c) => categoryImage(c)).slice(0, 2);

  const columns = [];
  for (let i = 0; i < categories.length; i += 3) {
    columns.push({ title: i === 0 ? "Categorias" : "Mais categorias", links: categories.slice(i, i + 3).map((c) => ({ label: c, href: `/categoria/${c}` })) });
  }

  const sections: StorefrontProSection[] = [
    {
      id: "hero",
      type: "hero",
      enabled: true,
      autoplayMs: 6000,
      transition: "fade",
      height: { desktop: 480, mobile: 400 },
      slides: [
        { id: "s1", image: "", eyebrow: "Bem-vindo", title: name, subtitle: "Conheça nossos produtos e compre com atendimento pelo WhatsApp.", buttonLabel: "Ver produtos", buttonHref: "/loja", align: "left", overlay: 0.15 },
      ],
    },
    { id: "ticker", type: "ticker", enabled: true, speedSeconds: 40, background: primary, color: primaryText, items: deliveryTickerItems(input.delivery) },
    {
      id: "categorias",
      type: "category-banners",
      enabled: bannerCategories.length >= 2,
      banners: bannerCategories.map((c, i) => ({ id: `b${i}`, image: categoryImage(c) ?? "", title: c.toUpperCase(), subtitle: "", buttonLabel: "Ver produtos", href: `/categoria/${c}` })),
    },
    {
      id: "destaques",
      type: "featured-with-sidebar",
      enabled: all.length >= 4,
      title: "Produtos em destaque",
      tabs: [
        { label: "Destaques", productIds: ids(featured.length ? featured : all, 8) },
        ...categories.slice(0, 3).map((c) => ({ label: c, productIds: ids(all.filter((p) => p.category === c), 8) })),
      ],
      carousel: { perView: { mobile: 2, tablet: 3, desktop: 3 }, autoplayMs: 3500, arrows: true, dots: true, loop: true },
      sidebar: {
        dealTitle: "Ofertas",
        dealProductIds: ids(onSale.length ? onSale : featured, 4),
        dealAutoplayMs: 4000,
        topRatedTitle: "Novidades",
        topRatedProductIds: ids(all.slice(-5).reverse(), 5),
        verticalBanner: null,
      },
      wideBanner: null,
      gridTitle: "Mais produtos",
      gridProductIds: ids(all.slice(8), 6),
    },
    { id: "vantagens", type: "features", enabled: false, items: base.sections.find((s) => s.type === "features")?.type === "features" ? (base.sections.find((s) => s.type === "features") as Extract<StorefrontProSection, { type: "features" }>).items : [] },
    { id: "mais-vendidos", type: "product-carousel", enabled: all.length >= 4, title: "Todos os produtos", productIds: ids(all, 12), carousel: { perView: { mobile: 2, tablet: 3, desktop: 4 }, autoplayMs: 3500, arrows: true, dots: false, loop: true } },
    { id: "depoimentos", type: "testimonials", enabled: false, title: "Quem compra, recomenda", autoplayMs: 5000, items: [{ quote: "Escreva aqui o depoimento de um cliente real.", name: "Nome do cliente", role: "Cliente", initials: "NC" }] },
  ];

  return {
    ...base,
    storeName: name,
    logoText: name.toUpperCase().slice(0, 40),
    theme: { ...base.theme, primary, primaryText },
    logoSubtitle: "",
    logoMark: name.charAt(0).toUpperCase(),
    logoImage: input.logoUrl && /^https:\/\//i.test(input.logoUrl) ? input.logoUrl : null,
    topBar: { ...base.topBar, text: "Atendimento pelo WhatsApp · Pagamento seguro" },
    searchPlaceholder: "Buscar produtos…",
    menu: [
      { id: "home", label: "Início", href: "/" },
      { id: "loja", label: "Produtos", href: "/loja", columns: columns.slice(0, 3) },
      ...(onSale.length ? [{ id: "ofertas", label: "Ofertas", href: "/ofertas" }] : []),
    ],
    header: { ...base.header, account: false, wishlist: false },
    freeShippingCents: 0,
    sections,
    whatsapp: { ...base.whatsapp, agentName: "nossa equipe", greeting: "Precisa de ajuda?", phone: input.whatsappPhone ?? "" , enabled: Boolean(input.whatsappPhone) },
    pages: {
      ...base.pages,
      catalog: { ...base.pages.catalog, title: "Produtos", filters: { ...base.pages.catalog.filters, brands: false, rating: false } },
      product: { ...base.pages.product, trustBadges: false },
      cart: { freeShippingBar: false, note: "Você informa seus dados e paga no checkout seguro." },
    },
    customPages: [],
    footer: {
      ...base.footer,
      about: "",
      newsletter: { ...base.footer.newsletter, enabled: startsWithNewsletter(input.createdAt) },
      contacts: input.whatsappPhone ? [{ id: "c1", type: "whatsapp", label: "WhatsApp", value: input.whatsappPhone }] : [],
      socials: [],
      columns: categories.length ? [{ title: "Categorias", links: categories.slice(0, 6).map((c) => ({ label: c, href: `/categoria/${c}` })) }] : [],
      copyright: `© ${new Date().getFullYear()} ${name}. Todos os direitos reservados.`,
      legalText: "",
      paymentBadges: ["Pix", "Cartão"],
    },
  };
}
