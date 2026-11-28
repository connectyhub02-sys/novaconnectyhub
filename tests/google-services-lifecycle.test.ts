import { describe, it, expect, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as policy from "@/lib/google/services-policy";
class AuthError extends Error { constructor(message: string, public status = 422) { super(message); } }
function setup(options: { available?: boolean; disabled?: boolean; installed?: boolean; revoked?: boolean; remoteFailure?: boolean } = {}) {
  const row = { organization_id: "own", account_path: "accounts/1", config: { disabled: options.disabled || false, installed: options.installed || false, dataSource: "accounts/1/dataSources/2" }, automatic: false };
  const save = vi.fn();
  const query = { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), then: (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve) };
  const client = { from: vi.fn(() => query) };
  const token = vi.fn(async () => {
    if (options.revoked) throw new AuthError("Reconecte esta empresa.");
    return { token: "grant", integration: { scopes: [...policy.serviceScopes("tagmanager"), ...policy.serviceScopes("merchant")], metadata: {} } };
  });
  const accounts = vi.fn(async () => { if (options.remoteFailure) throw new Error("Google indisponível."); return []; });
  const preflight = vi.fn().mockRejectedValue(new Error("Site não reivindicado."));
  const prepare = vi.fn(), assertAccount = vi.fn();
  const route = serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/services/route")>("src/app/api/dashboard/integrations/google/services/route.ts", {
    "@/lib/google/services-http": { GoogleServiceError: class extends Error {} },
    "@/lib/google/hub-access": { googleHubAccess: async () => ({ client, organizationId: "own", platform: false, userId: "owner", company: {}, siteUrl: "https://www.connectyhub.com.br/loja/own" }) },
    "@/lib/analytics/organization-analytics": { OrganizationAnalyticsError: AuthError, organizationAnalyticsToken: token },
    "@/lib/google/services-policy": { ...policy, serviceAvailable: () => options.available !== false },
    "@/lib/google/services-store": { getServiceConnection: async () => row, withServiceLease: async (_c: unknown, _o: unknown, _s: unknown, task: (r: unknown, s: unknown) => unknown) => task(row, save) },
    "@/lib/google/merchant-service": { merchantAccounts: accounts, assertMerchantSyncReady: preflight },
    "@/lib/google/adsense-service": {},
    "@/lib/google/tagmanager-service": { gtmAccounts: accounts, assertGtmAccount: assertAccount, prepareGtm: prepare },
    "@/lib/security/public-request-guard": { validatePublicWriteRequest: () => ({ ok: true }) },
    "@/lib/client-os/dashboard-route-scope": { statusForDashboardCompanyScopeError: () => 422 },
    "@/lib/client-os/guided-oauth": { logIntegrationAction: async () => {} },
  });
  return { route, save, token, accounts, client, query, preflight, prepare, assertAccount };
}
const request = (body?: unknown, service = "tagmanager") => new Request(`https://app.test/api?service=${service}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
describe("optional service lifecycle", () => {
  it("shows review pending before trying a revoked or absent token", async () => {
    const s = setup({ available: false, revoked: true });
    expect(await (await s.route.GET(request())).json()).toMatchObject({ reviewPending: true, connection: { account_path: "accounts/1" } });
    expect(s.token).not.toHaveBeenCalled();
  });
  it("reads a disabled service without contacting Google", async () => {
    const s = setup({ disabled: true, revoked: true });
    expect(await (await s.route.GET(request())).json()).toMatchObject({ permissionRequired: false, connection: { config: { disabled: true } } });
    expect(s.token).not.toHaveBeenCalled();
  });
  it("preserves local controls after revoked consent or a remote outage", async () => {
    const revoked = setup({ revoked: true });
    expect(await (await revoked.route.GET(request())).json()).toMatchObject({ permissionRequired: true, connection: { account_path: "accounts/1" } });
    const outage = setup({ remoteFailure: true });
    expect(await (await outage.route.GET(request())).json()).toMatchObject({ connectionUnavailable: true, connection: { account_path: "accounts/1" } });
  });
  it.each(["disable", "uninstall"])("can %s local tags without a grant or public release", async action => {
    const s = setup({ revoked: true, installed: true, available: false });
    expect((await s.route.POST(request({ action }))).status).toBe(200);
    expect(s.token).not.toHaveBeenCalled();
    expect(s.query.update).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(s.save).toHaveBeenCalledWith(expect.objectContaining({ automatic: false, config: expect.objectContaining({ installed: false, disabled: action === "disable" }) }));
    expect(s.query.eq).toHaveBeenCalledWith("organization_id", "own");
  });
  it("reopens settings after revoked consent without starting automation", async () => {
    const s = setup({ disabled: true, revoked: true });
    expect((await s.route.POST(request({ action: "enable" }))).status).toBe(200);
    expect(s.token).not.toHaveBeenCalled();
    expect(s.save).toHaveBeenCalledWith({ config: expect.objectContaining({ disabled: false }) });
    expect(s.query.update).not.toHaveBeenCalled();
  });
  it.each([{ action: "select", account: "accounts/2" }, { action: "prepare", measurementId: "G-ABCD" }])("requires stopping installation before changing its account or tags", async body => {
    const s = setup({ installed: true });
    expect((await s.route.POST(request(body))).status).toBe(422);
    expect(s.save).not.toHaveBeenCalled(); expect(s.prepare).not.toHaveBeenCalled(); expect(s.assertAccount).not.toHaveBeenCalled();
  });
  it("cannot start Merchant automation when the website preflight fails", async () => {
    const s = setup();
    expect((await s.route.POST(request({ action: "automation", enabled: true }, "merchant"))).status).toBe(422);
    expect(s.preflight).toHaveBeenCalled(); expect(s.save).not.toHaveBeenCalled();
  });
  it("can pause Merchant automation even if its website preflight would fail", async () => {
    const s = setup();
    expect((await s.route.POST(request({ action: "automation", enabled: false }, "merchant"))).status).toBe(200);
    expect(s.preflight).not.toHaveBeenCalled(); expect(s.save).toHaveBeenCalledWith({ automatic: false });
  });
});
