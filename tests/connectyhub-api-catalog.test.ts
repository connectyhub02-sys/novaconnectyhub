import { describe, expect, it } from "vitest";
import {
  buildCatalogSaveBody,
  catalogPriceInput,
  catalogProviderError,
  normalizeCatalogCollection,
  normalizeCatalogProduct,
  planCollectionEdit,
} from "@/lib/connectyhub-api/catalog-shape";

const provider = {
  id: "30180649498292515",
  retailer_id: "sku-1",
  name: "Camiseta",
  description: "Algodão",
  price: "19990",
  sale_price: { price: "14990" },
  currency: "BRL",
  url: "https://loja.example/camiseta",
  is_hidden: true,
  media: { images: [{ id: "1", original_image_url: "https://media-fra3-1.cdn.whatsapp.net/v/t45/a.jpg" }] },
};

describe("public catalog API shapes", () => {
  it("turns provider thousandths into currency units", () => {
    expect(normalizeCatalogProduct(provider)).toEqual({
      id: "30180649498292515", retailerId: "sku-1", name: "Camiseta", description: "Algodão",
      price: 19.99, salePrice: 14.99, currency: "BRL", url: "https://loja.example/camiseta", hidden: true,
      images: ["https://media-fra3-1.cdn.whatsapp.net/v/t45/a.jpg"],
    });
    expect(normalizeCatalogProduct({ ...provider, sale_price: "9990" })?.salePrice).toBe(9.99);
    expect(catalogPriceInput(199.9)).toBe("199900");
    expect(catalogPriceInput("R$ 1.299,90")).toBe("1299900");
    expect(() => catalogPriceInput("abc")).toThrow(/Preço inválido/);
  });

  it("requires name and photo on create and checks the sale price", () => {
    expect(() => buildCatalogSaveBody({ name: "X" }, null)).toThrow(/exige foto/);
    expect(() => buildCatalogSaveBody({ imageUrl: "https://a.example/x.jpg" }, null)).toThrow(/nome/);
    expect(() => buildCatalogSaveBody({ name: "X", imageUrl: "https://a.example/x.jpg", price: 10, salePrice: 12 }, null)).toThrow(/menor/);
    expect(() => buildCatalogSaveBody({ name: "X", imageUrl: "http://a.example/x.jpg" }, null)).toThrow(/https/);
    expect(buildCatalogSaveBody({ name: " Caneca ", price: "29,90", imageUrl: "https://a.example/x.jpg", retailerId: "c1" }, null)).toEqual({
      name: "Caneca", description: "", price: "29900", currency: "BRL", retailer_id: "c1", is_hidden: false, image_url: "https://a.example/x.jpg",
    });
  });

  it("merges a partial edit onto the current product and keeps its photos", () => {
    const existing = normalizeCatalogProduct(provider)!;
    expect(buildCatalogSaveBody({ price: 24.9 }, existing)).toEqual({
      id: "30180649498292515", name: "Camiseta", description: "Algodão", price: "24900", currency: "BRL", sale_price: "14990",
      url: "https://loja.example/camiseta", retailer_id: "sku-1", is_hidden: true, image_urls: existing.images,
    });
    expect(buildCatalogSaveBody({ salePrice: null, url: null, hidden: false }, existing)).not.toHaveProperty("sale_price");
  });

  it("never lets a collection edit empty it", () => {
    const current = { productIds: ["a"] };
    expect(planCollectionEdit(current, { addProductIds: ["b"], removeProductIds: ["a"] })).toEqual({ add: ["b"], remove: ["a"], remaining: ["b"] });
    expect(() => planCollectionEdit(current, { removeProductIds: ["a"] })).toThrow(/vazia/);
    expect(() => planCollectionEdit(current, {})).toThrow(/addProductIds/);
  });

  it("reads collections and explains WhatsApp catalog errors", () => {
    expect(normalizeCatalogCollection({ id: "9", name: "Verão", products: [provider] })?.productIds).toEqual(["30180649498292515"]);
    expect(catalogProviderError("business GraphQL request failed with error code(s) 2498052")?.code).toBe("catalog_not_enabled");
    expect(catalogProviderError("error code(s) 2498055")?.code).toBe("collection_id_outdated");
    expect(catalogProviderError("other")).toBeNull();
  });
});
