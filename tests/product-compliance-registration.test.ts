import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { checkProductAgainstCompliance, clearComplianceRulesCache } from "@/lib/compliance/product-compliance";

function clientWith(rows: Record<string, unknown>[]) {
  const query = {
    select: () => query,
    eq: () => query,
    in: () => Promise.resolve({ data: rows, error: null }),
  };
  return { from: () => query } as never;
}

const rule = {
  id: "r1",
  name: "Anabolizantes",
  slug: "anabolizantes",
  category: "health_controlled",
  country_code: "BR",
  keywords: ["oxandrolona", "durateston"],
  intent_keywords: [],
  action: "block_all",
  blocked_message: "x",
  is_enabled: true,
  notes: null,
};

describe("cadastro de produto x compliance", () => {
  it("barra produto que cai numa regra de bloqueio total", async () => {
    clearComplianceRulesCache();
    const block = await checkProductAgainstCompliance(clientWith([rule]), ["Oxandrolona 10mg", "", null]);
    expect(block).toMatchObject({ code: "product_not_accepted", rule: "Anabolizantes" });
    expect(block?.error).toContain("não é aceito pela plataforma");
  });

  it("olha também a descrição", async () => {
    clearComplianceRulesCache();
    expect(await checkProductAgainstCompliance(clientWith([rule]), ["Kit academia", "Acompanha Durateston"])).not.toBeNull();
  });

  it("deixa passar produto comum", async () => {
    clearComplianceRulesCache();
    expect(await checkProductAgainstCompliance(clientWith([rule]), ["Whey protein 900g", "Sabor chocolate"])).toBeNull();
  });

  it("regra de aviso ou só checkout não impede o cadastro", async () => {
    clearComplianceRulesCache();
    expect(await checkProductAgainstCompliance(clientWith([{ ...rule, action: "warn" }]), ["Oxandrolona"])).toBeNull();
  });

  it("sem regras ligadas, nada é barrado", async () => {
    clearComplianceRulesCache();
    expect(await checkProductAgainstCompliance(clientWith([]), ["Oxandrolona"])).toBeNull();
  });
});
