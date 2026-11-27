import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ workspace: vi.fn(), company: vi.fn(), list: vi.fn(), sync: vi.fn(), billable: vi.fn() }));
vi.mock("@/lib/meta/company-access", () => ({ getMetaWorkspace: m.workspace, requireMetaCompanyAccess: m.company }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({}) }));
vi.mock("@/lib/billing/trial", () => ({ assertBillableAccess: m.billable, BillingAccessError: class extends Error {} }));
vi.mock("@/lib/traffic/traffic-ai-operations", () => ({ listTrafficAiOperations: m.list, createTrafficAiActionItem: vi.fn(), updateTrafficAiActionStatus: vi.fn() }));
vi.mock("@/lib/client-os/growth-integrations", () => ({ getGrowthIntegrationAssets: vi.fn(), isGrowthProviderId: (value: string) => ["google-growth", "meta-ads"].includes(value), summarizeGrowthAssets: vi.fn() }));
vi.mock("@/lib/client-os/growth-sync", () => ({ executeGrowthIntegrationSync: m.sync }));
import { GET } from "@/app/api/dashboard/traffic/actions/route";
import { POST as SYNC } from "@/app/api/dashboard/integrations/growth-assets/route";
beforeEach(() => {
  vi.clearAllMocks();
  m.workspace.mockResolvedValue({ user: { id: "admin" }, profile: { isPlatformAdmin: true }, organization: { id: "internal-org" } });
  m.company.mockResolvedValue({ id: "internal-org", role: "owner", status: "active", planCode: "internal" });
  m.billable.mockResolvedValue({}); m.list.mockResolvedValue({ actionItems: [] }); m.sync.mockResolvedValue({ status: "success" });
});
describe("Traffic admin uses the internal organization", () => {
  it("loads the internal Google action queue", async () => {
    expect((await GET(new NextRequest("https://app.test/api/dashboard/traffic/actions?companyId=internal-org&platform=google"))).status).toBe(200);
    expect(m.company).toHaveBeenCalledWith({ client: {}, companyId: "internal-org", userId: "admin" });
  });
  it("does not grant access to arbitrary customers", async () => {
    expect((await GET(new NextRequest("https://app.test/api/dashboard/traffic/actions?companyId=customer-org&platform=google"))).status).toBe(403);
    expect(m.list).not.toHaveBeenCalled();
  });
  it("synchronizes the internal Google connection", async () => {
    const response = await SYNC(new NextRequest("https://app.test/api/dashboard/integrations/growth-assets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ companyId: "internal-org", providerId: "google-growth" }) }));
    expect(response.status).toBe(200); expect(m.sync.mock.calls[0][0].organizationId).toBe("internal-org");
  });
  it("keeps normal clients confined to their current company", async () => {
    m.workspace.mockResolvedValue({ user: { id: "user" }, profile: { isPlatformAdmin: false }, organization: { id: "client-org" } });
    const response = await SYNC(new NextRequest("https://app.test/api/dashboard/integrations/growth-assets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ companyId: "internal-org", providerId: "google-growth" }) }));
    expect(response.status).toBe(403); expect(m.sync).not.toHaveBeenCalled();
  });
});
