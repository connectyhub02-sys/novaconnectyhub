import { describe, expect, it } from "vitest";
import { countProductsPerComplianceRule, productComplianceVerdict, type ProductComplianceRule } from "@/lib/compliance/product-compliance";

const rule = (over: Partial<ProductComplianceRule>): ProductComplianceRule => ({
  id: "r1", name: "Anabolizantes", slug: "anabolizantes", category: "medicamentos" as ProductComplianceRule["category"], country_code: "ALL",
  keywords: ["anabolizante"], intent_keywords: [], action: "block_all", blocked_message: "Não vendemos isso.", is_enabled: true, ...over,
});

describe("Revisão de produtos", () => {
  it("bloqueio total vence bloqueio de checkout e regra desligada não vale na loja", () => {
    const rules = [rule({ id: "c", action: "block_checkout", keywords: ["suplemento"] }), rule({})];
    expect(productComplianceVerdict(rules, { title: "Suplemento anabolizante" })?.action).toBe("block_all");
    expect(productComplianceVerdict(rules, { title: "Suplemento" })?.action).toBe("block_checkout");
    expect(productComplianceVerdict([rule({ is_enabled: false })], { title: "Anabolizante" })).toBeNull();
  });

  it("conta produtos por regra, mesmo desligada, sem alterar nada", async () => {
    const rows = [
      { id: "p1", organization_id: "o1", title: "Anabolizante X", content: null, metadata: {} },
      { id: "p2", organization_id: "o1", title: "Camiseta", content: null, metadata: { description: "algodão" } },
    ];
    const chain = (data: unknown) => {
      const c: Record<string, unknown> = {};
      for (const m of ["select", "eq", "neq", "order", "in"]) c[m] = () => c;
      c.range = async () => ({ data, error: null });
      c.then = (resolve: (v: unknown) => void) => resolve({ data: [{ id: "o1", name: "Loja A" }], error: null });
      return c;
    };
    const client = { from: (table: string) => chain(table === "intelligence_memory" ? rows : []) } as never;
    const result = await countProductsPerComplianceRule(client, [rule({ is_enabled: false })]);
    expect(result.r1).toEqual({ count: 1, samples: [{ id: "p1", title: "Anabolizante X", organizationName: "Loja A" }] });
  });
});
