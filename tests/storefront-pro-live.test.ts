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
  it("converte produto simples do catálogo para compra direta no carrinho", () => {
    const p = toStorefrontProProduct(product());
    expect(p).toMatchObject({ id: "11111111-1111-4111-8111-111111111111", name: "Produto real", priceCents: 9990, compareAtCents: 12990, live: true, purchaseUrl: null, priceLabel: null, rating: 0, reviews: 0 });
    expect(p.imageUrls).toHaveLength(2);
    expect(p.art).toBeUndefined();
  });

  it("manda para a página completa produtos com montagem, agenda ou sem checkout", () => {
    const food = toStorefrontProProduct(product({ priceCents: null, priceLabel: "Monte para ver o preço", foodComposition: { enabled: true } as PublicStorefrontProduct["foodComposition"] }));
    expect(food.purchaseUrl).toBe("/loja/minha-loja/produto/1111?lead_id=abc");
    expect(food.purchaseLabel).toBe("Montar pedido");
    expect(food.priceLabel).toBe("Monte para ver o preço");

    const consult = toStorefrontProProduct(product({ canCheckout: false, priceCents: null, priceLabel: "Sob consulta" }));
    expect(consult.purchaseUrl).toBeTruthy();
    expect(consult.priceLabel).toBe("Sob consulta");
  });

  it("mantém links relativos para não sair do domínio atual", () => {
    expect(toRelativeStoreHref("https://outro.com/loja/x/produto/1?a=1")).toBe("/loja/x/produto/1?a=1");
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
