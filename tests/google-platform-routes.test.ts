import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as policy from "@/lib/google/services-policy";
import * as merchantPolicy from "@/lib/google/merchant-platform-policy";
import * as adsensePolicy from "@/lib/google/adsense-platform-policy";
class AuthError extends Error { constructor(message: string, public status: number) { super(message); } }
beforeEach(() => { vi.stubEnv("GOOGLE_MERCHANT_OAUTH_VERIFIED", "true"); vi.stubEnv("GOOGLE_MERCHANT_STORES_ENABLED", "true"); });
afterEach(() => vi.unstubAllEnvs());
function setup(options: { platform?: boolean; unverified?: boolean; denied?: boolean; managedEmail?: string } = {}) {
  const save = vi.fn(), provision = vi.fn().mockResolvedValue({ account: "accounts/123", message: "prepared" }), token = vi.fn();
  const ctx = { platform: !!options.platform, organizationId: "own", userId: "owner", siteUrl: "https://www.connectyhub.com.br/loja/own", company: { name: "Loja real" }, client: { auth: { admin: { getUserById: async () => ({ data: { user: { email: "owner@example.com", email_confirmed_at: options.unverified ? null : "2026-11-28" } } }) } } } };
  const mocks = {
    "@/lib/google/hub-access": { googleHubAccess: async () => { if (options.denied) throw new AuthError("Sem acesso a esta empresa.", 403); return ctx; } },
    "@/lib/analytics/organization-analytics": { OrganizationAnalyticsError: AuthError, organizationAnalyticsToken: token },
    "@/lib/google/services-store": { getServiceConnection: async () => options.managedEmail ? { config: { merchantMode: "platform", merchantAdminEmail: options.managedEmail } } : null, withServiceLease: async (_c: unknown, _o: unknown, _s: unknown, task: (r: unknown, s: unknown) => unknown) => task({ config: {} }, save) },
    "@/lib/google/merchant-platform": { provisionMerchantStore: provision },
    "@/lib/google/merchant-platform-policy": merchantPolicy,
    "@/lib/google/adsense-platform-policy": adsensePolicy,
    "@/lib/google/adsense-service": {},
    "@/lib/google/services-policy": policy,
    "@/lib/security/public-request-guard": { validatePublicWriteRequest: () => ({ ok: true }) },
    "@/lib/client-os/dashboard-route-scope": { statusForDashboardCompanyScopeError: () => 422 },
    "@/lib/client-os/guided-oauth": { logIntegrationAction: async () => {} },
  };
  const merchant = serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/merchant-store/route")>("src/app/api/dashboard/integrations/google/merchant-store/route.ts", mocks);
  const adsense = serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/adsense-platform/route")>("src/app/api/dashboard/integrations/google/adsense-platform/route.ts", mocks);
  return { merchant, adsense, provision, save, token };
}
const request = (body: unknown) => new Request("https://www.connectyhub.com.br/api?companyId=other", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const merchantBody = { action: "prepare", consent: merchantPolicy.MERCHANT_STORE_CONSENT };
it("does not provision without company authorization, consent, confirmed email or for the internal operation", async () => {
  for (const [options, body] of [[{ denied: true }, merchantBody], [{ platform: true }, merchantBody], [{ unverified: true }, merchantBody], [{}, { action: "prepare" }]] as const) {
    const s = setup(options); expect((await s.merchant.POST(request(body))).status).toBeGreaterThanOrEqual(400); expect(s.provision).not.toHaveBeenCalled();
  }
});
it("does not accept caller-supplied account, email or URL as tenant scope", async () => {
  const s = setup();
  expect((await s.merchant.POST(request({ ...merchantBody, account: "accounts/999", email: "other@example.com", siteUrl: "https://evil.test/" }))).status).toBe(200);
  expect(s.provision).toHaveBeenCalledWith(expect.objectContaining({ email: "owner@example.com", siteUrl: "https://www.connectyhub.com.br/loja/own", userId: "owner" }));
});
it("shows the original invitation recipient when another manager resumes setup", async () => {
  const s = setup({ managedEmail: "first-manager@example.com" });
  expect(await (await s.merchant.GET(new Request("https://app.test/api"))).json()).toMatchObject({ email: "first-manager@example.com", managed: true });
  expect(s.provision).not.toHaveBeenCalled();
});
it("keeps client provisioning blocked until Google review and rollout are both confirmed", async () => {
  for (const key of ["GOOGLE_MERCHANT_OAUTH_VERIFIED", "GOOGLE_MERCHANT_STORES_ENABLED"]) {
    vi.stubEnv(key, "false"); const s = setup(); expect((await s.merchant.POST(request(merchantBody))).status).toBe(403); expect(s.provision).not.toHaveBeenCalled(); vi.stubEnv(key, "true");
  }
});
it("exposes AdSense preparation as pending with 100 percent customer share and no ads", async () => {
  const s = setup();
  expect(await (await s.adsense.GET(new Request("https://app.test/api"))).json()).toMatchObject({ ready: false, customerRevenueShare: 100, adsEnabled: false, signup: null });
  expect((await s.adsense.POST(request({ action: "prepare", consent: adsensePolicy.ADSENSE_PREPARATION_CONSENT }))).status).toBe(422);
  expect(s.token).not.toHaveBeenCalled(); expect(s.save).not.toHaveBeenCalled();
});
it("can stop AdSense verification without a Google grant or platform approval", async () => {
  const s = setup();
  expect((await s.adsense.POST(request({ action: "stop" }))).status).toBe(200);
  expect(s.save).toHaveBeenCalledWith({ config: { afpPrepared: false } }); expect(s.token).not.toHaveBeenCalled();
});
