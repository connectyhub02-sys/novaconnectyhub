import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/client-os/guided-oauth", () => ({ loadGoogleGuidedOAuthConfig: async () => ({ clientId: "client", clientSecret: "secret" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "org-refresh" }));
import { listAnalyticsProperties, organizationAnalyticsToken, organizationAnalyticsReport, selectAnalyticsProperty } from "@/lib/analytics/organization-analytics";
const fetchMock = vi.fn();
beforeEach(() => { vi.stubGlobal("fetch", fetchMock); fetchMock.mockReset(); });
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function database(status = "connected", credential = true) {
  const filters: unknown[][] = [];
  const update = vi.fn();
  const from = vi.fn((table: string) => {
    const query = { select: vi.fn(() => query), eq: vi.fn((...args) => { filters.push([table, ...args]); return query; }), update: vi.fn((data) => { update(data); return query; }),
      maybeSingle: vi.fn(async () => ({ error: null, data: table === "organization_integrations" ? { id: "connection", status, updated_at: "old", metadata: { unrelated: true }, scopes: ["https://www.googleapis.com/auth/analytics.readonly"] } : credential ? { encrypted_value: "encrypted" } : null })) };
    return query;
  });
  return { client: { from } as unknown as Parameters<typeof organizationAnalyticsToken>[0], filters, update };
}
describe("Organization Analytics", () => {
  it("never falls back to platform credentials when the organization is disconnected", async () => {
    const db = database("disconnected");
    await expect(organizationAnalyticsToken(db.client, "org-a")).rejects.toThrow("Conecte");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("scopes the refresh token to the organization and provider", async () => {
    const db = database(); fetchMock.mockResolvedValue(reply({ access_token: "access" }));
    await organizationAnalyticsToken(db.client, "org-a");
    expect(db.filters).toContainEqual(["integration_credentials", "scope", "organization"]);
    expect(db.filters).toContainEqual(["integration_credentials", "organization_id", "org-a"]);
    expect(db.filters).toContainEqual(["integration_credentials", "integration_id", "google-ads"]);
  });
  it("does not use platform tokens when an organization's token is missing", async () => {
    await expect(organizationAnalyticsToken(database("connected", false).client, "org-a")).rejects.toThrow("Reconecte");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("reads all pages of authorized properties", async () => {
    fetchMock.mockResolvedValueOnce(reply({ accountSummaries: [{ propertySummaries: [{ property: "properties/12", displayName: "First" }] }], nextPageToken: "next" }))
      .mockResolvedValueOnce(reply({ accountSummaries: [{ propertySummaries: [{ property: "properties/34", displayName: "Second" }] }] }));
    expect(await listAnalyticsProperties("token")).toEqual([{ id: "12", name: "First" }, { id: "34", name: "Second" }]);
    expect(String(fetchMock.mock.calls[1][0])).toContain("pageToken=next");
  });
  it("refuses a property outside the authorized Google account before persisting", async () => {
    const db = database();
    fetchMock.mockResolvedValueOnce(reply({ access_token: "access" })).mockResolvedValueOnce(reply({ accountSummaries: [] }));
    await expect(selectAnalyticsProperty(db.client, "org-a", "99")).rejects.toThrow("fora da conexão");
    expect(db.update).not.toHaveBeenCalled();
  });
  it("retains existing connection metadata and protects concurrent reconnects", async () => {
    const db = database();
    fetchMock.mockResolvedValueOnce(reply({ access_token: "access" })).mockResolvedValueOnce(reply({ accountSummaries: [{ propertySummaries: [{ property: "properties/12", displayName: "Site" }] }] }));
    await selectAnalyticsProperty(db.client, "org-a", "12");
    expect(db.update.mock.calls[0][0].metadata).toEqual({ unrelated: true, analytics_property_id: "12", analytics_property_name: "Site" });
    expect(db.filters).toContainEqual(["organization_integrations", "updated_at", "old"]);
  });
  it("rejects injected property paths without a provider call", async () => {
    await expect(organizationAnalyticsReport("token", "../other")).rejects.toThrow("Selecione");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("keeps failed realtime data unknown instead of showing zero", async () => {
    fetchMock.mockImplementation(async (url: string) => url.endsWith("runRealtimeReport") ? reply({}, 403) : reply({ rows: [{ metricValues: [{ value: "7" }, { value: "10" }, { value: "18" }] }] }));
    const report = await organizationAnalyticsReport("token", "12");
    expect(report.users).toBe(7); expect(report.realtimeUsers).toBeNull(); expect(report.detail).toContain("Parte dos relatórios");
  });
});
