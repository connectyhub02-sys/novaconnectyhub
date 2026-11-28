import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ token: vi.fn(), streams: vi.fn(), google: vi.fn(), sites: vi.fn(), inspect: vi.fn(), maps: vi.fn(), ads: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: m.token }));
vi.mock("@/lib/google/service-discovery", () => ({ analyticsStreams: m.streams, googleRead: m.google, hasGoogleScope: (s: string[], scope: string) => s.includes(scope) }));
vi.mock("@/lib/analytics/search-explorer", () => ({ searchSites: m.sites, searchInspect: m.inspect, searchSitemaps: m.maps, urlBelongsToSite: (url: string, site: string) => url.startsWith(site) }));
vi.mock("@/lib/google/growth-ads", () => ({ growthAdsContext: m.ads, conversionFields: "conversion_action.id" }));
import { growthReadiness } from "@/lib/google/growth-readiness";
const site = "https://www.connectyhub.com.br/", org = "own-org", id = "1234567890";
const metadata = { selected_customer_id: id, analytics_property_id: "123", analytics_stream_id: "properties/123/dataStreams/456", search_console_site_url: site };
const scopes = ["analytics.readonly", "webmasters.readonly", "adwords"];
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn() };
const client = { from: vi.fn(() => query) }, fetchMock = vi.fn();
beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock);
  m.token.mockResolvedValue({ token: "secret", integration: { metadata, scopes } });
  m.streams.mockResolvedValue([{ id: metadata.analytics_stream_id, measurementId: "G-ABCD123", url: site }]);
  m.google.mockResolvedValue({}); m.sites.mockResolvedValue([{ siteUrl: site }]);
  m.inspect.mockResolvedValue({ indexStatusResult: { verdict: "PASS", coverageState: "Indexada" } }); m.maps.mockResolvedValue([{ errors: "0" }]);
  m.ads.mockResolvedValue({ customerId: id, account: { manager: false, status: "ENABLED", conversionTrackingSetting: { conversionTrackingId: "12345678", googleAdsConversionCustomer: `customers/${id}` } }, read: m.read });
  m.read.mockResolvedValue({}); query.maybeSingle.mockResolvedValue({ data: null });
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ rows: [{ dimensionValues: [{ value: "page_view" }], metricValues: [{ value: "35" }] }] })));
});
afterEach(() => vi.unstubAllGlobals());
describe("Google readiness reflects evidence independently", () => {
  it("shows valid empty Ads as connected, with conversion setup pending and actual GA collection", async () => {
    const r = await growthReadiness(client as never, org, true, site);
    expect(r.checks.find(c => c.id === "ads-data")).toMatchObject({ state: "ready", detail: expect.stringContaining("Nenhuma campanha") });
    expect(r.checks.find(c => c.id === "ads-conversion")?.state).toBe("pending");
    expect(r.checks.find(c => c.id === "collection")).toMatchObject({ state: "ready", detail: expect.stringContaining("35 visualização") });
    expect(r.checks.find(c => c.id === "analytics-ads-link")?.state).toBe("optional");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).dimensionFilter.filter).toEqual({ fieldName: "streamId", stringFilter: { matchType: "EXACT", value: "456" } });
    expect(r.adsConversionId).toBe("AW-12345678"); expect(r.canPrepareAds).toBe(true);
    expect(m.token).toHaveBeenCalledWith(client, org, null); expect(query.eq).toHaveBeenCalledWith("organization_id", org);
  });
  it("keeps Search and Ads results when Analytics fails; never includes raw provider errors", async () => {
    m.streams.mockRejectedValue(new Error("secret google payload"));
    const r = await growthReadiness(client as never, org, false, site);
    expect(r.checks.find(c => c.id === "analytics")?.state).toBe("error");
    expect(r.checks.find(c => c.id === "index")?.state).toBe("ready");
    expect(r.checks.find(c => c.id === "ads")?.state).toBe("ready"); expect(JSON.stringify(r)).not.toContain("secret");
  });
  it("does not inspect a selected property that does not include the operation's site", async () => {
    m.token.mockResolvedValue({ token: "secret", integration: { metadata: { ...metadata, search_console_site_url: "https://foreign.test/" }, scopes } });
    m.sites.mockResolvedValue([{ siteUrl: "https://foreign.test/" }]);
    const r = await growthReadiness(client as never, org, false, site);
    expect(r.checks.find(c => c.id === "search")?.state).toBe("pending"); expect(m.inspect).not.toHaveBeenCalled(); expect(m.maps).not.toHaveBeenCalled();
  });
  it("never offers a stale saved conversion when live Ads access fails", async () => {
    m.token.mockResolvedValue({ token: "secret", integration: { metadata: { ...metadata, prepared_ads_conversion: { customerId: id, resourceName: `customers/${id}/conversionActions/1`, adsConversionId: "AW-12345678", label: "label_1", event: "begin_checkout" } }, scopes } });
    m.ads.mockRejectedValue(new Error("expired"));
    const r = await growthReadiness(client as never, org, false, site);
    expect(r.prepared).toBeNull(); expect(r.canPrepareAds).toBe(false); expect(r.adsConversionId).toBeNull();
  });
});
