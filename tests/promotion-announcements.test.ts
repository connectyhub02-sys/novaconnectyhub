import { describe, expect, it, vi } from "vitest";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/client-os/sales-catalog", () => ({ listOrganizationSalesCatalog: vi.fn() }));
vi.mock("@/lib/push/web-push", () => ({ sendStorePushToLead: vi.fn() }));

const { activePromotion, promotionMessage } = await import("@/lib/automations/promotion-announcements");

const product = (offer: Partial<ClientSalesCatalogItem["offer"]>, skus: Array<{ id: string; price: string; salePrice: string | null; status: string }> = []) => ({
  id: "p1", status: "active", title: "Pizza Calabresa",
  offer: { salePrice: null, saleStartsAt: null, saleEndsAt: null, couponCode: null, couponDescription: null, callToAction: null, notes: null, ...offer },
  skus,
}) as unknown as ClientSalesCatalogItem;

describe("promotion announcements", () => {
  const now = Date.parse("2026-12-14T15:00:00Z");

  it("detects a product on sale only inside its window and gives it a stable signature", () => {
    const onSale = activePromotion(product({ salePrice: "R$ 49,90", saleEndsAt: "2026-12-20T00:00:00Z" }), now);
    expect(onSale?.salePrice).toBe("R$ 49,90");
    expect(activePromotion(product({ salePrice: "R$ 49,90", saleEndsAt: "2026-12-20T00:00:00Z" }), now)?.signature).toBe(onSale?.signature);
    expect(activePromotion(product({ salePrice: "R$ 44,90", saleEndsAt: "2026-12-20T00:00:00Z" }), now)?.signature).not.toBe(onSale?.signature);
    expect(activePromotion(product({ salePrice: "R$ 49,90", saleEndsAt: "2026-12-10T00:00:00Z" }), now)).toBeNull();
    expect(activePromotion(product({}), now)).toBeNull();
    expect(activePromotion(product({}, [{ id: "s", price: "R$ 60,00", salePrice: "R$ 50,00", status: "active" }]), now)?.salePrice).toBe("R$ 50,00");
  });

  it("speaks to each audience the way a store would", () => {
    const common = { storeName: "Pizzaria Macedo&Dias", productTitle: "Pizza Calabresa", salePrice: "R$ 49,90", couponCode: null, callToAction: null };
    expect(promotionMessage({ ...common, segment: "bought", firstName: "Magno" }))
      .toBe("Magno, sabe Pizza Calabresa, que você já pediu? Está em promoção por R$ 49,90! Toque para aproveitar.");
    expect(promotionMessage({ ...common, segment: "viewed", firstName: null, couponCode: "PIZZA10" }))
      .toBe("Pizza Calabresa, que você olhou, entrou em promoção por R$ 49,90 com o cupom PIZZA10. Toque para aproveitar.");
    expect(promotionMessage({ ...common, segment: "everyone", firstName: "Ana" }))
      .toBe("Ana, promoção na Pizzaria Macedo&Dias: Pizza Calabresa por R$ 49,90. Toque para aproveitar.");
  });
});
