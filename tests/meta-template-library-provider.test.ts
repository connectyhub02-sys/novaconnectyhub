import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/client-os/guided-oauth", () => ({ loadMetaGuidedOAuthConfig: async () => ({ graphVersion: "v25.0", appSecret: "test-secret" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "test-only-token" }));
import { provider } from "../src/lib/meta/template-library-provider";
const fetchMock = vi.fn(), eq = vi.fn(), maybeSingle = vi.fn();
const builder = { select: () => builder, eq, maybeSingle };
const client = { from: () => builder };
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock); eq.mockReturnValue(builder); maybeSingle.mockResolvedValue({ data: { waba_id: "123456", encrypted_token: "test" }, error: null }); });
afterEach(() => vi.unstubAllGlobals());
it("requires the selected sender to belong to the authorized organization", async () => {
  maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(provider(client as never, "org-a", "987654")).rejects.toThrow(/não está conectado/);
  expect(eq.mock.calls).toEqual([["organization_id", "org-a"], ["phone_number_id", "987654"], ["status", "connected"]]); expect(fetchMock).not.toHaveBeenCalled();
});
it("never returns the provider pagination URL or bearer token to the UI", async () => {
  fetchMock.mockResolvedValue(Response.json({ data: [{ id: "12", name: "sample", category: "UTILITY", language: "pt_BR", body: "Mensagem", header_param_types: ["DOCUMENT"] }], paging: { next: "https://graph.facebook.com/?access_token=test-only-token", cursors: { after: "opaque-next" } } }));
  const result = await (await provider(client as never, "org-a", "987654")).library({ language: "pt_BR" });
  expect(result.after).toBe("opaque-next"); expect(JSON.stringify(result)).not.toContain("test-only-token"); expect(result.data[0].header_param_types).toEqual(["DOCUMENT"]);
  const [url, options] = fetchMock.mock.calls[0]; expect(url.pathname).toBe("/v25.0/message_template_library"); expect(options.headers.Authorization).toBe("Bearer test-only-token"); expect(url.searchParams.has("appsecret_proof")).toBe(true);
});
it("hides upstream messages and marks ambiguous creation failures", async () => {
  fetchMock.mockResolvedValue(Response.json({ error: { code: 2, message: "secret test-only-token" } }, { status: 503 }));
  await expect((await provider(client as never, "org-a", "987654")).create({})).rejects.toMatchObject({ uncertain: true, status: 502 });
});
