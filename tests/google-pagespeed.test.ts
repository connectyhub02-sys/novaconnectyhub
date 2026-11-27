import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ access: vi.fn(), credential: null as string | null, calls: [] as unknown[][], fetch: vi.fn() }));
vi.mock("@/lib/google/hub-access", () => ({ googleHubAccess: m.access }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: (value: string) => value }));
vi.mock("@/lib/security/public-request-guard", () => ({ validatePublicWriteRequest: () => ({ ok: true }) }));
import { POST } from "@/app/api/dashboard/integrations/google/pagespeed/route";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
beforeEach(() => {
  vi.clearAllMocks(); m.credential = null; m.calls.length = 0; vi.stubEnv("GOOGLE_PAGESPEED_API_KEY", ""); vi.stubGlobal("fetch", m.fetch);
  const q: Record<string, unknown> = {};
  for (const method of ["select", "eq", "is"]) q[method] = (...args: unknown[]) => { m.calls.push([method, ...args]); return q; };
  q.maybeSingle = async () => ({ data: m.credential ? { encrypted_value: m.credential } : null, error: null });
  m.access.mockResolvedValue({ client: { from: () => q }, siteUrl: "https://www.connectyhub.com.br/loja/company-a" });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const request = () => new Request("https://www.connectyhub.com.br/api/dashboard/integrations/google/pagespeed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: "http://localhost/admin" }) });
describe("PageSpeed boundaries and real scores", () => {
  it("requires a session before consulting credentials", async () => { m.access.mockRejectedValue(new OrganizationAnalyticsError("Sessão obrigatória.", 401)); expect((await POST(request())).status).toBe(401); expect(m.calls).toEqual([]); expect(m.fetch).not.toHaveBeenCalled(); });
  it("reports pending configuration without making anonymous quota calls", async () => { const result = await POST(request()); expect(result.status).toBe(422); expect(await result.text()).toContain("habilitado"); expect(m.fetch).not.toHaveBeenCalled(); expect(m.calls).toContainEqual(["eq", "scope", "platform"]); expect(m.calls).toContainEqual(["is", "organization_id", null]); });
  it("uses only the owned public URL and never sends the key to the browser", async () => {
    m.credential = "test-only-key";
    m.fetch.mockResolvedValue(Response.json({ lighthouseResult: { categories: { performance: { id: "performance", title: "Desempenho", score: 0.75 }, seo: { id: "seo", title: "SEO", score: null } }, audits: {} } }));
    const result = await POST(request()), body = await result.text();
    const url = new URL(String(m.fetch.mock.calls[0][0])); expect(url.searchParams.get("url")).toBe("https://www.connectyhub.com.br/loja/company-a"); expect(url.searchParams.get("key")).toBe("test-only-key"); expect(body).not.toContain("test-only-key"); expect(JSON.parse(body).categories.map((c: { score: number | null }) => c.score)).toEqual([75, null]);
  });
  it("does not fabricate scores when the provider rejects the request", async () => { m.credential = "test-only-key"; m.fetch.mockResolvedValue(Response.json({}, { status: 429 })); const result = await POST(request()); expect(result.status).toBe(422); expect(await result.json()).toEqual({ error: "A cota do PageSpeed está indisponível. Tente novamente mais tarde." }); });
});
