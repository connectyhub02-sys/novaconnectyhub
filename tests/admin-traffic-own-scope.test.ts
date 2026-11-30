import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ from: vi.fn(), reader: vi.fn(), credentials: [] as Record<string, unknown>[] }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: (value: string) => value }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: mock.from }) }));
vi.mock("@/lib/analytics/platform-analytics", () => ({ platformGoogleReaderAccount: mock.reader, platformGoogleReadToken: vi.fn() }));
import { getAdminTrafficOverview, getClientTrafficOverview } from "@/lib/traffic/admin-traffic";
import { buildTrafficManagerPlan } from "@/lib/traffic/traffic-ai-manager";
const queries: { table: string; filters: unknown[][] }[] = [];
beforeEach(() => {
  queries.length = 0; mock.credentials = []; vi.clearAllMocks(); mock.reader.mockResolvedValue(null);
  mock.from.mockImplementation((table: string) => {
    const log = { table, filters: [] as unknown[][] }; queries.push(log);
    const query: Record<string, unknown> = {};
    for (const method of ["select", "eq", "in", "gte", "lte", "order", "limit", "is", "or"]) query[method] = (...args: unknown[]) => { log.filters.push([method, ...args]); return query; };
    query.then = (resolve: (result: unknown) => unknown) => resolve({ data: table === "integration_credentials" ? mock.credentials : [], error: null });
    query.maybeSingle = async () => ({ data: null, error: null });
    return query;
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("own-operation traffic", () => {
  it("never restores platform environment tokens or assets after client isolation", async () => {
    for (const [key, value] of Object.entries({
      GOOGLE_ADS_REFRESH_TOKEN: "platform-refresh", GOOGLE_ADS_CUSTOMER_ID: "2011480762",
      GOOGLE_ADS_CLIENT_ID: "app-client", GOOGLE_ADS_CLIENT_SECRET: "app-secret",
      GOOGLE_ADS_DEVELOPER_TOKEN: "developer", GOOGLE_ANALYTICS_MEASUREMENT_ID: "G-PLATFORM",
      GOOGLE_SEARCH_CONSOLE_SITE_URL: "https://platform.example/", META_ACCESS_TOKEN: "platform-meta",
      META_AD_ACCOUNT_ID: "act_123", FACEBOOK_PAGE_ID: "page-platform",
    })) vi.stubEnv(key, value);
    const providerFetch = vi.fn(() => { throw new Error("No company connection: provider must not be called"); });
    vi.stubGlobal("fetch", providerFetch);
    const result = await getClientTrafficOverview("5942ac0c-e39d-4fa9-a3cf-9caa5b55bff3");
    expect(Object.values(result.tracking).every(value => value === null)).toBe(true);
    expect(result.campaigns).toEqual([]);
    expect(providerFetch).not.toHaveBeenCalled();
  });
  it.each([null, "AW-123"])("keeps an online advertiser without activity separate from conversion setup (%s)", async (conversionId) => {
    const overview = await getAdminTrafficOverview(null);
    const google = overview.paidProviders.find(provider => provider.platform === "Google")!;
    google.status = "online";
    delete google.setupReason;
    overview.tracking.googleAdsCustomerId = "2011480762";
    overview.tracking.googleAdsConversionId = conversionId;
    const plan = buildTrafficManagerPlan(overview, "google");
    expect(plan.assessment).toBe("waiting_data");
    expect(plan.score).toBeNull();
    expect(plan.diagnostics.find(item => item.label === "Conexão")?.value).toBe("Online");
    expect(plan.recommendations.some(item => item.id === "tracking")).toBe(conversionId === null);
    expect(plan.recommendations.some(item => item.id === "sync-source")).toBe(false);
  });
  it("does not withhold campaign activity because conversion setup is missing", async () => {
    const overview = await getAdminTrafficOverview(null);
    const google = overview.paidProviders.find(provider => provider.platform === "Google")!;
    google.status = "online";
    delete google.setupReason;
    google.impressions = 100;
    google.clicks = 5;
    overview.tracking.googleAdsConversionId = null;
    const plan = buildTrafficManagerPlan(overview, "google");
    expect(plan.assessment).toBeUndefined();
    expect(plan.score).not.toBeNull();
    expect(plan.recommendations.some(item => item.id === "tracking")).toBe(true);
  });
  it("keeps real API failures out of the waiting-for-activity state", async () => {
    const overview = await getAdminTrafficOverview(null);
    const google = overview.paidProviders.find(provider => provider.platform === "Google")!;
    google.status = "offline";
    delete google.setupReason;
    const plan = buildTrafficManagerPlan(overview, "google");
    expect(plan.assessment).toBeUndefined();
    expect(plan.recommendations.some(item => item.id === "sync-source" && item.priority === "critical")).toBe(true);
  });
  it("reports a manager connection as requiring an advertiser instead of ready for campaign analysis", async () => {
    const organizationId = "c5b8e371-b60d-4a17-94da-0a93e69a285d";
    mock.credentials = Object.entries({ GOOGLE_ADS_CLIENT_ID: "client", GOOGLE_ADS_CLIENT_SECRET: "secret", GOOGLE_ADS_REFRESH_TOKEN: "refresh", GOOGLE_ADS_CUSTOMER_ID: "5753432299" }).map(([env_name, encrypted_value]) => ({ env_name, encrypted_value, scope: "organization", organization_id: organizationId }));
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "https://oauth2.googleapis.com/token") return Response.json({ access_token: "access" });
      const query = JSON.parse(String(init?.body)).query as string;
      if (query.includes("FROM campaign")) return Response.json({ error: { message: "REQUESTED_METRICS_FOR_MANAGER" } }, { status: 400 });
      if (query.includes("customer.manager")) return Response.json({ results: [{ customer: { manager: true, descriptiveName: "ConnectyHub" } }] });
      throw new Error("Unexpected provider request");
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await getAdminTrafficOverview(organizationId);
    const google = result.paidProviders.find(provider => provider.platform === "Google");
    expect(google?.status).toBe("warning");
    expect(google?.detail).toContain("conta anunciante");
    expect(result.warnings).toContain(google?.detail);
    expect(result.campaigns).toEqual([]);
    const plan = buildTrafficManagerPlan(result, "google");
    expect(plan.status).toBe("attention");
    expect(plan.assessment).toBe("configuration");
    expect(plan.recommendations.every(item => item.priority !== "critical")).toBe(true);
    expect(plan.recommendations.map(item => item.id)).toEqual(expect.arrayContaining(["sync-source", "tracking"]));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("scopes snapshots and lead attribution to the internal company", async () => {
    await getAdminTrafficOverview("c5b8e371-b60d-4a17-94da-0a93e69a285d");
    for (const table of ["leads", "integration_metric_snapshots"]) {
      const reads = queries.filter(query => query.table === table); expect(reads.length).toBeGreaterThan(0);
      expect(reads.every(query => query.filters.some(filter => filter[0] === "eq" && filter[1] === "organization_id" && filter[2] === "c5b8e371-b60d-4a17-94da-0a93e69a285d"))).toBe(true);
    }
  });
  it("does not read the cross-company lead base when internal scope is absent", async () => {
    const result = await getAdminTrafficOverview(null); expect(queries.some(query => query.table === "leads")).toBe(false); expect(result.leadAttribution.total).toBe(0);
  });
});
