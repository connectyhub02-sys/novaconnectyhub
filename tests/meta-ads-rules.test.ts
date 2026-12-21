import { describe, expect, it } from "vitest";
import { attributionChoices, describeRule, parseRuleInput, parseStudyInput, ruleName, ruleSpec, studyCells } from "@/lib/meta/ads-rules-model";
import { objectiveChoices } from "@/lib/meta/ad-structure";
import { ctaOptions, phoneE164 } from "@/lib/meta/ad-options";

describe("regras automáticas", () => {
  it("builds Meta's rule with money in cents and 7 full days", () => {
    const input = parseRuleInput({ preset: "pause_no_result", level: "ad", value: 30 });
    const spec = ruleSpec(input);
    expect(spec.execution_spec).toEqual({ execution_type: "PAUSE" });
    expect(spec.evaluation_spec.filters).toEqual([
      { field: "entity_type", value: "AD", operator: "EQUAL" }, { field: "time_preset", value: "LAST_7D", operator: "EQUAL" },
      { field: "spent", value: 3000, operator: "GREATER_THAN" }, { field: "results", value: 1, operator: "LESS_THAN" }]);
    expect(ruleName(input)).toContain("ConnectyHub ·");
    expect(describeRule(spec.evaluation_spec, spec.execution_spec).replace(/\s/g, " ")).toBe("Pausar quando gasto > R$ 30,00 e resultados < 1 (últimos 7 dias).");
  });
  it("refuses unknown presets, levels a rule does not accept and absurd values", () => {
    expect(() => parseRuleInput({ preset: "delete_all", level: "ad", value: 1 })).toThrow("regra");
    expect(() => parseRuleInput({ preset: "notify_spend_today", level: "ad", value: 10 })).toThrow("Nível");
    expect(() => parseRuleInput({ preset: "pause_no_result", level: "ad", value: 0 })).toThrow();
    expect(() => parseRuleInput({ preset: "pause_frequency", level: "adset", value: 99 })).toThrow();
    expect(ruleSpec(parseRuleInput({ preset: "notify_spend_today", level: "campaign", value: 100 })).schedule_spec).toEqual({ schedule_type: "HOURLY" });
  });
});

describe("teste A/B", () => {
  it("needs 2 to 5 items, a name, 3 to 30 days and a confirmation", () => {
    const ok = { level: "adset", ids: ["11111", "22222", "33333"], name: "Público A x B", days: 7, confirmed: true };
    expect(studyCells(parseStudyInput(ok))).toEqual([
      { name: "Versão A", treatment_percentage: 33, adsets: ["11111"] }, { name: "Versão B", treatment_percentage: 33, adsets: ["22222"] }, { name: "Versão C", treatment_percentage: 33, adsets: ["33333"] }]);
    expect(() => parseStudyInput({ ...ok, ids: ["11111"] })).toThrow("2 a 5");
    expect(() => parseStudyInput({ ...ok, level: "ad" })).toThrow();
    expect(() => parseStudyInput({ ...ok, days: 60 })).toThrow("3 a 30");
    expect(() => parseStudyInput({ ...ok, confirmed: false })).toThrow("Confirme");
  });
});

describe("destinos e atribuição", () => {
  it("offers the new destinations with their own buttons and goals", () => {
    expect(ctaOptions.MESSENGER[0].value).toBe("MESSAGE_PAGE");
    expect(ctaOptions.INSTAGRAM_DIRECT[0].value).toBe("INSTAGRAM_MESSAGE");
    expect(ctaOptions.PHONE_CALL[0].value).toBe("CALL_NOW");
    expect(objectiveChoices.PHONE_CALL[0].goals[0].value).toBe("QUALITY_CALL");
    expect(objectiveChoices.INSTAGRAM_DIRECT[0].goals[0].value).toBe("CONVERSATIONS");
  });
  it("normalizes Brazilian phones", () => {
    expect(phoneE164("(11) 98765-4321")).toBe("+5511987654321");
    expect(phoneE164("+55 11 3333-4444")).toBe("+551133334444");
    expect(phoneE164("1234")).toBe("");
  });
  it("uses Meta's accepted attribution windows", () => {
    expect(attributionChoices["7c1v"].spec).toEqual([{ event_type: "CLICK_THROUGH", window_days: 7 }, { event_type: "VIEW_THROUGH", window_days: 1 }]);
  });
});
