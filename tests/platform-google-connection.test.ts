import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ client: vi.fn(), token: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: m.client }));
vi.mock("@/lib/analytics/organization-analytics", () => ({ organizationAnalyticsToken: m.token }));
import { platformGoogleConnection } from "@/lib/analytics/platform-google-connection";
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn() }, client = { from: vi.fn(() => query) };
beforeEach(() => { vi.clearAllMocks(); m.client.mockReturnValue(client); m.token.mockResolvedValue({ token: "own-token", integration: { metadata: { analytics_property_id: "333", analytics_measurement_id: "G-AAAA", search_console_site_url: "https://own.test/" } } }); });
describe("admin reports follow Central Google", () => {
  it("resolves only the active internal operation and its selected Analytics property", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { id: "internal-org" } }).mockResolvedValueOnce({ data: { id: "connection", status: "connected" } });
    expect(await platformGoogleConnection("analytics.readonly")).toMatchObject({ propertyId: "333", token: "own-token" });
    expect(query.eq).toHaveBeenCalledWith("slug", "connectyhub-platform-whatsapp"); expect(query.eq).toHaveBeenCalledWith("plan_code", "internal");
    expect(query.eq).toHaveBeenCalledWith("organization_id", "internal-org"); expect(m.token).toHaveBeenCalledWith(client, "internal-org", "analytics.readonly");
  });
  it("allows legacy reads only when no own OAuth connection exists", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { id: "internal-org" } }).mockResolvedValueOnce({ data: null });
    expect(await platformGoogleConnection("webmasters.readonly")).toBeNull(); expect(m.token).not.toHaveBeenCalled();
  });
  it("does not fall back to another credential after revocation or lookup failure", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { id: "internal-org" } }).mockResolvedValueOnce({ data: { id: "connection", status: "revoked" } });
    m.token.mockRejectedValue(new Error("Reconecte o Google"));
    await expect(platformGoogleConnection("analytics.readonly")).rejects.toThrow("Reconecte");
    query.maybeSingle.mockResolvedValueOnce({ error: {} });
    await expect(platformGoogleConnection("analytics.readonly")).rejects.toThrow("operação própria");
  });
});
