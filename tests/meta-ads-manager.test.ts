import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/meta/ads-leads-context", () => ({ adsLeadsGraph: vi.fn(), loadAdsLeadsContext: vi.fn(), MetaGraphError: class extends Error {}, requireMetaScopes: vi.fn(),
  metaRecord: (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v : {} }));
vi.mock("@/lib/meta/campaign-control", () => ({ panelDailyBudgetCap: 100000 }));
import { breakdownKey, managerMetrics, previousPeriod, resultOf, reviewMessages, sumManager, toCsv } from "@/lib/meta/ads-manager-model";
import { parseManagerAction } from "@/lib/meta/ads-manager-actions";

describe("tabela do Gerenciador", () => {
  const row = { spend: "100", impressions: "10000", reach: "4000", frequency: "2.5", clicks: "200", inline_link_clicks: "150",
    actions: [{ action_type: "lead", value: "8" }, { action_type: "omni_lead", value: "8" }, { action_type: "onsite_conversion.messaging_conversation_started_7d", value: "5" }],
    action_values: [{ action_type: "omni_purchase", value: "500" }] };
  it("lê as métricas sem somar a mesma conversão duas vezes", () => {
    const m = managerMetrics(row);
    expect(m.leads).toBe(8);
    expect(m.ctr).toBe(2);
    expect(m.cpm).toBe(10);
    expect(m.cpc).toBe(0.5);
    expect(m.roas).toBe(5);
  });
  it("o total não soma alcance (pessoas se repetem)", () => {
    const t = sumManager([managerMetrics(row), managerMetrics({ ...row, reach: "3000" })]);
    expect(t.reach).toBe(4000);
    expect(t.impressions).toBe(20000);
  });
  it("resultado segue o objetivo", () => {
    const m = managerMetrics(row);
    expect(resultOf(m, "LEAD_GENERATION")).toEqual({ value: 8, label: "Leads" });
    expect(resultOf(m, "CONVERSATIONS")).toEqual({ value: 5, label: "Conversas" });
    expect(resultOf(m, "LINK_CLICKS")).toEqual({ value: 150, label: "Cliques no link" });
  });
  it("período anterior com o mesmo número de dias", () => {
    expect(previousPeriod("2026-12-15", "2026-12-21")).toEqual({ since: "2026-12-08", until: "2026-12-14" });
  });
  it("motivos de reprovação em português da Meta", () => {
    expect(reviewMessages({ ad_review_feedback: { global: { "Políticas de publicidade": "Texto com promessa de saúde" } }, issues_info: [{ error_summary: "Imagem", error_message: "Pouco texto" }] }))
      .toEqual(["Texto com promessa de saúde", "Imagem: Pouco texto"]);
  });
  it("nomes do detalhamento", () => {
    expect(breakdownKey({ publisher_platform: "instagram", platform_position: "story" }, "placement")).toBe("Instagram · Stories");
    expect(breakdownKey({ age: "25-34", gender: "female" }, "age_gender")).toBe("25-34 · Mulheres");
    expect(breakdownKey({ impression_device: "iphone" }, "device")).toBe("iPhone");
  });
  it("exporta para o Excel em português", () => {
    expect(toCsv(["Nome", "Valor"], [['Campanha "A"', 10.5]])).toBe('\uFEFF"Nome";"Valor"\r\n"Campanha ""A""";"10.5"');
  });
});

describe("ações do Gerenciador", () => {
  it("pausar e duplicar não pedem confirmação; arquivar e ativar pedem", () => {
    expect(parseManagerAction({ action: "pause", level: "ad", id: "123456" })).toMatchObject({ action: "pause" });
    expect(parseManagerAction({ action: "duplicate", level: "campaign", id: "123456" })).toMatchObject({ action: "duplicate" });
    expect(() => parseManagerAction({ action: "archive", level: "ad", id: "123456" })).toThrow(/Confirme/);
    expect(() => parseManagerAction({ action: "activate", level: "adset", id: "123456", approvedDailyMinor: 2000, approvedLifetimeMinor: 0 })).toThrow(/Confirme/);
  });
  it("campanha é ativada pelo controle da campanha", () => {
    expect(() => parseManagerAction({ action: "activate", level: "campaign", id: "123456", confirm: true, approvedDailyMinor: 1, approvedLifetimeMinor: 0 })).toThrow(/campanha/);
  });
  it("orçamento só no conjunto, dentro do teto e com o valor de antes", () => {
    expect(() => parseManagerAction({ action: "budget", level: "adset", id: "123456", confirm: true, amount: 200000, kind: "daily", expectedMinor: 1000 })).toThrow();
    expect(parseManagerAction({ action: "budget", level: "adset", id: "123456", confirm: true, amount: 25.5, kind: "daily", expectedMinor: 2000 })).toMatchObject({ amount: 25.5, expectedMinor: 2000 });
  });
  it("público valida idade e posicionamentos", () => {
    expect(() => parseManagerAction({ action: "audience", level: "adset", id: "123456", confirm: true, ageMin: 30, ageMax: 20, genders: [] })).toThrow(/Idade/);
    expect(() => parseManagerAction({ action: "audience", level: "adset", id: "123456", confirm: true, ageMin: 18, ageMax: 65, genders: [], placements: { automatic: false, positions: {} } })).toThrow();
  });
  it("textos com tamanho mínimo e item inválido recusado", () => {
    expect(() => parseManagerAction({ action: "texts", level: "ad", id: "123456", confirm: true, message: "curto", headline: "" })).toThrow();
    expect(() => parseManagerAction({ action: "rename", level: "ad", id: "abc", name: "Novo nome" })).toThrow(/inválido/);
  });
});
