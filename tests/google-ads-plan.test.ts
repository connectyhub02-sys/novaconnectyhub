import { describe, expect, it } from "vitest";
import { buildOperations, normalizePlan, planProblems } from "@/lib/google-ads/plan";
import { buildTemplates, professionOptions } from "@/lib/google-ads/templates";
import { googleAdsMessage } from "@/lib/google-ads/errors";
import { managerCsv, stateOf, termAdvice } from "@/lib/google-ads/model";

const company = { name: "Clínica Sorriso", url: "https://www.connectyhub.com.br/loja/sorriso", phone: "47988887777", whatsapp: "47988887777", city: "Joinville" };
describe("Google Ads: modelos por profissão", () => {
  it.each(professionOptions.map(p => [p.id]))("%s sai pronto, sem erro de texto", id => {
    const list = buildTemplates(id, company);
    expect(list.length).toBeGreaterThanOrEqual(13); expect(new Set(list.map(t => t.id)).size).toBe(list.length);
    for (const t of list) {
      const missing = planProblems(t.plan).filter(p => !/imagem|logotipo|Merchant|Escolha onde/i.test(p));
      expect(missing, `${t.id}: ${missing.join(" | ")}`).toEqual([]);
    }
  });
});
describe("Google Ads: plano", () => {
  const plan = normalizePlan({ kind: "SEARCH", name: "Teste", url: "loja.com.br", daily: 20, days: 7, country: true, negatives: ["grátis"], groups: [{ name: "A", keywords: [{ text: "dentista" }], headlines: ["Um", "Dois", "Três"], descriptions: ["Primeira", "Segunda"] }] });
  it("monta tudo em um pedido só, com a verba em micros e fim da campanha", () => {
    expect(planProblems(plan)).toEqual([]);
    const ops = buildOperations({ customerId: "1234567890", plan, status: "PAUSED", stamp: "abc", today: "2026-12-23", geoTargets: {} });
    expect(ops[0].campaignBudgetOperation.create).toMatchObject({ amountMicros: "20000000" });
    expect(ops[1].campaignOperation.create).toMatchObject({ status: "PAUSED", endDateTime: "2026-12-30 23:59:59" });
  });
  it("recusa WhatsApp direto, telefone no título, palavra bloqueada e escolhida, e raio excluído", () => {
    expect(planProblems({ ...plan, url: "https://wa.me/5547988887777" })[0]).toContain("WhatsApp");
    expect(planProblems({ ...plan, groups: [{ ...plan.groups[0], headlines: ["Ligue 98888-7777", "Dois", "Três"] }] })[0]).toContain("telefone");
    expect(planProblems({ ...plan, negatives: ["dentista"] })[0]).toContain("bloqueadas");
    expect(planProblems({ ...plan, geo: [{ kind: "pin", key: "x", name: "", region: "", radiusKm: 5, lat: 1, lng: 1, exclude: true }] })[0]).toContain("exclui");
  });
  it("explica as recusas do Google", () => {
    const body = { error: { details: [{ errors: [{ errorCode: { campaignBudgetError: "BUDGET_BELOW_PER_DAY_MINIMUM" }, message: "x" }, { errorCode: { mutateError: "RESOURCE_NOT_FOUND" }, message: "y" }] }] } };
    expect(googleAdsMessage(body, 400)).toBe("A verba por dia está abaixo do mínimo do Google para este tipo de campanha.");
  });
});
describe("Google Ads: gerenciador", () => {
  it("aconselha bloquear só o que gastou sem retorno", () => {
    const m = { cost: 30, clicks: 9, impressions: 100, conversions: 0, value: 0, all: 0 };
    expect(termAdvice(m, 20, "NONE")).toBe("block"); expect(termAdvice({ ...m, conversions: 1 }, 20, "NONE")).toBe("add"); expect(termAdvice(m, 20, "EXCLUDED")).toBe("watch"); expect(termAdvice({ ...m, clicks: 1, cost: 2 }, 20, "NONE")).toBe("watch");
  });
  it("mostra a situação em português e protege a planilha", () => {
    expect(stateOf("PAUSED", "PAUSED").label).toBe("Pausada"); expect(stateOf("ENABLED", "LIMITED").label).toBe("Ativa com limite");
    expect(managerCsv([{ name: "=1+1", campaignName: "a", kind: "SEARCH", state: { label: "Ativa" }, daily: 1, metrics: { cost: 1, impressions: 1, clicks: 1, conversions: 0, value: 0, all: 0 }, labels: [] } as never])).toContain("\"'=1+1\"");
  });
});
