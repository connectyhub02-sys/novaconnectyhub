import { describe, expect, it } from "vitest";
import { delivery, learningOf } from "@/lib/meta/ads-manager-model";
import { parseRecommendations } from "@/lib/meta/ads-recommendations-model";
import { presetRange, rangeProblem } from "@/lib/meta/date-presets";
import { enhancementSpec } from "@/lib/meta/creative-enhancements";
import { catalogItem, metaPrice, parseCatalogCampaign, productSetPlan, retireRequests } from "@/lib/meta/ads-catalog-model";

describe("learning phase", () => {
  it("reads Meta's status and shows it in the delivery column", () => {
    expect(learningOf({ status: "LEARNING", conversions: 12, dynamic_lp_conversions_threshold: 50 })).toEqual({ status: "LEARNING", conversions: 12, threshold: 50 });
    expect(learningOf({ status: "OTHER" })).toBeNull();
    expect(delivery("ACTIVE", learningOf({ status: "LEARNING", conversions: 12 }))).toMatchObject({ label: "Em aprendizado", tone: "learning" });
    expect(delivery("ACTIVE", learningOf({ status: "FAIL" }))).toMatchObject({ label: "Aprendizado limitado", tone: "limited" });
    expect(delivery("ACTIVE", learningOf({ status: "SUCCESS" }))).toMatchObject({ label: "Ativo", tone: "active" });
    expect(delivery("PAUSED", null).label).toBe("Desativado");
    expect(delivery("DISAPPROVED", null).tone).toBe("error");
  });
});

describe("recommendations", () => {
  it("keeps valid signatures, labels the type and marks what can be applied here", () => {
    const list = parseRecommendations({ data: [{ recommendations: [
      { recommendation_signature: "abc123", type: "AUTOMATIC_PLACEMENTS", object_ids: ["1234567"], recommendation_content: { body: "Use automatic placements", lift_estimate: "8% more results", opportunity_score_lift: 3 }, url: "https://adsmanager.facebook.com/x" },
      { recommendation_signature: "def456", type: "SCALE_GOOD_CAMPAIGN", recommendation_content: { opportunity_score_lift: 7 }, url: "https://evil.example/x" },
      { recommendation_signature: "bad sig!", type: "MUSIC" },
    ] }] });
    expect(list.map(r => r.signature)).toEqual(["def456", "abc123"]);
    expect(list[1]).toMatchObject({ applicable: true, objectIds: ["1234567"], lift: "8% more results", url: "https://adsmanager.facebook.com/x" });
    expect(list[0]).toMatchObject({ applicable: false, url: null });
  });
});

describe("date presets", () => {
  it("computes Meta's ranges, ending yesterday for 'Últimos N dias'", () => {
    const today = "2026-12-21"; // a Monday
    expect(presetRange("today", today)).toEqual({ since: today, until: today });
    expect(presetRange("last_7d", today)).toEqual({ since: "2026-12-14", until: "2026-12-20" });
    expect(presetRange("this_week", today)).toEqual({ since: "2026-12-20", until: today });
    expect(presetRange("last_week", today)).toEqual({ since: "2026-12-13", until: "2026-12-19" });
    expect(presetRange("this_month", today)).toEqual({ since: "2026-12-01", until: today });
    expect(presetRange("last_month", "2026-03-10")).toEqual({ since: "2026-02-01", until: "2026-02-28" });
    expect(rangeProblem("2026-01-01", "2026-12-20", today)).toMatch("90");
    expect(rangeProblem("2026-12-01", "2026-12-22", today)).toMatch("futuras");
    expect(rangeProblem(presetRange("last_90d", today).since, presetRange("last_90d", today).until, today)).toBeNull();
  });
});

describe("creative enhancements", () => {
  it("sends each enhancement of the format on or off, and nothing when not chosen", () => {
    expect(enhancementSpec(undefined, "image")).toBeNull();
    const spec = enhancementSpec(["video_auto_crop"], "video")!.creative_features_spec as Record<string, { enroll_status: string }>;
    expect(spec.video_auto_crop.enroll_status).toBe("OPT_IN");
    expect(spec.text_optimizations.enroll_status).toBe("OPT_OUT");
    expect(spec.image_touchups).toBeUndefined();
    expect(() => enhancementSpec(["standard_enhancements"], "image")).toThrow();
  });
});

describe("catalog", () => {
  const product = { id: "p1", title: "Camiseta  azul", description: "", category: "Roupas", price: "R$ 1.299,90", currency: "BRL", status: "active", image: "https://cdn.x/a.jpg", salePrice: "999,90" };
  it("turns a store product into a Meta item, or says what is missing", () => {
    expect(metaPrice("199,9")).toBe("199.90 BRL");
    expect(metaPrice("abc")).toBeNull();
    const item = catalogItem(product, { productUrl: "https://app.x/loja/s/produto/p1", brand: "Loja X" });
    expect(item).toMatchObject({ retailerId: "p1", data: { title: "Camiseta azul", description: "Camiseta azul", price: "1299.90 BRL", sale_price: "999.90 BRL", availability: "in stock", custom_label_0: "Roupas" } });
    expect(catalogItem({ ...product, image: null }, { productUrl: "https://x", brand: "" })).toEqual({ skip: "sem foto JPG ou PNG" });
    expect(catalogItem({ ...product, price: null }, { productUrl: "https://x", brand: "" })).toEqual({ skip: "sem preço" });
  });
  it("marks products that left the store as out of stock and plans one set per category", () => {
    expect(retireRequests(["p1", "p2", "p2", ""], ["p1"])).toEqual([{ method: "UPDATE", data: { id: "p2", availability: "out of stock" } }]);
    expect(productSetPlan(["Roupas", "roupas ", null, "Roupas"]).map(p => p.name)).toEqual(["Todos os produtos", "Categoria · Roupas", "Categoria · roupas"]);
  });
  it("publishes only with the daily amount confirmed", () => {
    const base = { name: "Catálogo", productSetId: "123456", dailyBudget: 30, message: "Novidades da semana" };
    expect(parseCatalogCampaign(base)).toMatchObject({ publish: false, headline: "{{product.name}}", description: "{{product.price}}" });
    expect(() => parseCatalogCampaign({ ...base, publish: true, confirmed: true, approvedDaily: 20 })).toThrow("Confirme");
    expect(parseCatalogCampaign({ ...base, publish: true, confirmed: true, approvedDaily: 30 }).publish).toBe(true);
    expect(() => parseCatalogCampaign({ ...base, dailyBudget: 0.5 })).toThrow("verba");
  });
});
