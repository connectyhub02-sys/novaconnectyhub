import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ from: vi.fn(), reader: vi.fn(), credentials: [] as Record<string, unknown>[] }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: (value: string) => value }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: mock.from }) }));
vi.mock("@/lib/analytics/platform-analytics", () => ({ platformGoogleReaderAccount: mock.reader, platformGoogleReadToken: vi.fn() }));
import { getAdminTrafficOverview } from "@/lib/traffic/admin-traffic";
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
afterEach(() => vi.unstubAllGlobals());
describe("own-operation traffic", () => {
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
