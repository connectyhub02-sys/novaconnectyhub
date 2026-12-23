import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const graph = vi.hoisted(() => vi.fn());
vi.mock("@/lib/meta/ads-leads-context", async () => {
  class MetaGraphError extends Error { constructor(m: string, public definitive: boolean) { super(m); } }
  return { MetaGraphError, adsLeadsGraph: graph, requireMetaScopes: () => {}, metaRecord: (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v : {},
    loadAdsLeadsContext: async () => ({ adAccountId: "act_123", pageId: "999999", pageToken: "p", token: "t", scopes: ["ads_management", "ads_read"], config: { appId: "77", appSecret: "s", graphVersion: "v1" } }) };
});
vi.mock("@/lib/meta/lead-ads", () => ({ listLeadForms: async () => [{ id: "555555", name: "F", status: "ACTIVE" }] }));
vi.mock("@/lib/meta/pixel-conversions", () => ({ pixelConfiguration: async () => null, assertWebsitePixel: async () => {} }));
import { createBoost, estimateAudience, listMetaActivity } from "@/lib/meta/ads-planning";
import { createAudience } from "@/lib/meta/audiences";
import { runManagerAction, parseManagerAction } from "@/lib/meta/ads-manager-actions";
import { MetaGraphError } from "@/lib/meta/ads-leads-context";
import { activityEntry, audienceSize, boostPlan, forecastDay, forecastHistory, formRule, NO_SPEND_CAP, outcomeOf, parsePreset, presetSummary, readRoasFloor, roasFloor, spendLimitFields, spendTarget, videoRule } from "@/lib/meta/ads-planning-model";
import { managerMetrics } from "@/lib/meta/ads-manager-model";
import { analyticsPlan, ANALYZED_ONE_BY_ONE } from "@/lib/meta/ads-analytics-plan";
import { insightMetrics, sumInsights } from "@/lib/meta/ads-analytics-model";
import { findGoal } from "@/lib/meta/ad-structure";

const client = (log: unknown[] = []) => ({ from: () => ({ insert: async (r: unknown) => { log.push(r); return { error: null }; } }) }) as never;
beforeEach(() => { graph.mockReset(); });

describe("forecast from the account's own history", () => {
  const row = (objective: string, goal: string, spend: number, purchases: number) => ({ objective, goal, metrics: managerMetrics({ spend, impressions: spend * 100, actions: [{ action_type: "purchase", value: purchases }] }) });
  it("uses only the same objective and goal for the cost per result", () => {
    const h = forecastHistory([row("OUTCOME_SALES", "OFFSITE_CONVERSIONS", 200, 10), row("OUTCOME_TRAFFIC", "LINK_CLICKS", 800, 1)], "OUTCOME_SALES", "OFFSITE_CONVERSIONS", "PURCHASE");
    expect(h).toMatchObject({ costPerResult: 20, results: 10, cpm: 10 });
    expect(forecastDay(h, 100)).toEqual({ impressions: 10000, results: 5 });
  });
  it("says nothing with little history or a goal it cannot count", () => {
    expect(forecastHistory([row("OUTCOME_SALES", "OFFSITE_CONVERSIONS", 200, 4)], "OUTCOME_SALES", "OFFSITE_CONVERSIONS", "PURCHASE").costPerResult).toBeNull();
    expect(forecastDay(forecastHistory([], "OUTCOME_SALES", "VALUE"), 50)).toEqual({ impressions: null, results: null });
    expect(outcomeOf("OFFSITE_CONVERSIONS", "ADD_TO_CART")).toBeNull();
    expect(outcomeOf("REACH")).toBeNull();
  });
  it("reads Meta's range and its -1 answer", async () => {
    expect(audienceSize({ data: { users_lower_bound: 1000, users_upper_bound: 1200 } })).toEqual({ lower: 1000, upper: 1200 });
    expect(audienceSize({ users_lower_bound: -1, users_upper_bound: -1 })).toBeNull();
    graph.mockResolvedValue({ data: { users_lower_bound: 5, users_upper_bound: 9 } });
    expect(await estimateAudience(client(), "o", { audience: { ageMin: 25, ageMax: 40 }, city_keys: ["111"] })).toEqual({ size: { lower: 5, upper: 9 } });
    const spec = JSON.parse(graph.mock.calls[0][2].targeting_spec);
    expect(spec).toMatchObject({ age_min: 25, geo_locations: { cities: [{ key: "111" }] } });
  });
});

describe("reusable audiences", () => {
  it("keeps only valid values and summarizes", () => {
    const p = parsePreset({ where: "cities", cities: [{ key: "12", name: "Curitiba" }, { key: "x" }], audience: { ageMin: 25, ageMax: 45, gender: "2", interests: [{ id: "1", name: "Yoga" }], include: ["99", "abc"], placements: { automatic: true } }, extra: 1 });
    expect(p.audience).toMatchObject({ where: "places", geo: [{ kind: "city", key: "12", radiusKm: 25 }] });
    expect(p.audience.include).toEqual(["99"]);
    expect(presetSummary(p)).toBe("Curitiba + 25 km · 25 a 45 anos · mulheres · 1 interesse(s) · 1 público(s) incluído(s)");
    expect(parsePreset(p)).toEqual(p);
    expect(() => parsePreset({ where: "cities", cities: [] })).toThrow();
    expect(() => parsePreset({ audience: { ageMin: 13 } })).toThrow();
    // Saved before the map: a text of CEPs replaced the cities.
    expect(parsePreset({ where: "cities", cities: [{ key: "12", name: "Curitiba" }], audience: { zips: "88330-786, 88330-100" } }).audience.geo).toEqual([{ kind: "zip", key: "88330", name: "", region: "", radiusKm: null }]);
    expect(parsePreset({ where: "country", audience: {} }).audience).toMatchObject({ where: "country", geo: [] });
  });
});

describe("budget increase by date", () => {
  const now = Date.parse("2026-12-22T12:00:00Z"), at = { start: "2026-12-24T12:00:00Z", end: "2026-12-25T12:00:00Z", dailyMinor: 5000, capMinor: 10_000_000 };
  it("adds the percentage to the daily budget and follows Meta's rules", () => {
    expect(boostPlan({ ...at, percent: 50 }, now)).toMatchObject({ addMinor: 2500, totalMinor: 7500, start: Date.parse(at.start) / 1000 });
    for (const bad of [{ percent: 5 }, { percent: 701 }, { percent: 50, end: "2026-12-24T14:00:00Z" }, { percent: 50, start: "2026-12-24T12:07:00Z" }, { percent: 50, dailyMinor: 0 }, { percent: 50, start: "2026-12-20T12:00:00Z" }, { percent: 50, capMinor: 7000 }])
      expect(() => boostPlan({ ...at, ...bad }, now)).toThrow();
  });
  it("a value read in the wrong unit would always pass Meta's 8x limit", () => {
    expect(boostPlan({ ...at, percent: 10 }, now).addMinor * 100 + at.dailyMinor).toBeGreaterThan(at.dailyMinor * 8);
  });
  const start = new Date(Math.ceil((Date.now() + 86400000) / 900000) * 900000), end = new Date(start.getTime() + 86400000);
  const ask = { level: "campaign", id: "123456", percent: 100, start: start.toISOString(), end: end.toISOString(), approvedTotalMinor: 10000, confirm: true };
  it("needs confirmation and the exact total, and never writes otherwise", async () => {
    graph.mockResolvedValue({ id: "123456", account_id: "123", name: "C", daily_budget: "5000" });
    await expect(createBoost(client(), "o", "u", { ...ask, confirm: false })).rejects.toThrow(/Confirme/);
    await expect(createBoost(client(), "o", "u", { ...ask, approvedTotalMinor: 9000 })).rejects.toThrow(/mudou/);
    expect(graph.mock.calls.some(c => c[4] === "POST")).toBe(false);
  });
  it("writes once, reads back and refuses an overlapping period", async () => {
    const saved: Record<string, unknown>[] = [], log: unknown[] = [];
    graph.mockImplementation(async (_c, path: string, params: Record<string, string>, _p, method) => {
      if (method === "POST") { saved.push({ id: "9", ...params, budget_value: Number(params.budget_value), time_start: Number(params.time_start), time_end: Number(params.time_end) }); return { id: "9" }; }
      return path.endsWith("/budget_schedules") ? { data: saved } : { id: "123456", account_id: "123", name: "C", daily_budget: "5000" };
    });
    expect((await createBoost(client(log), "o", "u", ask)).periods).toHaveLength(1);
    expect(saved[0]).toMatchObject({ budget_value: 5000, budget_value_type: "ABSOLUTE" });
    expect(log).toHaveLength(1);
    await expect(createBoost(client(), "o", "u", ask)).rejects.toThrow(/Já existe/);
    expect(saved).toHaveLength(1);
  });
  it("refuses an item of another ad account", async () => {
    graph.mockResolvedValue({ id: "123456", account_id: "456", daily_budget: "5000" });
    await expect(createBoost(client(), "o", "u", ask)).rejects.toThrow(/fora da conta/);
  });
});

describe("spend limits and minimum return", () => {
  it("follows the campaign budget kind", () => {
    expect(spendLimitFields({ dailyMinor: 10000, lifetimeMinor: 0 }, 20, 50)).toEqual({ daily_min_spend_target: "2000", daily_spend_cap: "5000" });
    expect(spendLimitFields({ dailyMinor: 0, lifetimeMinor: 10000 }, null, null, true)).toEqual({ lifetime_min_spend_target: "0", lifetime_spend_cap: String(NO_SPEND_CAP) });
    expect(() => spendLimitFields({ dailyMinor: 0, lifetimeMinor: 0 }, 5, null)).toThrow();
    expect(() => spendLimitFields({ dailyMinor: 1000, lifetimeMinor: 0 }, 50, null)).toThrow();
    expect(() => spendLimitFields({ dailyMinor: 10000, lifetimeMinor: 0 }, 50, 20)).toThrow();
    expect(spendTarget(String(NO_SPEND_CAP))).toBeNull();
    expect(spendTarget("2500")).toBe(25);
  });
  it("converts the return to Meta's scale", () => {
    expect(roasFloor(1.5)).toBe(15000);
    expect(readRoasFloor({ roas_average_floor: 15000 })).toBe(1.5);
    expect(() => roasFloor(0)).toThrow();
    expect(findGoal("WEBSITE", "OUTCOME_SALES", "VALUE", "PURCHASE")?.value).toBe("VALUE");
  });
  it("edits the return only on highest-value ad sets", async () => {
    const act = parseManagerAction({ action: "roas", level: "adset", id: "123456", minRoas: 2, confirm: true });
    graph.mockResolvedValue({ id: "123456", account_id: "123", name: "S", status: "PAUSED", optimization_goal: "LINK_CLICKS", campaign: {} });
    await expect(runManagerAction(client(), "o", "u", act)).rejects.toThrow(/maior valor/);
    graph.mockResolvedValue({ id: "123456", account_id: "123", name: "S", status: "PAUSED", optimization_goal: "VALUE", campaign: {} });
    await runManagerAction(client(), "o", "u", act);
    expect(graph.mock.calls.find(c => c[4] === "POST")?.[2]).toEqual({ bid_strategy: "LOWEST_COST_WITH_MIN_ROAS", bid_constraints: '{"roas_average_floor":20000}' });
    expect(() => parseManagerAction({ action: "limits", level: "adset", id: "123456", min: 5 })).toThrow(/Confirme/);
  });
});

describe("audiences of videos and forms", () => {
  it("builds the rules Meta documents", () => {
    expect(videoRule(["123456"], "video_view_50_percent")).toEqual([{ object_id: "123456", event_name: "video_view_50_percent" }]);
    expect(formRule(["555555"], "lead_generation_dropoff", 365, true).inclusions.rules[0]).toMatchObject({ retention_seconds: 90 * 86400, event_sources: [{ type: "lead" }, { type: "ig_lead_generation" }] });
    expect(() => videoRule([], "video_watched")).toThrow();
    expect(() => formRule(["555555"], "x", 30, false)).toThrow();
  });
  it("only accepts forms of the Page and falls back to Facebook alone", async () => {
    const ctx = { adAccountId: "act_123", pageId: "999999" } as never;
    await expect(createAudience(client(), "o", ctx, { name: "A", kind: "form", form_ids: ["444444"], form_event: "lead_generation_opened" })).rejects.toThrow(/desta Página/);
    graph.mockRejectedValueOnce(new MetaGraphError("recusou", true)).mockResolvedValueOnce({ id: "88888" });
    expect(await createAudience(client(), "o", ctx, { name: "A", kind: "form", form_ids: ["555555"], form_event: "lead_generation_opened" })).toMatchObject({ id: "88888", note: expect.stringContaining("Facebook") });
  });
});

describe("changes made at Meta", () => {
  const raw = { event_type: "update_ad_set_budget", event_time: "2026-12-20T10:00:00+0000", actor_name: "Ana", object_id: "123456", object_name: "Conjunto A", application_id: "1", extra_data: '{"old_value":2000,"new_value":3000,"currency":"BRL","type":"payment_amount"}' };
  it("translates and skips our own app", () => {
    const e = activityEntry(raw, "77")!;
    expect(e).toMatchObject({ title: "Orçamento do conjunto alterado", actor: "Ana", itemId: "123456" });
    expect(e.detail?.replace(/\u00a0/g, " ")).toBe('"Conjunto A" · R$ 20,00 → R$ 30,00');
    expect(activityEntry({ ...raw, application_id: "77" }, "77")).toBeNull();
    expect(activityEntry({ ...raw, extra_data: "{broken" }, "77")?.detail).toBe('"Conjunto A"');
  });
  it("falls back to one week when Meta refuses the longer window", async () => {
    graph.mockRejectedValueOnce(new MetaGraphError("param", true)).mockResolvedValueOnce({ data: [raw] });
    expect(await listMetaActivity(client(), "o")).toMatchObject({ days: 7, more: null, entries: [{ actor: "Ana" }] });
  });
});

describe("AI analysis covers the whole account", () => {
  it("sends every campaign and sums what exceeds the list", () => {
    const campaigns = Array.from({ length: ANALYZED_ONE_BY_ONE + 5 }, (_, i) => ({ id: String(i), name: `C${i}`, ...insightMetrics({ spend: 10, impressions: 100, clicks: 2 }) }));
    const report = { status: "ready", totals: sumInsights(campaigns), campaigns, campaignList: [{ id: "0", status: "ACTIVE", objective: "OUTCOME_LEADS", dailyBudget: 40, lifetimeBudget: null }], account: { id: "act_1" }, period: {}, errors: [], pixel: null, crm: null };
    const { budgetFocus } = analyticsPlan(report as never);
    expect(budgetFocus).toHaveLength(ANALYZED_ONE_BY_ONE + 1);
    expect(JSON.parse(String(budgetFocus[0].value))).toMatchObject({ status: "ACTIVE", objective: "OUTCOME_LEADS", dailyBudget: 40, spend: 10 });
    expect(JSON.parse(String(budgetFocus.at(-1)!.value)).spend).toBe(50);
  });
});
