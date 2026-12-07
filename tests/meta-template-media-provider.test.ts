import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/security/credentials-crypto", () => ({decryptCredentialValue: () => "private-test-token"}));
vi.mock("@/lib/meta/whatsapp-cloud", () => ({officialSettings: async () => ({graphVersion: "v25.0", appId: "112233", appSecret: "private-secret"}), MetaCloudError: class extends Error {constructor(code: string, public uncertain = false) {super(`Meta ${code}`);}}}));
import { templateMediaProvider } from "../src/lib/meta/template-media-provider";
const http = vi.fn(), connection = {phone_number_id: "445566", encrypted_token: "encrypted"};
const file = new File(["test bytes"], "example.png", {type: "image/png"});
beforeEach(() => {vi.resetAllMocks(); vi.stubGlobal("fetch", http);});
afterEach(() => vi.unstubAllGlobals());
it("uploads approval samples through a resumable app session with binary data", async () => {
  http.mockResolvedValueOnce(Response.json({id: "upload:session?sig=opaque"})).mockResolvedValueOnce(Response.json({h: "4:sample-handle"}));
  expect(await (await templateMediaProvider({} as never, connection as never)).sample(file)).toBe("4:sample-handle");
  const [[url, start], [upload, finish]] = http.mock.calls;
  expect(url.pathname).toBe("/v25.0/112233/uploads"); expect(url.searchParams.get("file_length")).toBe(String(file.size));
  expect(start.headers.Authorization).toBe("Bearer private-test-token");
  expect(upload.pathname).toBe("/v25.0/upload:session"); expect(upload.searchParams.get("sig")).toBe("opaque");
  expect(finish.headers).toMatchObject({Authorization: "OAuth private-test-token", file_offset: "0"});
  expect(finish.body).toBe(file); expect(finish.redirect).toBe("error");
});
it("uploads message media to the selected phone and returns a numeric ID", async () => {
  http.mockResolvedValue(Response.json({id: "987654321"}));
  expect(await (await templateMediaProvider({} as never, connection as never)).message(file)).toBe("987654321");
  const [url, options] = http.mock.calls[0]; expect(url.pathname).toBe("/v25.0/445566/media");
  expect(options.body.get("messaging_product")).toBe("whatsapp"); expect(options.body.get("file").name).toBe("example.png");
});
it.each(["https://evil.test/upload", "upload:abc/../../445566/messages", "upload:abc#fragment"])("rejects an invalid upload session %s", async id => {
  http.mockResolvedValueOnce(Response.json({id}));
  await expect((await templateMediaProvider({} as never, connection as never)).sample(file)).rejects.toThrow();
  expect(http).toHaveBeenCalledTimes(1);
});
it("sanitizes upstream errors and marks uncertain transport failures", async () => {
  http.mockResolvedValueOnce(Response.json({error: {code: 190, message: "private-test-token"}}, {status: 400}));
  await expect((await templateMediaProvider({} as never, connection as never)).sample(file)).rejects.toThrow("Meta 190");
  http.mockRejectedValueOnce(new Error("network"));
  await expect((await templateMediaProvider({} as never, connection as never)).message(file)).rejects.toMatchObject({uncertain: true});
});
