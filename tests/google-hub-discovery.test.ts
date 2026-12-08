import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ token: vi.fn(), config: vi.fn() }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: mocks.token }));
vi.mock("@/lib/client-os/guided-oauth", () => ({ loadGoogleGuidedOAuthConfig: mocks.config }));
import { discoverGoogleAdsAccounts, selectGoogleAdvertiser, googleAdsRead } from "@/lib/google/ads-accounts";
import { analyticsStreams, discoverAdditionalGoogleServices } from "@/lib/google/service-discovery";
const fetchMock = vi.fn();
const config = { apiVersion: "v24", developerToken: "developer", loginCustomerId: "9999999999" } as never;
it("does not inspect excluded Ads accounts or allow a direct selection", async () => {
  const metadata = { resource_exclusions: { google_ads: ["1111111111"] } };
  fetchMock.mockResolvedValueOnce(Response.json({ resourceNames: ["customers/1111111111"] }));
  expect((await discoverGoogleAdsAccounts("grant", config, metadata)).accounts).toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  mocks.token.mockResolvedValue({ token: "grant", integration: { metadata } });
  fetchMock.mockClear();
  await expect(selectGoogleAdvertiser({} as never, "own", "admin", "1111111111")).rejects.toThrow("excluída");
  expect(fetchMock).not.toHaveBeenCalled();
});
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock); mocks.config.mockResolvedValue(config); mocks.token.mockResolvedValue({ token: "grant", integration: { metadata: {} } }); });
afterEach(() => vi.unstubAllGlobals());
describe("Google account discovery", () => {
  it("discovers nested advertisers with their own manager, never the platform manager", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ resourceNames: ["customers/1111111111"] }))
      .mockResolvedValueOnce(Response.json({ results: [{ customer: { manager: true, descriptiveName: "Company", status: "ENABLED" } }] }))
      .mockResolvedValueOnce(Response.json({ results: [{ customerClient: { id: "2222222222", manager: false, descriptiveName: "Advertiser", status: "ENABLED" } }] }));
    const result = await discoverGoogleAdsAccounts("grant", config);
    expect(result.accounts[1]).toMatchObject({ id: "2222222222", loginCustomerId: "1111111111", manager: false, available: true });
    expect(fetchMock.mock.calls.every(c => !c[1].headers["login-customer-id"])).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[2][1].body).query).toContain("level > 0");
  });
  it("keeps inaccessible drafts visible without presenting them as selectable advertisers", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ resourceNames: ["customers/3333333333"] })).mockResolvedValueOnce(Response.json({}, { status: 403 }));
    const result = await discoverGoogleAdsAccounts("grant", config);
    expect(result.accounts[0]).toMatchObject({ status: "UNAVAILABLE", available: false });
    expect(JSON.stringify(result)).not.toContain("grant");
  });
  it("rejects manager selection before any credential or integration mutation", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ resourceNames: ["customers/1111111111"] })).mockResolvedValueOnce(Response.json({ results: [{ customer: { manager: true, status: "ENABLED" } }] })).mockResolvedValueOnce(Response.json({ results: [] }));
    const client = { from: vi.fn() };
    await expect(selectGoogleAdvertiser(client as never, "own-org", "owner", "1111111111")).rejects.toThrow("anunciante ativa");
    expect(mocks.token).toHaveBeenCalledWith(client, "own-org", "adwords"); expect(client.from).not.toHaveBeenCalled();
  });
  it("rejects accounts outside the fresh grant even when a stale saved list might contain them", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ resourceNames: [] }));
    const client = { from: vi.fn() };
    await expect(selectGoogleAdvertiser(client as never, "own-org", "owner", "2222222222")).rejects.toThrow("anunciante ativa"); expect(client.from).not.toHaveBeenCalled();
  });
  it("uses the explicitly selected manager for an inherited account", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ results: [] }));
    await googleAdsRead("grant", config, "2222222222", "SELECT customer.id FROM customer", "1111111111");
    expect(fetchMock.mock.calls[0][1].headers["login-customer-id"]).toBe("1111111111");
  });
});
describe("Google services", () => {
  it("does not query services without their scopes", async () => {
    const result = await discoverAdditionalGoogleServices("grant", ["https://www.googleapis.com/auth/analytics.readonly"]);
    expect(result.every(s => s.status === "permission_required")).toBe(true); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("keeps failures separate from missing authorization and successful discovery", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 403 }));
    const result = await discoverAdditionalGoogleServices("grant", ["content"]);
    expect(result.find(s => s.id === "merchant")?.status).toBe("unavailable"); expect(result.find(s => s.id === "adsense")?.status).toBe("permission_required");
  });
  it("imports only Web streams and rejects unsafe property paths", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ dataStreams: [{ type: "ANDROID_APP_DATA_STREAM" }, { type: "WEB_DATA_STREAM", name: "properties/123/dataStreams/4", displayName: "Store", webStreamData: { measurementId: "G-ABC123", defaultUri: "https://example.com" } }] }));
    expect(await analyticsStreams("grant", "123")).toEqual([{ id: "properties/123/dataStreams/4", name: "Store", measurementId: "G-ABC123", url: "https://example.com" }]);
    await expect(analyticsStreams("grant", "123/../../accounts")).rejects.toThrow("inválida"); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
