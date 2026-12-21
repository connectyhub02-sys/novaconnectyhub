import { describe, expect, it } from "vitest";
import { BASE_URL_TAGS, extraUrlTags, parseExtraUrlTags, withUrlTags } from "@/lib/meta/ad-options";
import { VIDEO_VIEWS_GOAL, findGoal, objectiveChoices, parseDayparts } from "@/lib/meta/ad-structure";
import { historyEntry } from "@/lib/meta/ads-history-model";
import { duePeriod, parseReport, reportMessage } from "@/lib/meta/ads-reports-model";

describe("URL parameters", () => {
  it("keeps the base and adds the owner's own", () => {
    expect(parseExtraUrlTags(" ?utm_term=verao&cupom=PROMO10& ")).toBe("utm_term=verao&cupom=PROMO10");
    expect(withUrlTags("cupom=X")).toBe(`${BASE_URL_TAGS}&cupom=X`);
    expect(withUrlTags("")).toBe(BASE_URL_TAGS);
    expect(parseExtraUrlTags("criativo={{ad.name}}")).toBe("criativo={{ad.name}}");
    expect(extraUrlTags(`${BASE_URL_TAGS}&cupom=X`)).toBe("cupom=X");
  });
  it("refuses replacing the attribution parameters, spaces and repeats", () => {
    expect(() => parseExtraUrlTags("utm_campaign=x")).toThrow(/já é usado/);
    expect(() => parseExtraUrlTags("a=b c")).toThrow(/nome=valor/);
    expect(() => parseExtraUrlTags("a=1&a=2")).toThrow(/duas vezes/);
    expect(() => parseExtraUrlTags("semvalor")).toThrow(/nome=valor/);
  });
});

describe("dayparting", () => {
  it("turns bands into Meta's adset_schedule", () => {
    expect(parseDayparts([{ days: [5, 1, 1], startHour: 9, endHour: 18 }])).toEqual([{ start_minute: 540, end_minute: 1080, days: [1, 5] }]);
    expect(parseDayparts(undefined)).toBeNull();
    expect(parseDayparts([])).toEqual([]);
  });
  it("refuses empty days and bands under one hour", () => {
    expect(() => parseDayparts([{ days: [], startHour: 9, endHour: 18 }])).toThrow(/dias/);
    expect(() => parseDayparts([{ days: [1], startHour: 9, endHour: 9 }])).toThrow(/1 hora/);
    expect(() => parseDayparts([{ days: [7], startHour: 9, endHour: 10 }])).toThrow(/dias/);
  });
});

describe("new objectives and destinations", () => {
  it("offers video views in awareness and the Instant Experience destination", () => {
    expect(findGoal("WEBSITE", "OUTCOME_AWARENESS", VIDEO_VIEWS_GOAL)?.value).toBe("THRUPLAY");
    expect(objectiveChoices.INSTANT_EXPERIENCE.map(c => c.objective)).toEqual(["OUTCOME_TRAFFIC", "OUTCOME_AWARENESS"]);
    expect(findGoal("WHATSAPP", "OUTCOME_AWARENESS", VIDEO_VIEWS_GOAL)).toBeNull();
  });
});

describe("change history", () => {
  const row = (event_type: string, metadata: unknown) => ({ id: "1", created_at: "2026-12-20T12:00:00Z", event_type, metadata });
  it("describes each change in plain words", () => {
    expect(historyEntry(row("meta_adset_budget", { id: "123456", change: { daily_budget: "5000" }, before: { name: "Conjunto A" }, after: { name: "Conjunto A" }, confirmed: true }), "Ana"))
      .toMatchObject({ title: "Conjunto orçamento alterado", actor: "Ana", itemId: "123456", uncertain: false, detail: expect.stringContaining("R$") });
    expect(historyEntry(row("meta_campaign_pause", { campaign_id: "987654", confirmed: false }), "Max")).toMatchObject({ title: "Campanha pausada", uncertain: true });
    expect(historyEntry(row("meta_rule_create", {}), "Ana")?.title).toBe("Regra automática criada");
    expect(historyEntry(row("billing_x", {}), "Ana")).toBeNull();
    expect(historyEntry(row("meta_unknown_thing", {}), "Ana")).toBeNull();
  });
});

describe("saved reports", () => {
  it("keeps only known settings", () => {
    const r = parseReport({ name: " Semanal ", schedule: "weekly", config: { level: "adset", preset: "sales", columns: ["spend", "x-y", 3], breakdown: "age", datePreset: "custom", filter: "active" } });
    expect(r).toEqual({ name: "Semanal", schedule: "weekly", config: { level: "adset", preset: "sales", columns: ["spend"], breakdown: "age", datePreset: "last_7d", filter: "active" } });
    expect(() => parseReport({ name: "x" })).toThrow(/nome/);
    expect(parseReport({ name: "ok", schedule: "hourly" }).schedule).toBe("none");
  });
  it("runs at 8h São Paulo, once per period", () => {
    const monday9 = new Date("2026-12-21T12:00:00Z"); // 09:00 in São Paulo, a Monday
    expect(duePeriod("weekly", monday9, null)).toEqual({ since: "2026-12-14", until: "2026-12-20", key: "2026-12-14:2026-12-20" });
    expect(duePeriod("weekly", monday9, "2026-12-14:2026-12-20")).toBeNull();
    expect(duePeriod("daily", monday9, null)?.key).toBe("2026-12-20:2026-12-20");
    expect(duePeriod("daily", new Date("2026-12-21T10:00:00Z"), null)).toBeNull(); // 07:00 local
    expect(duePeriod("weekly", new Date("2026-12-22T12:00:00Z"), null)).toBeNull(); // Tuesday
    expect(duePeriod("none", monday9, null)).toBeNull();
  });
  it("writes a short WhatsApp summary", () => {
    const text = reportMessage({ reportName: "Semanal", company: "Loja", since: "2026-12-14", until: "2026-12-20", panelUrl: "https://x/p",
      totals: { spend: 100, results: 4, resultLabel: "Leads", impressions: 1000, linkClicks: 50 }, top: [{ name: "Campanha A", spend: 100, results: 4, label: "Leads" }] });
    expect(text).toContain("*Semanal* — Loja");
    expect(text).toContain("de 14/12 a 20/12");
    expect(text).toMatch(/Leads: \*4\* \(R\$\s25,00 cada\)/);
    expect(text).toContain("• Campanha A");
    expect(text.length).toBeLessThanOrEqual(2900);
  });
});
