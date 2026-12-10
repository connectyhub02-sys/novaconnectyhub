import { expect, it } from "vitest";
import { buildWhatsappCatalogSaveBody, catalogPriceThousandths, planCatalogCollections } from "../src/lib/sales-catalog/whatsapp-catalog-payload";

const media = (storageUrl: string, contentType = "image/jpeg") => ({ id: "m", fileName: "f", contentType, size: 1, storageUrl, kind: "image" as const, createdAt: null });
const item = (over: Record<string, unknown> = {}) => ({
  id: "item-1", title: "  Pizza   grande ", description: "Massa fina", price: "R$ 1.299,90", currency: "BRL", status: "active" as const,
  productUrl: "https://loja.example/p/1", media: [media("https://pub.r2.dev/a.webp", "image/webp"), media("https://pub.r2.dev/b.jpg")],
  offer: { salePrice: "999,90", saleStartsAt: null, saleEndsAt: null, couponCode: null, couponDescription: null, callToAction: null, notes: null }, ...over,
}) as Parameters<typeof buildWhatsappCatalogSaveBody>[0]["item"];

it("converts prices to thousandths of the currency", () => {
  expect(catalogPriceThousandths("19,99")).toBe("19990");
  expect(catalogPriceThousandths("R$ 1.299,90")).toBe("1299900");
  expect(catalogPriceThousandths("1299.9")).toBe("1299900");
  expect(catalogPriceThousandths("1.299")).toBe("1299000");
  expect(catalogPriceThousandths("50")).toBe("50000");
  expect(catalogPriceThousandths("")).toBeNull();
  expect(catalogPriceThousandths("0")).toBeNull();
  expect(catalogPriceThousandths(null)).toBeNull();
});

it("builds a new product with our id, a JPEG photo and the promotion", () => {
  const { body, imageSource } = buildWhatsappCatalogSaveBody({ item: item(), existingId: null, keepImageUrls: null });
  expect(imageSource).toBe("https://pub.r2.dev/b.jpg");
  expect(body).toEqual({ name: "Pizza grande", description: "Massa fina", price: "1299900", currency: "BRL", sale_price: "999900", url: "https://loja.example/p/1", retailer_id: "item-1", is_hidden: false, image_url: "https://pub.r2.dev/b.jpg" });
});

it("edits keeping the WhatsApp photos, hides drafts and refuses products without a usable photo", () => {
  const { body } = buildWhatsappCatalogSaveBody({ item: item({ status: "draft", price: null, productUrl: "http://x" }), existingId: "wa-9", keepImageUrls: ["https://media.fbcdn.net/1.jpg"] });
  expect(body).toMatchObject({ id: "wa-9", is_hidden: true, image_urls: ["https://media.fbcdn.net/1.jpg"] });
  expect(body).not.toHaveProperty("price");
  expect(body).not.toHaveProperty("sale_price");
  expect(body).not.toHaveProperty("url");
  expect(body).not.toHaveProperty("image_url");
  expect(() => buildWhatsappCatalogSaveBody({ item: item({ media: [media("https://pub.r2.dev/a.webp", "image/webp")] }), existingId: null, keepImageUrls: null })).toThrow(/JPG ou PNG/);
});

it("puts each product in the collection of its category and takes it out of the old one", () => {
  const plan = planCatalogCollections({
    products: [
      { productId: "p1", category: "Pizzas", previousCollectionId: null },
      { productId: "p2", category: "pizzas ", previousCollectionId: "c-old" },
      { productId: "p3", category: "Bebidas", previousCollectionId: null },
      { productId: "p4", category: "Bebidas", previousCollectionId: null },
      { productId: "p5", category: null, previousCollectionId: "c-1" },
      { productId: "p6", category: "Pizzas", previousCollectionId: "c-1" },
    ],
    collections: [{ id: "c-1", name: "Pizzas", productIds: ["p6"] }, { id: "c-old", name: "Antiga", productIds: ["p2"] }],
  });
  expect(Object.fromEntries(plan.add)).toEqual({ "c-1": ["p1", "p2"] });
  expect(Object.fromEntries(plan.remove)).toEqual({ "c-old": ["p2"], "c-1": ["p5"] });
  expect(plan.create).toEqual([{ name: "Bebidas", productIds: ["p3", "p4"] }]);
});
