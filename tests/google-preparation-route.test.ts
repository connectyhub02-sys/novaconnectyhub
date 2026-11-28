import { describe, it, expect, vi } from "vitest";
import { NextResponse } from "next/server";
import { serverModuleHarness } from "./helpers/server-module-harness";
function setup() {
  const access = vi.fn(async () => ({ client: {}, organizationId: "authorized-org", platform: false, siteUrl: "https://app.test/loja/own" }));
  const prepare = vi.fn(async () => ({ name: "prepared" })), read = vi.fn(async () => ({ checks: [] })), setMeasurement = vi.fn();
  const route = serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/preparation/route")>("src/app/api/dashboard/integrations/google/preparation/route.ts", {
    "next/server": { NextResponse }, "@/lib/google/hub-access": { googleHubAccess: access },
    "@/lib/google/growth-readiness": { growthReadiness: read }, "@/lib/google/growth-ads": { prepareAdsConversion: prepare, setPlatformSignupMeasurement: setMeasurement },
    "@/lib/analytics/organization-analytics": { OrganizationAnalyticsError: class extends Error {} },
    "@/lib/security/public-request-guard": { validatePublicWriteRequest: () => ({ ok: true }) },
    "@/lib/client-os/dashboard-route-scope": { statusForDashboardCompanyScopeError: () => 403 },
  });
  const post = (body: unknown) => route.POST(new Request("https://app.test/preparation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return { route, access, prepare, read, post, setMeasurement };
}
describe("preparation access and consent", () => {
  it("gets the tenant and operation type from access control, ignoring submitted organization or platform flags", async () => {
    const s = setup(); const r = await s.post({ action: "prepare_conversion", consent: "secondary-conversion-v1", customerId: "1234567890", organizationId: "foreign", platform: true });
    expect(r.status).toBe(200); expect(s.prepare).toHaveBeenCalledWith({}, "authorized-org", false, "1234567890");
  });
  it("never runs preparation without explicit consent or for a campaign action", async () => {
    const s = setup();
    expect((await s.post({ action: "prepare_conversion", customerId: "1234567890" })).status).toBe(403);
    expect((await s.post({ action: "create_campaign", consent: "secondary-conversion-v1", customerId: "1234567890" })).status).toBe(403);
    expect(s.prepare).not.toHaveBeenCalled();
  });
  it("stops before Google calls when scope authorization denies access", async () => {
    const s = setup(); s.access.mockRejectedValue(new Error("Forbidden"));
    expect((await s.route.GET(new Request("https://app.test/preparation"))).status).toBe(403);
    expect(s.read).not.toHaveBeenCalled(); expect(s.prepare).not.toHaveBeenCalled();
  });
  it("does not let a customer enable measurement in the platform's own account", async () => {
    const s = setup(); expect((await s.post({ action: "platform_measurement", consent: "signup-measurement-v1", enabled: true, platform: true })).status).toBe(403);
    expect(s.setMeasurement).not.toHaveBeenCalled();
  });
});
