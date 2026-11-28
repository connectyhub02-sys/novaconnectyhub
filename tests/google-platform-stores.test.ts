import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: vi.fn() }));
vi.mock("@/lib/google/merchant-service", () => ({ prepareMerchantSource: vi.fn() }));
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { prepareMerchantSource } from "@/lib/google/merchant-service";
import { findManagedMerchant, merchantServiceAuthorization, provisionMerchantStore } from "@/lib/google/merchant-platform";
import { MERCHANT_STORE_CONSENT, merchantStoreAlias, merchantStoreCreation, merchantStoreFilter } from "@/lib/google/merchant-platform-policy";
import { adsensePlatformSettings, adsenseVerificationMetadata } from "@/lib/google/adsense-platform-policy";
import type { ServiceConnection } from "@/lib/google/services-store";
import type { SupabaseClient } from "@supabase/supabase-js";
const org = "00000000-0000-0000-0000-000000000001", other = "00000000-0000-0000-0000-000000000002";
const fetchMock = vi.fn();
const base: ServiceConnection = { organization_id: org, service: "merchant", account_path: null, config: {}, automatic: false, last_result: {}, last_run_at: null, updated_at: "" };
const managed: ServiceConnection = { ...base, account_path: "accounts/200", config: { merchantMode: "platform", merchantAlias: merchantStoreAlias(org), merchantConsent: MERCHANT_STORE_CONSENT, merchantConsentBy: "owner", merchantConsentAt: "2026-11-28", merchantCreateStartedAt: "2026-11-28" } };
const account = { name: "accounts/200", accountName: "Loja real" };
const platformHome = { uri: "https://www.connectyhub.com.br/", claimed: true };
const siteUrl = "https://www.connectyhub.com.br/loja/minha-loja";
const client = { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ single: async () => ({ data: { id: "platform" } }) }) }) }) }) }) } as unknown as SupabaseClient;
beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_MERCHANT_OAUTH_VERIFIED", "true"); vi.stubEnv("GOOGLE_MERCHANT_STORES_ENABLED", "true");
  vi.mocked(organizationAnalyticsToken).mockResolvedValue({ token: "platform-token", integration: { scopes: ["content"] } } as Awaited<ReturnType<typeof organizationAnalyticsToken>>);
  vi.mocked(prepareMerchantSource).mockResolvedValue({ name: "accounts/200/dataSources/300", displayName: `ConnectyHub ${org}`, input: "API" });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
function respond(...data: unknown[]) { data.forEach(d => fetchMock.mockResolvedValueOnce(Response.json(d))); }
describe("managed Merchant boundaries", () => {
  it("creates only aggregation, with stable tenant alias and explicit administrator invitation", () => {
    const body = merchantStoreCreation(org, "Loja real", "owner@example.com");
    expect(body.service).toEqual([{ provider: "providers/5919658312", accountAggregation: {} }]);
    expect(body.setAlias[0].accountIdAlias).not.toBe(merchantStoreAlias(other));
    expect(body.user[0].verificationMailSettings.verificationMailMode).toBe("SEND_VERIFICATION_MAIL");
    expect(() => merchantStoreFilter('abc" OR true')).toThrow();
  });
  it.each(["disabled", "wrong-tenant", "no-consent", "wrong-alias"])("never reads platform credentials for invalid binding: %s", async cause => {
    const row = structuredClone(managed);
    if (cause === "disabled") row.config.disabled = true;
    if (cause === "wrong-tenant") row.organization_id = other;
    if (cause === "no-consent") delete row.config.merchantConsent;
    if (cause === "wrong-alias") row.config.merchantAlias = merchantStoreAlias(other);
    await expect(merchantServiceAuthorization(client, row, org)).rejects.toThrow();
    expect(organizationAnalyticsToken).not.toHaveBeenCalled(); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("does not bypass pending OAuth review using the platform grant", async () => {
    vi.stubEnv("GOOGLE_MERCHANT_OAUTH_VERIFIED", "false");
    await expect(merchantServiceAuthorization(client, managed, org)).rejects.toThrow("aguarda");
    expect(organizationAnalyticsToken).not.toHaveBeenCalled();
  });
  it("rejects a remote alias that points to a different account", async () => {
    respond({ accounts: [{ name: "accounts/999" }] });
    await expect(merchantServiceAuthorization(client, managed, org)).rejects.toThrow("subconta exclusiva");
    expect(String(fetchMock.mock.calls[0][0])).toContain(encodeURIComponent(merchantStoreFilter(org)));
  });
  it("rejects duplicate remote matches and never chooses the first", async () => {
    respond({ accounts: [account, { name: "accounts/201" }] });
    await expect(findManagedMerchant("token", org)).rejects.toThrow("duplicado");
  });
  it("creates, verifies exact store URL and source but never enables automation", async () => {
    const saves: Partial<ServiceConnection>[] = [];
    respond(platformHome, { accounts: [] }, account, { accounts: [account] }, {}, {}, { uri: siteUrl, claimed: true }, { uri: siteUrl, claimed: true });
    await provisionMerchantStore({ client, row: base, save: async p => { saves.push(p); }, name: "Loja real", email: "owner@example.com", userId: "owner", siteUrl });
    expect(saves[0].config?.merchantCreateStartedAt).toBeTruthy();
    expect(saves.at(-1)).toMatchObject({ account_path: "accounts/200", automatic: false, config: { dataSource: "accounts/200/dataSources/300", merchantStage: "prepared" } });
    const writes = fetchMock.mock.calls.filter(c => c[1].method !== "GET");
    expect(writes.map(c => c[1].method)).toEqual(["POST", "PATCH"]);
    expect(JSON.parse(writes[1][1].body).uri).toBe(siteUrl);
  });
  it("persists intent before a timeout and refuses a second create if no remote confirmation", async () => {
    const saved = structuredClone(base);
    const save = async (patch: Partial<ServiceConnection>) => { Object.assign(saved, patch); };
    respond(platformHome, { accounts: [] }); fetchMock.mockRejectedValueOnce(new Error("timeout"));
    const args = { client, save, name: "Loja real", email: "owner@example.com", userId: "owner", siteUrl };
    await expect(provisionMerchantStore({ ...args, row: base })).rejects.toThrow("timeout");
    expect(saved.config.merchantCreateStartedAt).toBeTruthy();
    respond(platformHome, { accounts: [] });
    await expect(provisionMerchantStore({ ...args, row: saved })).rejects.toThrow("tentativa anterior");
    expect(fetchMock.mock.calls.filter(c => c[1].method === "POST")).toHaveLength(1);
  });
  it("recovers a created account by exact alias after a lost response", async () => {
    respond(platformHome, { accounts: [account] }, { accounts: [account] }, { uri: siteUrl, claimed: true }, { uri: siteUrl, claimed: true }, { uri: siteUrl, claimed: true });
    await provisionMerchantStore({ client, row: { ...managed, account_path: null }, save: vi.fn(), name: "Loja real", email: "owner@example.com", userId: "owner", siteUrl });
    expect(fetchMock.mock.calls.every(c => c[1].method === "GET")).toBe(true);
  });
  it("does not overwrite a preexisting store URL or touch the parent claim", async () => {
    respond(platformHome, { accounts: [account] }, { accounts: [account] }, { uri: "https://www.connectyhub.com.br/loja/outra", claimed: true });
    await expect(provisionMerchantStore({ client, row: managed, save: vi.fn(), name: "Loja real", email: "owner@example.com", userId: "owner", siteUrl })).rejects.toThrow("outro endereço");
    expect(fetchMock.mock.calls.every(c => c[1].method === "GET")).toBe(true);
  });
});
describe("AdSense preparation, without ad serving", () => {
  const env = { GOOGLE_ADSENSE_AFP_APPROVED: "true", GOOGLE_ADSENSE_AFP_HOST: "ca-host-pub-1234567890123456", GOOGLE_ADSENSE_AFP_SIGNUP_URL: "https://adsense.google.com/adsense/signup" };
  it("is closed by default, requires actual AFP configuration and gives all revenue to customer", () => {
    expect(adsensePlatformSettings({})).toMatchObject({ ready: false, customerRevenueShare: 100, adsEnabled: false });
    expect(adsensePlatformSettings({ ...env, GOOGLE_ADSENSE_AFP_SIGNUP_URL: "https://evil.test/adsense/signup" }).ready).toBe(false);
    expect(adsensePlatformSettings(env)).toMatchObject({ ready: true, adsEnabled: false, customerRevenueShare: 100 });
  });
  it("returns verification metadata only after tenant choice, never root or internal operation", () => {
    const input = { ready: true, host: env.GOOGLE_ADSENSE_AFP_HOST, publisher: "ca-pub-1111111111111111", prepared: true, disabled: false, platform: false, siteUrl };
    expect(adsenseVerificationMetadata(input)["google-adsense-account"]).toBe(input.publisher);
    for (const change of [{ ready: false }, { prepared: false }, { disabled: true }, { platform: true }, { siteUrl: "https://www.connectyhub.com.br/" }, { siteUrl: "https://evil.test/loja/a" }, { publisher: '<script>' }]) expect(adsenseVerificationMetadata({ ...input, ...change })).toEqual({});
    expect(JSON.stringify(adsenseVerificationMetadata(input))).not.toMatch(/script|adsbygoogle/);
  });
});
