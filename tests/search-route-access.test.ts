import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ workspace: vi.fn(), access: vi.fn(), feature: vi.fn(), token: vi.fn(), sites: vi.fn(), report: vi.fn(), inspect: vi.fn(), reader: vi.fn(), own: vi.fn() }));
vi.mock("@/lib/analytics/platform-google-connection", () => ({ platformGoogleConnection: mock.own }));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: mock.workspace }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({}) }));
vi.mock("@/lib/client-os/companies", () => ({ requireClientCompanyAccess: mock.access }));
vi.mock("@/lib/billing/access-control", () => ({ assertOrganizationFeatureAccess: mock.feature }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: mock.token }));
vi.mock("@/lib/analytics/platform-analytics", () => ({ platformGoogleReaderAccount: mock.reader, platformGoogleReadToken: async () => "platform-token" }));
vi.mock("@/lib/analytics/search-explorer", () => ({ searchSites: mock.sites, searchExplorer: mock.report, searchInspect: mock.inspect, searchSitemaps: vi.fn() }));
vi.mock("@/lib/security/public-request-guard", () => ({ validatePublicWriteRequest: () => ({ ok: true }) }));
import { searchGET, searchPOST } from "@/lib/analytics/search-route";
beforeEach(() => {
  vi.clearAllMocks();
  mock.own.mockResolvedValue(null);
  mock.workspace.mockResolvedValue({ user: { id: "user" }, profile: { isPlatformAdmin: false }, organization: { id: "org-a" } });
  mock.access.mockResolvedValue({ role: "owner" }); mock.feature.mockResolvedValue({});
  mock.token.mockResolvedValue({ token: "org-token", integration: { metadata: { search_console_site_url: "https://own.test/" } } });
  mock.report.mockResolvedValue({ rows: [] }); mock.sites.mockResolvedValue([]); mock.reader.mockResolvedValue({ email: "private", privateKey: "secret" });
});
describe("Search Console company boundaries", () => {
  it("uses the admin's Central Google selection instead of the legacy service account", async () => {
    mock.workspace.mockResolvedValue({ user: { id: "admin" }, profile: { isPlatformAdmin: true } });
    mock.own.mockResolvedValue({ token: "own-token", site: "https://own-selected.test/" });
    const r = await searchGET(new Request("https://app.test/api/admin/seo?site=https://other.test/"), true);
    expect(r.status).toBe(200); expect(mock.report.mock.calls[0].slice(0,2)).toEqual(["own-token", "https://own-selected.test/"]);
    expect(mock.reader).not.toHaveBeenCalled(); expect(mock.token).not.toHaveBeenCalled();
  });
  it("rejects a foreign company before obtaining tokens, including platform admins", async () => {
    mock.workspace.mockResolvedValue({ user: { id: "admin" }, profile: { isPlatformAdmin: true }, organization: { id: "org-a" } });
    expect((await searchGET(new Request("https://app.test/api/dashboard/seo?companyId=org-b"), false)).status).toBe(403);
    expect(mock.token).not.toHaveBeenCalled(); expect(mock.reader).not.toHaveBeenCalled();
  });
  it("rejects client access to the platform property", async () => {
    expect((await searchGET(new Request("https://app.test/api/admin/seo"), true)).status).toBe(403); expect(mock.reader).not.toHaveBeenCalled();
  });
  it("checks the feature before any external read", async () => {
    mock.feature.mockRejectedValue(new Error("not available")); await searchGET(new Request("https://app.test/api/dashboard/seo"), false); expect(mock.token).not.toHaveBeenCalled();
  });
  it("ignores caller site overrides and never returns tokens", async () => {
    mock.access.mockResolvedValue({ role: "member" });
    const response = await searchGET(new Request("https://app.test/api/dashboard/seo?site=https://foreign.test/"), false);
    expect(mock.report.mock.calls[0].slice(0,2)).toEqual(["org-token", "https://own.test/"]);
    expect(mock.sites).not.toHaveBeenCalled(); expect(await response.text()).not.toContain("org-token"); expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("does not expose the owner's other properties to members", async () => {
    mock.access.mockResolvedValue({ role: "member" }); await searchGET(new Request("https://app.test/api/dashboard/seo?action=setup"), false); expect(mock.sites).not.toHaveBeenCalled();
  });
  it("does not allow members to select properties", async () => {
    mock.access.mockResolvedValue({ role: "member" });
    const response = await searchPOST(new Request("https://app.test/api/dashboard/seo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ site: "https://foreign.test/" }) }));
    expect(response.status).toBe(403); expect(mock.sites).not.toHaveBeenCalled();
  });
  it("rejects an unauthorized property before persistence", async () => {
    const response = await searchPOST(new Request("https://app.test/api/dashboard/seo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ site: "https://foreign.test/" }) }));
    expect(response.status).toBe(403);
  });
});
