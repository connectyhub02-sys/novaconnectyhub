import { describe, it, expect, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as policy from "@/lib/google/services-policy";
class ServiceError extends Error { constructor(public reason: string) { super(reason); } }
function setup(platform: boolean) {
 const register = vi.fn().mockResolvedValue({ name: "accounts/1/developerRegistration" });
 const accounts = vi.fn().mockRejectedValue(new ServiceError("GCP_NOT_REGISTERED"));
 const save = vi.fn();
 const route = serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/services/route")>("src/app/api/dashboard/integrations/google/services/route.ts", {
  "@/lib/google/services-http": { GoogleServiceError: ServiceError },
  "@/lib/google/hub-access": { googleHubAccess: async () => ({ platform, organizationId: "own", client: {}, userId: "admin", company: {}, siteUrl: "https://www.connectyhub.com.br/" }) },
  "@/lib/analytics/organization-analytics": { OrganizationAnalyticsError: class extends Error {}, organizationAnalyticsToken: async () => ({ token: "grant", integration: { scopes: policy.serviceScopes("merchant"), metadata: {} } }) },
  "@/lib/google/services-policy": { ...policy, serviceAvailable: () => true },
  "@/lib/google/services-store": { getServiceConnection: async () => null, withServiceLease: async (_client: unknown, _org: string, _service: string, task: (row: unknown, save: unknown) => Promise<unknown>) => task({ account_path: null, config: {} }, save) },
  "@/lib/google/merchant-service": { merchantAccounts: accounts, registerMerchantDeveloper: register },
  "@/lib/google/adsense-service": {}, "@/lib/google/tagmanager-service": {},
  "@/lib/security/public-request-guard": { validatePublicWriteRequest: () => ({ ok: true }) },
  "@/lib/client-os/dashboard-route-scope": { statusForDashboardCompanyScopeError: () => 422 },
  "@/lib/client-os/guided-oauth": { logIntegrationAction: async () => {} },
 });
 return { route, register, accounts, save };
}
const url = "https://www.connectyhub.com.br/api/dashboard/integrations/google/services?service=merchant";
const post = () => new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "register-developer", account: "accounts/1", email: "owner@example.test" }) });
describe("Merchant platform registration", () => {
 it("returns setup state when account listing is blocked by missing project registration", async () => {
  const s = setup(true); const response = await s.route.GET(new Request(url));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ registrationRequired: true, permissionRequired: false, accounts: [] });
 });
 it("lets the platform bootstrap without a selected account or a preflight list", async () => {
  const s = setup(true); const response = await s.route.POST(post());
  expect(response.status).toBe(200);
  expect(s.register).toHaveBeenCalledWith("grant", "accounts/1", "owner@example.test");
  expect(s.accounts).not.toHaveBeenCalled();
  expect(s.save.mock.calls[0][0]).not.toHaveProperty("automatic");
  expect(s.save.mock.calls[0][0]).not.toHaveProperty("account_path");
 });
 it("does not let a customer register the platform project", async () => {
  const s = setup(false); const response = await s.route.POST(post());
  expect(response.status).toBe(422); expect(s.register).not.toHaveBeenCalled();
 });
});
