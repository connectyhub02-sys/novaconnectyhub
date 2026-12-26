import { afterEach, expect, it, vi } from "vitest";
import { adsenseState, everyDay, loadSearch, loadVisits } from "@/lib/google/hub-overview";
afterEach(() => vi.unstubAllGlobals());
const now = new Date("2026-12-25T15:00:00Z");

it("says apart what is approved: the account or the site", () => {
  const waiting = adsenseState({ state: "READY" }, [{ domain: "a.com", state: "GETTING_READY" }], "a.com");
  expect(waiting).toMatchObject({ state: "waiting", title: "Site em análise pelo Google" }); expect(waiting.detail).toContain("conta está aprovada");
  expect(adsenseState({ state: "READY" }, [{ domain: "a.com", state: "READY" }], "a.com").state).toBe("ok");
  expect(adsenseState({ state: "READY" }, [], "a.com").state).toBe("action");
  expect(adsenseState({ state: "GETTING_READY" }, [], null).title).toBe("Conta em análise");
});
it("puts a zero on days without data", () => expect(everyDay("2026-02-27", "2026-03-01")).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]));
it("compares whole periods of the same size", async () => {
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => { const b = JSON.parse(init.body); bodies.push(b); return { ok: true, json: async () => b.startDate ? { rows: [] } : b.dimensions?.[0].name === "date" ? { rows: [{ dimensionValues: [{ value: "20261224" }], metricValues: [{ value: "9" }] }] } : { rows: [{ dimensionValues: [{ value: "Direct" }], metricValues: [{ value: "12" }, { value: "8" }, { value: "30" }, { value: "0.5" }] }] } }; }));
  const v = await loadVisits("t", "1", 7, ["x.com"], now);
  expect(bodies.slice(0, 2).map(b => b.dateRanges)).toEqual([[{ startDate: "2026-12-18", endDate: "2026-12-24" }], [{ startDate: "2026-12-11", endDate: "2026-12-17" }]]);
  expect(v.daily).toHaveLength(7); expect(v.daily.at(-1)).toEqual({ day: "2026-12-24", visits: 9 }); expect(v.channels[0].name).toBe("Direto"); expect(v.now).toBe(12);
  await loadSearch("t", "https://x.com/", 7, now);
  expect(bodies.at(-1)).toMatchObject({ startDate: "2026-12-16", endDate: "2026-12-22" });
});
it("explains a refusal without the raw answer of Google", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 403 })));
  await expect(loadSearch("t", "https://x.com/", 7, now)).rejects.toThrow("negou a leitura do Search Console");
});
