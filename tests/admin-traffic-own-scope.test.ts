import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ from: vi.fn(), reader: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: mock.from }) }));
vi.mock("@/lib/analytics/platform-analytics", () => ({ platformGoogleReaderAccount: mock.reader, platformGoogleReadToken: vi.fn() }));
import { getAdminTrafficOverview } from "@/lib/traffic/admin-traffic";
const queries: { table: string; filters: unknown[][] }[] = [];
beforeEach(() => {
  queries.length = 0; vi.clearAllMocks(); mock.reader.mockResolvedValue(null);
  mock.from.mockImplementation((table: string) => {
    const log = { table, filters: [] as unknown[][] }; queries.push(log);
    const query: Record<string, unknown> = {};
    for (const method of ["select", "eq", "in", "gte", "lte", "order", "limit", "is", "or"]) query[method] = (...args: unknown[]) => { log.filters.push([method, ...args]); return query; };
    query.then = (resolve: (result: unknown) => unknown) => resolve({ data: [], error: null });
    query.maybeSingle = async () => ({ data: null, error: null });
    return query;
  });
});
describe("own-operation traffic", () => {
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
