import { describe, expect, it } from "vitest";
import { aggregateStoreInsights, buildStoreInsightLines } from "@/lib/sales-catalog/store-intelligence";

const pizza = (flavors: Array<[string, number]>, borda: string) => ({
  food_composition: { units: [{ size: "Grande (8 fatias)", flavors: flavors.map(([name, portions]) => ({ name, portions })), options: [{ groupId: "borda", name: borda, quantity: 1 }, { groupId: "massa", name: "Tradicional", quantity: 1 }] }] },
});

// Sundays at 20h in São Paulo (23h UTC).
const orders = Array.from({ length: 6 }, (_, index) => ({ id: `o${index}`, status: index === 5 ? "cancelled" : "paid", created_at: `2026-12-0${index + 1}T23:00:00Z` }));
orders.push({ id: "o9", status: "pending_payment", created_at: "2026-12-10T23:00:00Z" }, { id: "o10", status: "delivered", created_at: "2026-12-11T23:30:00Z" });

const items = [
  ...["o0", "o1", "o2", "o3"].map(order => ({ order_id: order, title: "Pizza Salgada", quantity: 1, catalog_item_id: "p", metadata: pizza([["Calabresa", 3], ["Frango com Catupiry", 3]], "Catupiry") })),
  { order_id: "o4", title: "Pizza Salgada", quantity: 1, catalog_item_id: "p", metadata: pizza([["Calabresa", 6]], "Sem borda") },
  { order_id: "o10", title: "Pizza Salgada", quantity: 1, catalog_item_id: "p", metadata: pizza([["Portuguesa", 6]], "Catupiry") },
  ...["o0", "o1", "o4"].map(order => ({ order_id: order, title: "Coca-Cola 2L", quantity: 1, catalog_item_id: "c", metadata: null })),
  { order_id: "o5", title: "Brownie", quantity: 9, catalog_item_id: "b", metadata: null },
  { order_id: "o9", title: "Brownie", quantity: 9, catalog_item_id: "b", metadata: null },
];

describe("store intelligence", () => {
  const insights = aggregateStoreInsights({ orders, items, views: [], now: new Date("2026-12-14T12:00:00Z") });

  it("counts only paid orders of the store", () => {
    expect(insights.paidOrders).toBe(6);
    expect(insights.startedOrders).toBe(7);
    expect(insights.confidence).toBe("ok");
    expect(insights.topProducts.map(product => product.title)).toEqual(["Pizza Salgada", "Coca-Cola 2L"]);
  });

  it("weighs half-and-half flavors and finds the usual combination", () => {
    expect(insights.topFlavors[0]).toEqual({ name: "Calabresa", units: 3 });
    expect(insights.topFlavors[1]).toEqual({ name: "Frango com Catupiry", units: 2 });
    expect(insights.topOptions).toContainEqual({ group: "borda", name: "Catupiry", count: 5 });
    expect(insights.pairings).toEqual([{ product: "Coca-Cola 2L", companion: "Pizza Salgada", orders: 3 }]);
    expect(insights.peak.hours).toBe("20h às 22h");
  });

  it("tells the agent the real favourites and forbids inventing them without sales", () => {
    const lines = buildStoreInsightLines(insights).join("\n");
    expect(lines).toContain("Mais pedidos: Pizza Salgada, Coca-Cola 2L.");
    expect(lines).toContain("Sabores preferidos: Calabresa, Frango com Catupiry, Portuguesa.");
    expect(lines).toContain("Borda mais escolhida: Catupiry.");

    const few = aggregateStoreInsights({ orders: orders.slice(0, 2), items, views: [] });
    expect(few.confidence).toBe("low");
    const noData = buildStoreInsightLines(few).join("\n");
    expect(noData).toContain("NÃO invente ranking");
    expect(noData).not.toContain("Mais pedidos");
    expect(buildStoreInsightLines(null).join("\n")).toContain("NÃO invente ranking");
  });
});
