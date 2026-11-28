import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ token: vi.fn(), config: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: m.token }));
vi.mock("@/lib/client-os/guided-oauth", () => ({ loadGoogleGuidedOAuthConfig: m.config }));
vi.mock("@/lib/google/ads-accounts", () => ({ googleAdsRead: m.read }));
import { prepareAdsConversion, setPlatformSignupMeasurement } from "@/lib/google/growth-ads";
import { conversionDestination, conversionCreate, savedConversion } from "@/lib/google/growth-policy";
const org = "00000000-0000-0000-0000-000000000001", id = "1234567890";
const action = { resourceName: `customers/${id}/conversionActions/42`, type: "WEBPAGE", category: "BEGIN_CHECKOUT", status: "ENABLED", primaryForGoal: false,
  name: `ConnectyHub Pedido iniciado ${org}`, tagSnippets: [{ eventSnippet: "gtag('event', 'conversion', {'send_to': 'AW-12345678/AbCd_1234'});" }] };
const identity = { results: [{ customer: { id, status: "ENABLED", manager: false, conversionTrackingSetting: { googleAdsConversionCustomer: `customers/${id}` } } }] };
const fetchMock = vi.fn(), update = vi.fn();
const query = { update, eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), maybeSingle: vi.fn() };
const client = { from: vi.fn<(table: string) => typeof query>(() => query) };
beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock);
  m.token.mockResolvedValue({ token: "secret-token", integration: { id: "integration", updated_at: "v1", metadata: { selected_customer_id: id, analytics_property_id: "111" } } });
  m.config.mockResolvedValue({ apiVersion: "v24", developerToken: "" });
  update.mockReturnValue(query); query.maybeSingle.mockResolvedValue({ data: { id: "integration" } });
});
afterEach(() => vi.unstubAllGlobals());
describe("preparation without campaign writes", () => {
  it("creates a single secondary action and stores only confirmed identifiers under the authorized tenant", async () => {
    m.read.mockResolvedValueOnce(identity).mockResolvedValueOnce({ results: [] }).mockResolvedValueOnce({ results: [{ conversionAction: action }] });
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ results: [{ resourceName: action.resourceName }] })));
    const result = await prepareAdsConversion(client as never, org, false, id);
    expect(result).toMatchObject({ adsConversionId: "AW-12345678", label: "AbCd_1234", event: "begin_checkout", primary: false });
    expect(m.token).toHaveBeenCalledWith(client, org, "adwords");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://googleads.googleapis.com/v24/customers/${id}/conversionActions:mutate`);
    expect(init.headers["developer-token"]).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ operations: [{ create: conversionCreate(org, false) }], partialFailure: false });
    expect(query.eq).toHaveBeenCalledWith("organization_id", org); expect(query.eq).toHaveBeenCalledWith("updated_at", "v1");
    expect(update.mock.calls[0][0].metadata.analytics_property_id).toBe("111");
    expect(JSON.stringify(update.mock.calls)).not.toContain("secret-token");
    expect(client.from.mock.calls.every(([table]) => table === "organization_integrations")).toBe(true);
  });
  it("reuses the deterministic action on retries, without modifying it or installing tags", async () => {
    m.read.mockResolvedValueOnce(identity).mockResolvedValueOnce({ results: [{ conversionAction: action }] });
    await prepareAdsConversion(client as never, org, false, id); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("reconciles an uncertain mutation by name without a second mutation", async () => {
    m.read.mockResolvedValueOnce(identity).mockResolvedValueOnce({}).mockResolvedValueOnce({ results: [{ conversionAction: action }] });
    fetchMock.mockRejectedValue(new Error("network timeout"));
    expect((await prepareAdsConversion(client as never, org, false, id)).resourceName).toBe(action.resourceName);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([
    { ...identity.results[0].customer, manager: true },
    { ...identity.results[0].customer, status: "CANCELED" },
    { ...identity.results[0].customer, conversionTrackingSetting: { googleAdsConversionCustomer: "customers/9999999999" } },
  ])("does not mutate managers, disabled accounts or cross-account conversion owners", async customer => {
    m.read.mockResolvedValueOnce({ results: [{ customer }] });
    await expect(prepareAdsConversion(client as never, org, false, id)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled(); expect(update).not.toHaveBeenCalled();
  });
  it("refuses a stale account selection", async () => {
    m.read.mockResolvedValueOnce(identity);
    await expect(prepareAdsConversion(client as never, org, false, "9999999999")).rejects.toThrow("mudou");
    expect(fetchMock).not.toHaveBeenCalled(); expect(update).not.toHaveBeenCalled();
  });
  it("does not overwrite an action changed to primary, or reuse an incompatible event", async () => {
    m.read.mockResolvedValueOnce(identity).mockResolvedValueOnce({ results: [{ conversionAction: { ...action, primaryForGoal: true } }] });
    await expect(prepareAdsConversion(client as never, org, false, id)).rejects.toThrow("alterada"); expect(update).not.toHaveBeenCalled(); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("reports a concurrent selection change after remote creation instead of overwriting metadata", async () => {
    m.read.mockResolvedValueOnce(identity).mockResolvedValueOnce({ results: [{ conversionAction: action }] }); query.maybeSingle.mockResolvedValue({ data: null });
    await expect(prepareAdsConversion(client as never, org, false, id)).rejects.toThrow("conexão mudou");
  });
  it("extracts only one validated destination, rejecting ambiguous snippets and foreign saved accounts", () => {
    expect(conversionDestination([{ eventSnippet: "<script>alert(1)</script>" }])).toBeNull();
    expect(conversionDestination([...action.tagSnippets, { eventSnippet: "{'send_to':'AW-99999999/Other123'}" }])).toBeNull();
    expect(savedConversion({ customerId: "9999999999", resourceName: action.resourceName }, id)).toBeNull();
    expect(conversionCreate(org, true)).toMatchObject({ category: "SIGNUP", primaryForGoal: false, valueSettings: { defaultValue: 0 } });
  });
  it("allows disabling own signup measurement even after Google access is revoked", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { id: "own", metadata: { platform_signup_measurement: true, selected_customer_id: id }, updated_at: "before" } }).mockResolvedValueOnce({ data: { id: "own" } });
    m.token.mockRejectedValue(new Error("revoked"));
    expect(await setPlatformSignupMeasurement(client as never, org, false)).toEqual({ enabled: false });
    expect(m.token).not.toHaveBeenCalled(); expect(fetchMock).not.toHaveBeenCalled();
    expect(update.mock.calls[0][0].metadata).toEqual({ selected_customer_id: id, platform_signup_measurement: false });
  });
});
