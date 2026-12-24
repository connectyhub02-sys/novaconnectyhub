import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { describeRule, findAlerts, nextBudget, parseRule, readAlertSettings, ruleExamples, ruleMatches, ruleTargets } from "@/lib/google-ads/automation-model";
import { emptyMetrics, managerCsv, termAdvice, validDates, type ManagerRow } from "@/lib/google-ads/model";
import { parseSubmission } from "@/lib/google-ads/leads";
import { saleEvent } from "@/lib/google-ads/conversions";
import { parseAiBrief, planFromAi } from "@/lib/google-ads/ai-plan";
import { planProblems } from "@/lib/google-ads/plan";

const row = (p: Partial<ManagerRow> = {}): ManagerRow => ({ level: "campaign", id: "1", name: "Campanha", status: "ENABLED", state: { label: "Ativa", tone: "good" }, reasons: [], kind: "SEARCH", campaignId: "1", campaignName: "Campanha", adGroupId: null, adGroupName: null, daily: 50, budgetId: "9", sharedBudget: false, bidding: null, ended: false, metrics: emptyMetrics(), quality: null, strength: null, match: null, bid: null, bidOwn: false, ad: null, endDate: null, ...p });
const m = (p: object) => ({ ...emptyMetrics(), ...p });

describe("rules", () => {
  it("accepts every ready example and explains it", () => { for (const e of ruleExamples) { const r = parseRule(e); expect(describeRule(r.config)).toContain("se "); } });
  it("refuses to pause without a spending condition, unlimited budgets and budget outside campaigns", () => {
    const c = { level: "campaign", days: 7, conditions: [{ metric: "conversions", op: "<", value: 1 }], action: "pause" };
    expect(() => parseRule({ name: "Regra", config: c })).toThrow("condição de gasto");
    expect(() => parseRule({ name: "Regra", config: { ...c, action: "budget_up", percent: 20 } })).toThrow("verba máxima");
    expect(() => parseRule({ name: "Regra", config: { ...c, level: "keyword", action: "budget_up", percent: 20, limit: 50 } })).toThrow("campanha");
  });
  it("counts spend without conversions as the cost per conversion", () => {
    const { config } = parseRule({ name: "Cara", config: { level: "campaign", days: 7, conditions: [{ metric: "cpa", op: ">", value: 60 }], action: "pause" } });
    expect(ruleMatches(config, m({ cost: 80 }))).toBe(true); expect(ruleMatches(config, m({}))).toBe(false); expect(ruleMatches(config, m({ cost: 80, conversions: 4 }))).toBe(false);
  });
  it("never passes the limit and skips paused, ended and unselected items", () => {
    const { config } = parseRule({ name: "Sobe", config: { level: "campaign", days: 7, conditions: [{ metric: "clicks", op: ">", value: 1 }], action: "budget_up", percent: 50, limit: 60, campaigns: ["1"] } });
    expect(nextBudget(config, 50)).toBe(60); expect(nextBudget(config, 60)).toBeNull(); expect(nextBudget(config, 80)).toBeNull();
    const metrics = m({ clicks: 5 }); expect(ruleTargets(config, [row({ metrics }), row({ id: "2", campaignId: "2", metrics }), row({ status: "PAUSED", metrics }), row({ ended: true, metrics })])).toHaveLength(1);
  });
});
describe("alerts", () => {
  const base = { account: { id: "1234567890", status: "ENABLED", billing: "ready" }, campaigns: [] as ManagerRow[], ads: [] as ManagerRow[], today: [] as ManagerRow[], week: [] as ManagerRow[], wasted: { terms: 0, cost: 0, top: [] as string[] }, date: "2026-12-23", month: "2026-12" }, on = readAlertSettings({});
  it("only complains about payment when something should be running", () => {
    const account = { ...base.account, billing: "missing" }; expect(findAlerts({ ...base, account }, on)).toEqual([]); expect(findAlerts({ ...base, account, campaigns: [row()] }, on)[0].kind).toBe("account");
  });
  it("finds a cost spike, wasted searches and respects what was turned off", () => {
    const x = { ...base, today: [row({ metrics: m({ cost: 90 }) })], week: [row({ metrics: m({ cost: 300, conversions: 10 }) })], wasted: { terms: 4, cost: 55, top: ["vaga"] } };
    expect(findAlerts(x, on).map(a => a.kind)).toEqual(["cost_spike", "wasted"]); expect(findAlerts(x, readAlertSettings({ kinds: { cost_spike: false, wasted: false } }))).toEqual([]);
  });
});
describe("search terms, export and dates", () => {
  it("suggests blocking only with evidence", () => { expect(termAdvice(m({ clicks: 2, cost: 5 }), 30, "NONE")).toBe("watch"); expect(termAdvice(m({ clicks: 9, cost: 20 }), 30, "NONE")).toBe("block"); expect(termAdvice(m({ conversions: 1 }), 30, "NONE")).toBe("add"); expect(termAdvice(m({ clicks: 90 }), 30, "EXCLUDED")).toBe("watch"); });
  it("does not let a name become a spreadsheet formula", () => { expect(managerCsv([row({ name: "=HYPERLINK(1)" })])).toContain("\"'=HYPERLINK(1)\""); });
  it("refuses anything that is not a date", () => { expect(() => validDates("2026-01-01' OR 1=1", "2026-01-02")).toThrow(); expect(validDates("2026-01-01", "2026-01-02")).toContain("BETWEEN"); });
});
describe("leads and sales", () => {
  it("reads the form answers", () => { expect(parseSubmission({ leadFormSubmissionFields: [{ fieldType: "FULL_NAME", fieldValue: "Ana" }, { fieldType: "PHONE_NUMBER", fieldValue: "+5547999990000" }], customLeadFormSubmissionFields: [{ questionText: "Qual serviço?", fieldValue: "Implante" }] })).toMatchObject({ display_name: "Ana", phone: "+5547999990000", field_data: { "Qual serviço?": ["Implante"] } }); expect(parseSubmission({}).display_name).toBe("Lead Google"); });
  it("sends the order value with the click that started it", () => { expect(saleEvent({ click_kind: "gbraid", click_id: "abc", order_id: "o1", value: 12.5, currency: "", paid_at: "2026-12-01T10:00:00Z" })).toEqual({ adIdentifiers: { gbraid: "abc" }, transactionId: "o1", conversionValue: 12.5, currency: "BRL", eventTimestamp: "2026-12-01T10:00:00.000Z", eventSource: "WEB" }); });
});
describe("AI plan", () => {
  const brief = parseAiBrief({ goal: "implante dentário", kind: "SEARCH", url: "https://exemplo.com.br/", daily: 0 });
  it("drops texts that break Google's limits, repeated keywords and blocks that would cut a chosen keyword", () => {
    const g = (words: string[]) => ({ name: "Implante", keywords: words, headlines: ["Implante dentário", "Avaliação com hora marcada", "Atendimento em Joinville", "IMPLANTE!!!", "x".repeat(50)], descriptions: ["Marque a sua avaliação e tire as dúvidas.", "Atendimento com hora marcada."] });
    const plan = planFromAi({ name: "Implante", daily: 40, groups: [g(["implante dentário", "implante preço"]), g(["implante dentário", "implante joinville"])], negatives: ["preço", "curso"], sitelinks: [], callouts: [] }, brief, { budget: 30, scope: "national" }, "Clínica");
    expect(plan.groups.map(x => x.keywords.length)).toEqual([2, 1]); expect(plan.negatives).toContain("curso"); expect(plan.negatives).not.toContain("preço");
    expect(plan.groups[0].headlines.every(h => h.length <= 30 && !h.includes("!"))).toBe(true); expect(planProblems(plan)).toEqual([]);
  });
  it("needs a request and never accepts Shopping", () => { expect(() => parseAiBrief({ goal: "" })).toThrow(); expect(parseAiBrief({ goal: "vender", kind: "SHOPPING" }).kind).toBe("SEARCH"); });
});
describe("place", () => {
  it("never turns a local campaign without a chosen place into the whole country", async () => {
    const { normalizePlan } = await import("@/lib/google-ads/plan"), local = normalizePlan(normalizePlan({ kind: "SEARCH", country: false, geo: [] }));
    expect(local.country).toBe(false); expect(planProblems(local)).toContain("Escolha onde anunciar.");
  });
});
describe("Google limits", () => {
  const refusal = (e: object) => ({ error: { details: [{ errors: [e] }] } });
  it("says when the daily limit comes back and names the sensitive word", async () => {
    const { googleAdsMessage } = await import("@/lib/google-ads/errors");
    expect(googleAdsMessage(refusal({ errorCode: { quotaError: "RESOURCE_EXHAUSTED" }, message: "Too many requests. Retry in 32038 seconds." }), 429)).toContain("cerca de 9 horas");
    expect(googleAdsMessage(refusal({ errorCode: { quotaError: "RESOURCE_EXHAUSTED" }, message: "Too many requests. Retry in 20 seconds." }), 429)).toContain("alguns minutos");
    expect(googleAdsMessage(refusal({ errorCode: { policyViolationError: "POLICY_ERROR" }, message: "x", trigger: { stringValue: "ensaio gestante" }, details: { policyViolationDetails: { externalPolicyDescription: "Your ad violates the Personalized advertising policy" } } }), 400)).toMatch(/sensível.*ensaio gestante/);
  });
  it("repeats a panel read only after a change or a refresh", async () => {
    const { cachedReads, forgetReads } = await import("@/lib/google-ads/client"); let calls = 0;
    const ctx = { organizationId: "o1", customerId: "1", search: async () => { calls++; return []; } } as unknown as Parameters<typeof cachedReads>[0];
    await cachedReads(ctx).search("q"); await cachedReads(ctx).search("q"); expect(calls).toBe(1);
    await cachedReads(ctx, true).search("q"); expect(calls).toBe(2); forgetReads("o1"); await cachedReads(ctx).search("q"); expect(calls).toBe(3);
  });
});
