import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ workspace: vi.fn(), access: vi.fn(), feature: vi.fn() }));
vi.mock("@/lib/meta/company-access", () => ({ getMetaWorkspace: m.workspace, requireMetaCompanyAccess: m.access }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({}) }));
vi.mock("@/lib/billing/access-control", () => ({ assertOrganizationFeatureAccess: m.feature }));
import { googleHubAccess } from "@/lib/google/hub-access";
beforeEach(() => {
  vi.clearAllMocks();
  m.workspace.mockResolvedValue({ user: { id: "owner" }, profile: { isPlatformAdmin: false }, organization: { id: "org-a" } });
  m.access.mockResolvedValue({ id: "org-a", role: "owner", slug: "my-store", planCode: "starter" }); m.feature.mockResolvedValue({});
});
describe("Google hub scope", () => {
  it("requires authentication", async () => { m.workspace.mockResolvedValue(null); await expect(googleHubAccess(new Request("https://app.test/api"))).rejects.toMatchObject({ status: 401 }); expect(m.access).not.toHaveBeenCalled(); });
  it("rejects a foreign company before looking up assets, including for a platform admin", async () => {
    m.workspace.mockResolvedValue({ user: { id: "admin" }, profile: { isPlatformAdmin: true }, organization: { id: "own-org" } });
    await expect(googleHubAccess(new Request("https://app.test/api?companyId=other-org"))).rejects.toMatchObject({ status: 403 }); expect(m.access).not.toHaveBeenCalled();
  });
  it("does not let a member enumerate the Google owner's other businesses", async () => { m.access.mockResolvedValue({ role: "member" }); await expect(googleHubAccess(new Request("https://app.test/api"))).rejects.toMatchObject({ status: 403 }); });
  it("derives the PageSpeed target from the company instead of a user URL", async () => { const ctx = await googleHubAccess(new Request("https://app.test/api?url=http://localhost/private")); expect(ctx.siteUrl).toBe("https://www.connectyhub.com.br/loja/my-store"); expect(m.feature).toHaveBeenCalledWith({ client: {}, organizationId: "org-a", featureCode: "google_ads_analytics" }); });
  it("uses the root site only for the internal platform organization", async () => { m.access.mockResolvedValue({ id: "org-a", role: "owner", slug: "connectyhub-platform-whatsapp", planCode: "internal" }); expect((await googleHubAccess(new Request("https://app.test/api"))).siteUrl).toBe("https://www.connectyhub.com.br/"); });
  it("enforces feature/billing restrictions", async () => { m.feature.mockRejectedValue(new Error("Conta bloqueada")); await expect(googleHubAccess(new Request("https://app.test/api"))).rejects.toThrow("Conta bloqueada"); });
});
