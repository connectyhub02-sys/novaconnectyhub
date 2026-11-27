import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ workspace: vi.fn(), access: vi.fn(), feature: vi.fn(), token: vi.fn(), properties: vi.fn(), report: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: mocks.workspace }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({}) }));
vi.mock("@/lib/client-os/companies", () => ({ requireClientCompanyAccess: mocks.access }));
vi.mock("@/lib/billing/access-control", () => ({ assertOrganizationFeatureAccess: mocks.feature, formatAccessControlError: (e: Error) => ({ error: e.message }), statusForAccessControlError: (_e: unknown, status: number) => status }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ OrganizationAnalyticsError: class extends Error { constructor(message: string, public status = 422) { super(message); } }, organizationAnalyticsToken: mocks.token, listAnalyticsProperties: mocks.properties, organizationAnalyticsReport: mocks.report, selectAnalyticsProperty: mocks.save }));
vi.mock("@/lib/security/public-request-guard", () => ({ validatePublicWriteRequest: () => ({ ok: true }) }));
import { GET, POST } from "@/app/api/dashboard/analytics/route";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.workspace.mockResolvedValue({ user: { id: "user" }, profile: { isPlatformAdmin: false }, organization: { id: "org-a" } });
  mocks.access.mockResolvedValue({ role: "owner" }); mocks.feature.mockResolvedValue({});
  mocks.token.mockResolvedValue({ token: "private-token", integration: { metadata: { analytics_property_id: "12" } } });
  mocks.properties.mockResolvedValue([{ id: "12", name: "Selected" }]); mocks.report.mockResolvedValue({ users: 4 });
});
describe("Analytics route boundaries", () => {
  it("requires a session", async () => { mocks.workspace.mockResolvedValue(null); expect((await GET(new Request("https://app.test/api/dashboard/analytics"))).status).toBe(401); expect(mocks.token).not.toHaveBeenCalled(); });
  it("rejects a foreign organization even for an administrator", async () => {
    mocks.workspace.mockResolvedValue({ user: { id: "admin" }, profile: { isPlatformAdmin: true }, organization: { id: "org-a" } });
    expect((await GET(new Request("https://app.test/api/dashboard/analytics?companyId=org-b"))).status).toBe(403); expect(mocks.token).not.toHaveBeenCalled();
  });
  it("enforces feature and account restrictions before external reads", async () => {
    mocks.feature.mockRejectedValue(new Error("blocked")); expect((await GET(new Request("https://app.test/api/dashboard/analytics"))).status).toBe(403); expect(mocks.token).not.toHaveBeenCalled();
  });
  it("only reads the saved property for a member, ignoring URL overrides", async () => {
    mocks.access.mockResolvedValue({ role: "member" });
    const result = await GET(new Request("https://app.test/api/dashboard/analytics?propertyId=99"));
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.properties).not.toHaveBeenCalled(); expect(mocks.report).toHaveBeenCalledWith("private-token", "12");
    expect(await result.text()).not.toContain("private-token");
  });
  it("prevents members selecting a new property", async () => {
    mocks.access.mockResolvedValue({ role: "member" });
    const result = await POST(new Request("https://app.test/api/dashboard/analytics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ propertyId: "99" }) }));
    expect(result.status).toBe(403); expect(mocks.save).not.toHaveBeenCalled();
  });
  it("keeps the selector available after access to the old property is revoked", async () => {
    mocks.report.mockRejectedValue(new Error("provider denied")); const result = await GET(new Request("https://app.test/api/dashboard/analytics"));
    expect(result.status).toBe(200); const body = await result.json(); expect(body.report).toBeNull(); expect(body.properties).toHaveLength(1); expect(body.reportError).toBeTruthy();
  });
});
