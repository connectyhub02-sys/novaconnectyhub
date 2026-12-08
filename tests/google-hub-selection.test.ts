import { describe, it, expect, vi } from "vitest";
import { NextResponse } from "next/server";
import { serverModuleHarness } from "./helpers/server-module-harness";
function setup(scopes: string[], extraMetadata: Record<string, unknown> = {}) {
  const update = vi.fn();
  const query = { update: (value: unknown) => { update(value); return query; }, eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), maybeSingle: async () => ({ data: { id: "integration" } }) };
  const properties = vi.fn(async () => [{ id: "123", name: "Own" }]);
  const streams = vi.fn(async () => [{ id: "properties/123/dataStreams/4", measurementId: "G-ABCD", name: "Web", url: "https://own.test" }]);
  const sites = vi.fn(async () => [{ siteUrl: "https://own.test/" }]);
  const token = vi.fn(async () => ({ token: "grant", integration: { id: "integration", updated_at: "before", scopes, metadata: { selected_customer_id: "555", analytics_property_id: "old-property", search_console_site_url: "https://old.test/", ...extraMetadata } } }));
  const route = serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/hub/route")>("src/app/api/dashboard/integrations/google/hub/route.ts", {
    "next/server": { NextResponse },
    "@/lib/google/hub-access": { googleHubAccess: async () => ({ client: { from: () => query }, organizationId: "own" }) },
    "@/lib/analytics/organization-analytics": { organizationAnalyticsToken: token, listAnalyticsProperties: properties, OrganizationAnalyticsError: class extends Error { constructor(message: string, public status = 422) { super(message); } } },
    "@/lib/analytics/search-explorer": { searchSites: sites },
    "@/lib/google/service-discovery": { analyticsStreams: streams, hasGoogleScope: (list: string[], scope: string) => list.includes(scope) },
    "@/lib/google/store-tag-policy": {},
    "@/lib/security/public-request-guard": { validatePublicWriteRequest: () => ({ ok: true }) },
    "@/lib/client-os/dashboard-route-scope": { statusForDashboardCompanyScopeError: () => 422 },
  }, [], { Error });
  const post = (body: unknown) => route.POST(new Request("https://app.test/hub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return { post, update, properties, streams, sites, token, query };
}
describe("independent Google setup", () => {
  it("rejects excluded Analytics and Search resources before provider reads or writes", async () => {
    const s = setup(["analytics.readonly", "webmasters.readonly"], { resource_exclusions: { analytics: ["123"], search: ["https://own.test/"] } });
    for (const body of [{ action: "analytics", propertyId: "123", streamId: "properties/123/dataStreams/4" }, { action: "search", siteUrl: "https://own.test/" }]) {
      expect(await (await s.post(body)).json()).toMatchObject({ error: "Este recurso foi excluído desta operação." });
    }
    expect(s.properties).not.toHaveBeenCalled(); expect(s.streams).not.toHaveBeenCalled(); expect(s.sites).not.toHaveBeenCalled(); expect(s.update).not.toHaveBeenCalled();
  });
  it("saves Search Console without requiring Analytics and preserves previous assets", async () => {
    const s = setup(["webmasters.readonly"]);
    expect((await s.post({ action: "search", siteUrl: "https://own.test/" })).status).toBe(200);
    expect(s.properties).not.toHaveBeenCalled(); expect(s.streams).not.toHaveBeenCalled();
    expect(s.token.mock.calls[0]).toEqual([expect.anything(), "own", "webmasters.readonly"]);
    expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ metadata: { analytics_property_id: "old-property", selected_customer_id: "555", search_console_site_url: "https://own.test/" } }));
    expect(s.query.eq).toHaveBeenCalledWith("organization_id", "own");
    expect(s.query.eq).toHaveBeenCalledWith("updated_at", "before");
  });
  it("saves Analytics without querying or replacing Search Console", async () => {
    const s = setup(["analytics.readonly"]);
    expect((await s.post({ action: "analytics", propertyId: "123", streamId: "properties/123/dataStreams/4", siteUrl: "https://ignored.test" })).status).toBe(200);
    expect(s.sites).not.toHaveBeenCalled();
    expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ analytics_property_id: "123", search_console_site_url: "https://old.test/", selected_customer_id: "555" }) }));
  });
  it("refuses an inaccessible Search Console property without partial saves", async () => {
    const s = setup(["webmasters.readonly"]);
    expect((await s.post({ action: "search", siteUrl: "https://foreign.test/" })).status).toBe(422);
    expect(s.update).not.toHaveBeenCalled();
  });
  it("refuses an unknown operation before consulting Google", async () => {
    const s = setup([]);
    expect((await s.post({ action: "activate-everything" })).status).toBe(422);
    expect(s.token).not.toHaveBeenCalled(); expect(s.update).not.toHaveBeenCalled();
  });
});
