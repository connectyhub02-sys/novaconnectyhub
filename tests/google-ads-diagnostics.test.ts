import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ token: vi.fn(), config: vi.fn() }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: mock.token }));
vi.mock("@/lib/client-os/guided-oauth", () => ({ loadGoogleGuidedOAuthConfig: mock.config }));
import { adsDiagnostics } from "@/lib/google/ads-diagnostics";
const fetchMock = vi.fn();
const reply = (data: unknown) => new Response(JSON.stringify(data));
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock); mock.token.mockResolvedValue({ token: "private", integration: { metadata: { selected_customer_id: "1234567890" } } }); mock.config.mockResolvedValue({ developerToken: "" }); });
afterEach(() => vi.unstubAllGlobals());
describe("Google Ads diagnosis", () => {
  it("reads manager identity and children without asking for campaign metrics or sending empty credentials", async () => {
    fetchMock.mockResolvedValueOnce(reply({ results: [{ customer: { id: "1234567890", manager: true } }] })).mockResolvedValueOnce(reply({ results: [] }));
    const result = await adsDiagnostics({} as never, "own-org");
    expect(mock.token).toHaveBeenCalledWith({}, "own-org", "adwords"); expect(result.account.manager).toBe(true);
    expect(fetchMock.mock.calls[0][1].headers["developer-token"]).toBeUndefined();
    expect(fetchMock.mock.calls.every(call => !JSON.parse(call[1].body).query.includes("metrics."))).toBe(true);
    expect(JSON.stringify(result)).not.toContain("private");
  });
  it("reads conversion actions only for the selected advertiser", async () => {
    fetchMock.mockResolvedValueOnce(reply({ results: [{ customer: { id: "1234567890", manager: false } }] })).mockResolvedValueOnce(reply({ results: [{ conversionAction: { id: "1", name: "Lead" } }] }));
    const result = await adsDiagnostics({} as never, "own-org");
    expect(result.conversions[0].name).toBe("Lead"); expect(String(fetchMock.mock.calls[1][0])).toContain("/1234567890/"); expect(JSON.parse(fetchMock.mock.calls[1][1].body).query).toContain("FROM conversion_action");
  });
  it("does not guess an account when selection is missing", async () => { mock.token.mockResolvedValue({ integration: { metadata: {} } }); await expect(adsDiagnostics({} as never, "own-org")).rejects.toThrow("Selecione"); expect(fetchMock).not.toHaveBeenCalled(); });
});
