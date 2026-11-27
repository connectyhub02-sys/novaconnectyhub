import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { analyticsExplorer } from "@/lib/analytics/analytics-explorer";
import { reportRange, reportOffset, reportCsv } from "@/lib/analytics/report-catalog";
import { searchExplorer, searchInspect, urlBelongsToSite } from "@/lib/analytics/search-explorer";
import { resolveLeadTechnicalTracking } from "@/lib/client-os/lead-technical-profile";
const fetchMock = vi.fn();
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
describe("report ranges and exports", () => {
  it("compares equal inclusive periods across a leap month", () => {
    expect(reportRange(new URLSearchParams({ start: "2024-03-01", end: "2024-03-03" }), new Date("2024-04-01"))).toEqual({ startDate: "2024-03-01", endDate: "2024-03-03", previousStart: "2024-02-27", previousEnd: "2024-02-29" });
  });
  it.each([{ start: "2024-02-30" }, { start: "2025-01-02", end: "2025-01-01" }, { end: "9999-01-01" }, { start: "2020-01-01", end: "2025-01-01" }])("rejects invalid ranges %j", params => expect(() => reportRange(new URLSearchParams(params as Record<string, string>), new Date("2025-02-01"))).toThrow());
  it.each(["-100", "1", "100001", "1e2", "0 OR 1=1"])("rejects invalid paging %s", offset => expect(() => reportOffset(new URLSearchParams({ offset }))).toThrow());
  it("neutralizes spreadsheet formulas and escapes quoted values", () => {
    const csv = reportCsv([{ key: "value", label: "Valor" }], [["=CMD()"], ['a"b'], ["\t@evil"], ["normal"]]);
    expect(csv).toContain('"\'=CMD()"'); expect(csv).toContain('"a""b"'); expect(csv).toContain('"\'\t@evil"');
  });
});
describe("Analytics explorer", () => {
  it("restricts every historical query to the platform host filter and pages the detail only", async () => {
    fetchMock.mockImplementation(async () => reply({ rows: [], rowCount: 0 }));
    await analyticsExplorer("token", "12", new URLSearchParams({ report: "sources", offset: "100" }), ["app.test"]);
    const bodies = fetchMock.mock.calls.map(call => JSON.parse(call[1].body));
    expect(bodies).toHaveLength(3); expect(bodies.every(body => body.dimensionFilter.filter.inListFilter.values[0] === "app.test")).toBe(true);
    expect(bodies[0].offset).toBe(100); expect(bodies[1].dimensions).toBeUndefined(); expect(bodies[2].dimensions).toBeUndefined();
  });
  it("does not label a failed comparison as zero", async () => {
    fetchMock.mockResolvedValueOnce(reply({ rows: [], rowCount: 0 })).mockResolvedValueOnce(reply({ rows: [] })).mockResolvedValueOnce(reply({}, 403));
    const result = await analyticsExplorer("token", "12", new URLSearchParams({ report: "events" }));
    expect(result.previous).toEqual([]); expect(result.notices.join()).toContain("indisponíveis");
  });
  it.each(["../other", "12:runReport"])("rejects injected property paths %s", async property => { await expect(analyticsExplorer("token", property, new URLSearchParams())).rejects.toThrow(); expect(fetchMock).not.toHaveBeenCalled(); });
  it("rejects prototype keys as reports", async () => { await expect(analyticsExplorer("token", "12", new URLSearchParams({ report: "toString" }))).rejects.toThrow(); expect(fetchMock).not.toHaveBeenCalled(); });
  it("does not add unsupported hostname filters or historical dates to realtime", async () => {
    fetchMock.mockImplementation(async () => reply({ rows: [] }));
    const result = await analyticsExplorer("token", "12", new URLSearchParams({ report: "realtime" }), ["app.test"]);
    expect(fetchMock).toHaveBeenCalledTimes(2); for (const [, options] of fetchMock.mock.calls) { const body = JSON.parse(options.body); expect(body.dateRanges).toBeUndefined(); expect(body.dimensionFilter).toBeUndefined(); }
    expect(result.notices[0]).toContain("toda a propriedade");
  });
});
describe("Search Console explorer", () => {
  it.each(["https://evil.test/", "https://example.com.evil.test/", "https://user:secret@example.com/", "file:///etc/passwd"])("rejects inspection outside selected property %s", async url => {
    await expect(searchInspect("token", "sc-domain:example.com", url)).rejects.toThrow("propriedade"); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("allows subdomains only for a domain property and honors URL prefix paths", () => {
    expect(urlBelongsToSite("https://shop.example.com/a", "sc-domain:example.com")).toBe(true);
    expect(urlBelongsToSite("https://example.com/other", "https://example.com/store/")).toBe(false);
    expect(urlBelongsToSite("https://example.com/store/a", "https://example.com/store/")).toBe(true);
  });
  it("keeps saved site encoded and applies filters to totals and comparison", async () => {
    fetchMock.mockImplementation(async () => reply({ rows: [] }));
    await searchExplorer("token", "https://example.com/store/", new URLSearchParams({ report: "page", query: "shoes", type: "web", offset: "100" }));
    expect(fetchMock.mock.calls.every(call => String(call[0]).includes(encodeURIComponent("https://example.com/store/")))).toBe(true);
    const bodies = fetchMock.mock.calls.map(call => JSON.parse(call[1].body));
    expect(bodies.every(body => body.dimensionFilterGroups[0].filters[0].expression === "shoes" && body.dataState === "final")).toBe(true);
    expect(bodies[0].startRow).toBe(100); expect(bodies[1].startRow).toBe(0);
  });
});
describe("lead CRM observations", () => {
  it("uses latest push consent even when denied, and keeps recorded origin and device", () => {
    const result = resolveLeadTechnicalTracking({}, [
      { event_type: "push_permission_status", occurred_at: "2026-11-27T12:00:00Z", payload: { metadata: { permission: "denied" } } },
      { event_type: "push_permission_status", occurred_at: "2026-11-26T12:00:00Z", payload: { permission: "granted", metadata: { device_type: "mobile", utm_campaign: "launch", utm_medium: "social", referrer: "https://example.com/", page_path: "/planos" } } },
    ]);
    expect(result).toMatchObject({ pushPermission: "denied", device: "mobile", campaign: "launch", medium: "social", referrer: "https://example.com/", landingPage: "/planos" });
  });
  it("does not invent consent or location when none was collected", () => expect(resolveLeadTechnicalTracking({}, [])).toMatchObject({ pushPermission: null, location: null }));
});
