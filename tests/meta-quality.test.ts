import { describe, expect, it } from "vitest";
import { missingKeys, numberQuality, parsePixelQuality, pixelScore, sendingState } from "@/lib/meta/number-quality";
describe("WhatsApp number quality", () => {
  it("explains every answer of Meta, including UNKNOWN for numbers without a rating yet", () => {
    expect(["GREEN", "YELLOW", "RED", "UNKNOWN", "NA", "", undefined].map(r => numberQuality(r).label)).toEqual(["Alta", "Média", "Baixa", "Sem nota ainda", "Sem nota ainda", "Indisponível", "Indisponível"]);
    expect(sendingState("LIMITED")).toEqual({ label: "Limitado", tone: "warn" });
    expect(sendingState(undefined).tone).toBe("none");
  });
});
describe("Pixel quality", () => {
  const body = { web: [
    { event_name: "PageView", event_match_quality: { composite_score: 4.24, match_key_feedback: [{ identifier: "user_agent", coverage: { percentage: 100 } }] } },
    { event_name: "Purchase", event_match_quality: { composite_score: 8.6, match_key_feedback: [{ identifier: "email", coverage: { percentage: 92 } }, { identifier: "phone", coverage: { percentage: 30 } }], diagnostics: [{ name: "Empty IP", percentage: 12 }] }, event_coverage: { percentage: 81.4, goal_percentage: 75 }, data_freshness: { upload_frequency: "real_time" } }] };
  it("puts sales first and reads scores, coverage and notices", () => {
    const [purchase, view] = parsePixelQuality(body);
    expect(purchase).toMatchObject({ event: "Purchase", score: 8.6, serverCoverage: 81, serverGoal: 75, realTime: true, issues: [{ name: "Empty IP", percent: 12 }] });
    expect(missingKeys(purchase)).toEqual(["Telefone", "Clique no anúncio (fbc)"]);
    expect(view).toMatchObject({ score: 4.2, serverCoverage: null, realTime: null });
    expect([8.6, 6, 4.2, 1, null].map(s => pixelScore(s).label)).toEqual(["Ótima", "Boa", "Regular", "Baixa", "Sem nota ainda"]);
  });
  it("accepts Meta's empty answer and a missing score", () => {
    expect(parsePixelQuality({})).toEqual([]);
    expect(parsePixelQuality({ web: [{ event_name: "Lead" }] })[0]).toMatchObject({ score: null, keys: [] });
  });
});
