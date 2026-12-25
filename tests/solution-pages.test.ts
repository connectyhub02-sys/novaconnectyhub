import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing/public-pricing-server", () => ({ loadPublicPricingPlans: vi.fn().mockRejectedValue(new Error("offline")) }));
import { planLine, publicPlanLines } from "@/lib/seo/plan-lines";
import { solutionPages } from "@/lib/seo/solution-pages";

describe("public solution pages", () => {
  it("keeps one page per address, complete and with accents", () => {
    expect(new Set(solutionPages.map((page) => page.slug)).size).toBe(solutionPages.length);
    for (const page of solutionPages) {
      expect(page.sections.length).toBeGreaterThan(2);
      expect(page.description.length).toBeLessThan(200);
      expect(JSON.stringify({ ...page, slug: "" })).not.toMatch(/\b(nao|voce|tambem|automacao|catalogo|imoveis|servicos|preco)\b/i);
    }
  });
  it("shows real plan prices and never breaks the page without them", async () => {
    const plan = { name: "Start", price: "R$\u00a097", period: "/mês", included: ["3.000 créditos de IA e voz", "1 agente de IA"] } as Parameters<typeof planLine>[0];
    expect(planLine(plan)).toBe("Start: R$ 97 por mês. 3.000 créditos de IA e voz, 1 agente de IA.");
    expect(await publicPlanLines()).toEqual([]);
  });
});
