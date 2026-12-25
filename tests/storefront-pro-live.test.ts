import { describe, expect, it } from "vitest";
import type { PublicStorefrontProduct } from "@/components/checkout/public-storefront";
import { liveDefaultStorefrontProConfig, toRelativeStoreHref, toStorefrontProProduct } from "@/lib/storefront-pro/live";
import { normalizeStorefrontProConfig } from "@/lib/storefront-pro/normalize";

function product(overrides: Partial<PublicStorefrontProduct> = {}): PublicStorefrontProduct {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Produto real",
    description: "Descrição real",
    shortDescription: "Descrição",
    category: "Suplementos",
    priceLabel: "R$ 99,90",
    priceCents: 9990,
    compareAtLabel: "R$ 129,90",
    compareAtCents: 12990,
    imageUrls: ["https://cdn.example.com/a.jpg", "https://cdn.example.com/b.jpg"],
    coverUrl: "https://cdn.example.com/a.jpg",
    stockLabel: "Disponível",
    fulfillmentLabel: "Produto físico",
    highlightLabel: null,
    isFeatured: true,
    canCheckout: true,
    productUrl: "https://connectyhub.com.br/loja/minha-loja/produto/1111?lead_id=abc",
    ...overrides,
  };
}

describe("Vitrine Pro ligada à loja real", () => {
  it("mostra Agendar e Pedir orçamento nos cartões e leva à página do produto", () => {
    const agenda = toStorefrontProProduct(product({ canCheckout: false, actionLabel: "Agendar visita", appointment: { enabled: true, label: "Agendar visita" } }));
    expect(agenda).toMatchObject({ purchaseLabel: "Agendar visita", purchaseUrl: "/loja/minha-loja/produto/1111?lead_id=abc" });
    const orcamento = toStorefrontProProduct(product({ canCheckout: false, quote: true }));
    expect(orcamento).toMatchObject({ purchaseLabel: "Pedir orçamento", purchaseUrl: "/loja/minha-loja/produto/1111?lead_id=abc" });
  });

  it("converte produto simples do catálogo para compra direta no carrinho", () => {
    const p = toStorefrontProProduct(product());
    expect(p).toMatchObject({ id: "11111111-1111-4111-8111-111111111111", name: "Produto real", priceCents: 9990, compareAtCents: 12990, live: true, purchaseUrl: null, priceLabel: null, rating: 0, reviews: 0 });
    expect(p.imageUrls).toHaveLength(2);
    expect(p.art).toBeUndefined();
  });

  it("monta pizzas, lanches e combos dentro da loja, sem a página antiga do produto", () => {
    const foodComposition = { enabled: true, pricing: "highest", localOnly: true,
      sizes: [{ id: "media", name: "Média", active: true, portions: 2, maxFlavors: 2, price: "" }, { id: "grande", name: "Grande", active: true, portions: 4, maxFlavors: 3, price: "" }],
      flavors: [{ id: "calabresa", name: "Calabresa", active: true, prices: { media: "45", grande: "60" }, incompatibleWith: [] }],
      groups: [] } as unknown as PublicStorefrontProduct["foodComposition"];
    const food = toStorefrontProProduct(product({ priceCents: null, priceLabel: "Monte para ver o preço", foodComposition }));
    expect(food.purchaseUrl).toBeNull();
    expect(food.purchaseLabel).toBe("Montar pedido");
    expect(food.foodComposition?.sizes).toHaveLength(2);
    expect(food.priceCents).toBe(4500);
    expect(food.priceLabel).toBe("A partir de R$\u00a045,00");
    // Sem checkout disponível, continua indo para a página do produto.
    const noCheckout = toStorefrontProProduct(product({ canCheckout: false, priceCents: null, priceLabel: "Monte para ver o preço", foodComposition }));
    expect(noCheckout.purchaseUrl).toBe("/loja/minha-loja/produto/1111?lead_id=abc");
    expect(noCheckout.foodComposition).toBeNull();
  });

  it("manda para a página completa produtos com agenda ou sem checkout", () => {

    const consult = toStorefrontProProduct(product({ canCheckout: false, priceCents: null, priceLabel: "Sob consulta" }));
    expect(consult.purchaseUrl).toBeTruthy();
    expect(consult.priceLabel).toBe("Sob consulta");
  });

  it("mantém links relativos para não sair do domínio atual", () => {
    expect(toRelativeStoreHref("https://outro.com/loja/x/produto/1?a=1")).toBe("/loja/x/produto/1?a=1");
  });

  it("liga o cadastro de e-mail só nas lojas novas", () => {
    const enabled = (createdAt?: string | null) => liveDefaultStorefrontProConfig({ storeName: "Loja", products: [], createdAt }).footer.newsletter.enabled;
    expect(enabled("2026-12-25T04:00:00+00:00")).toBe(true);
    expect(enabled("2027-01-10T12:00:00.123456+00:00")).toBe(true);
    expect(enabled("2026-12-25T03:59:59+00:00")).toBe(false);
    expect(enabled(null)).toBe(false);
    expect(enabled("inválida")).toBe(false);
  });

  it("monta um modelo inicial sem dados inventados e que passa na normalização", () => {
    const products = [product(), product({ id: "22222222-2222-4222-8222-222222222222", category: "Acessórios", isFeatured: false, compareAtCents: null })].map(toStorefrontProProduct);
    const config = liveDefaultStorefrontProConfig({ storeName: "Loja Teste", products, whatsappPhone: "5511999999999", logoUrl: "https://cdn.example.com/logo.png" });
    expect(config.storeName).toBe("Loja Teste");
    expect(config.logoImage).toBe("https://cdn.example.com/logo.png");
    expect(config.customPages).toEqual([]);
    expect(config.footer.socials).toEqual([]);
    expect(config.footer.newsletter.enabled).toBe(false);
    expect(config.footer.contacts.map((c) => c.type)).toEqual(["whatsapp"]);
    expect(config.sections.find((s) => s.type === "testimonials")?.enabled).toBe(false);
    expect(config.freeShippingCents).toBe(0);
    const ids = new Set(products.map((p) => p.id));
    for (const section of config.sections) {
      if (section.type === "product-carousel") section.productIds.forEach((id) => expect(ids.has(id)).toBe(true));
    }
    const hero = config.sections.find((s) => s.type === "hero");
    expect(hero?.type === "hero" && hero.slides[0].image).toBe("");
    const colored = liveDefaultStorefrontProConfig({ storeName: "Loja Teste", products, primaryColor: "#0F766E" });
    expect(colored.theme.primary).toBe("#0f766e");
    expect(colored.theme.primaryText).toBe("#ffffff");
    expect(liveDefaultStorefrontProConfig({ storeName: "Loja Teste", products, primaryColor: "javascript:x" }).theme.primary).toMatch(/^#[0-9a-f]{6}$/);
    const normalized = normalizeStorefrontProConfig(JSON.parse(JSON.stringify(config)));
    expect(normalized.sections.map((s) => s.type)).toEqual(config.sections.map((s) => s.type));
    expect(normalized.menu.map((m) => m.href)).toEqual(config.menu.map((m) => m.href));
  });
});
