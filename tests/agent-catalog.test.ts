import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { saveOffer, savePackage } from "@/lib/admin/agent-catalog";
import { schoolRoles } from "@/lib/admin/agent-school";
import { agencyRoles } from "@/lib/agent-catalog/roles";
import { activityPresets } from "@/lib/whatsapp/activity-presets";

// Any database write fails the test: these orders must be refused before reaching it.
const noWrite = { from: () => { throw new Error("gravou no banco"); } } as never;

describe("Catálogo da agência de agentes", () => {
  it("inclui as funções novas na Escola, todas em preparação", () => {
    for (const role of agencyRoles) expect(schoolRoles.find((r) => r.id === role.id)?.operational).toBe(false);
    expect(schoolRoles.find((r) => r.id === "support")?.operational).toBe(true);
  });
  it("separa profissional e empresa nos ramos novos", () => {
    expect(activityPresets.eletricista.kind).toBe("professional");
    expect(activityPresets.empresa_eletrica.kind).toBe("company");
    expect(activityPresets.empresa_software.kind).toBe("company");
  });
  it("não coloca à venda sem preço, sem teto ou função em preparação", async () => {
    await expect(saveOffer(noWrite, { roleId: "support", level: "pleno", forSale: true, priceBrlMonth: null, minPlan: "pro", monthlyCreditCap: 300, dailyTaskLimit: 10 }, null)).rejects.toThrow("preço");
    await expect(saveOffer(noWrite, { roleId: "support", level: "pleno", forSale: true, priceBrlMonth: 29, minPlan: "pro", monthlyCreditCap: 0, dailyTaskLimit: 10 }, null)).rejects.toThrow("teto");
    await expect(saveOffer(noWrite, { roleId: "blog", level: "pleno", forSale: true, priceBrlMonth: 29, minPlan: "pro", monthlyCreditCap: 300, dailyTaskLimit: 10 }, null)).rejects.toThrow("preparação");
    await expect(saveOffer(noWrite, { roleId: "support", level: "pleno", forSale: false, priceBrlMonth: 29, minPlan: "trial", monthlyCreditCap: 300, dailyTaskLimit: 10 }, null)).rejects.toThrow("Plano mínimo");
  });
  it("não vende pacote com função em preparação", async () => {
    const pkg = { slug: "editorial", name: "Pacote editorial", description: "", role_ids: ["trends", "blog", "news"], level: "pleno", for_sale: false, price_brl_month: null, min_plan: "pro", monthly_credit_cap: 0, updated_at: "" };
    const reads = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: pkg, error: null }) }) }) }) } as never;
    await expect(savePackage(reads, { slug: "editorial", forSale: true, priceBrlMonth: 99, minPlan: "pro", monthlyCreditCap: 600 }, null)).rejects.toThrow("Ainda em preparação");
  });
});
