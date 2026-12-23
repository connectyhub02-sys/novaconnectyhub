import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const graph = vi.hoisted(() => vi.fn());
vi.mock("@/lib/meta/ads-leads-context", () => ({ adsLeadsGraph: graph, metaRecord: (v: unknown) => v && typeof v === "object" ? v : {} }));
import { allTemplateNiches, describeTemplate, templatesFor, themeFor } from "@/lib/meta/campaign-templates";
import { cleanFormTemplate, suggestedForms } from "@/lib/meta/form-templates";
import { adsBillingUrl, checkAdsPayment } from "@/lib/meta/ads-payment";

describe("modelos de campanha por ramo", () => {
  it("dá a cada ramo ao menos 3 modelos completos, e academia tem modelos próprios", () => {
    for (const niche of allTemplateNiches) {
      const list = templatesFor(niche);
      expect(list.length).toBeGreaterThanOrEqual(3);
      for (const t of list) { expect(t.how?.length).toBeGreaterThanOrEqual(3); expect(t.area).toBeTruthy(); expect(t.after).toBeTruthy(); }
    }
    expect(templatesFor("academia_suplementos").map(t => t.id)).toContain("gym_trial");
    expect(themeFor("academia_suplementos").emoji).toBe("💪");
  });
  it("explica estrutura, verba total e aprendizado em palavras simples", () => {
    const d = describeTemplate(templatesFor("academia_suplementos").find(t => t.id === "gym_lookalike")!);
    expect(d.structure).toMatch(/^CBO/);
    expect(d.total).toContain("R$");
    expect(d.learning).toContain("7 dias");
  });
});

describe("modelos de formulário", () => {
  it("valida dados, perguntas e o link depois do envio", () => {
    expect(cleanFormTemplate({ name: "Aula", questions: ["FULL_NAME", "PHONE", "X"], custom_questions: [{ label: "Objetivo", options: ["A", ""] }] }))
      .toMatchObject({ questions: ["FULL_NAME", "PHONE"], custom_questions: [{ label: "Objetivo", options: ["A"] }], after_action: "whatsapp" });
    expect(() => cleanFormTemplate({ name: "Aula", questions: [] })).toThrow("dados de contato");
    expect(() => cleanFormTemplate({ name: "Aula", questions: ["PHONE"], after_action: "site" })).toThrow("link");
    expect(() => cleanFormTemplate({ name: "Aula", questions: ["PHONE"], after_action: "site", after_url: "http://x.com" })).toThrow("https");
  });
  it("sugere só formulários do ramo", () => {
    expect(suggestedForms("academia_suplementos").map(s => s.source_template)).toEqual(["gym_lead", "academia_suplementos_x6", "academia_suplementos_big", "academia_suplementos_quick", "academia_suplementos_waitlist"]);
  });
});

describe("aviso de pagamento da conta de anúncios", () => {
  const ctx = { adAccountId: "act_123" } as never;
  it("abre a página de cobrança desta conta", () => {
    expect(adsBillingUrl("act_123", "999")).toBe("https://business.facebook.com/billing_hub/payment_settings/?asset_id=123&business_id=999");
  });
  it("diz que a conta está em dólar e que falta cartão", async () => {
    graph.mockReset();
    graph.mockResolvedValueOnce({ id: "act_123", account_status: 1, currency: "USD" }).mockResolvedValueOnce({ business: { id: "999" } });
    const r = await checkAdsPayment(ctx);
    expect(r).toMatchObject({ state: "missing", currency: "USD", url: expect.stringContaining("asset_id=123") });
    expect(r.label).toContain("USD");
    expect(r.message).toContain("reais");
  });
});
