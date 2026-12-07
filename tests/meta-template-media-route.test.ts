import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({access: vi.fn(), connection: vi.fn(), read: vi.fn(), store: vi.fn()}));
vi.mock("@/lib/meta/whatsapp-auth", () => ({officialAccess: mock.access, OfficialAccessError: class extends Error {constructor(message: string, public status: number) {super(message);}}}));
vi.mock("@/lib/meta/whatsapp-cloud", () => ({officialConnection: mock.connection}));
vi.mock("@/lib/meta/template-media", () => ({readTemplateImage: mock.read, storeTemplateImage: mock.store, imagePreview: (asset: unknown) => asset}));
import { GET, POST } from "../src/app/api/dashboard/integrations/meta/whatsapp/template-media/route";
import { OfficialAccessError } from "../src/lib/meta/whatsapp-auth";
beforeEach(() => {vi.resetAllMocks(); mock.access.mockResolvedValue({client: {}, organizationId: "org-authorized", actorId: "actor", admin: false}); mock.connection.mockResolvedValue({organization_id: "org-authorized"});});
it("denies unauthenticated private image reads before touching storage", async () => {
  mock.access.mockRejectedValue(new OfficialAccessError("Sessão obrigatória", 401));
  expect((await GET(new NextRequest("https://app.test/api?sender=123456&id=image"))).status).toBe(401);
  expect(mock.read).not.toHaveBeenCalled();
});
it("scopes the sender to the authorized organization and refuses foreign senders", async () => {
  mock.connection.mockResolvedValue(null);
  expect((await GET(new NextRequest("https://app.test/api?sender=999999&id=image&organizationId=other"))).status).toBe(404);
  expect(mock.connection).toHaveBeenCalledWith({}, "org-authorized", "999999"); expect(mock.read).not.toHaveBeenCalled();
});
it("serves private originals with no shared cache and uploads under the current actor", async () => {
  mock.read.mockResolvedValue(new File(["png"], "test.png", {type: "image/png"}));
  const response = await GET(new NextRequest("https://app.test/api?sender=123456&id=image"));
  expect(response.headers.get("cache-control")).toBe("private, no-store"); expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  const body = new FormData(); body.append("file", new File(["png"], "test.png", {type: "image/png"}));
  mock.store.mockResolvedValue({id: "asset", filename: "test.png"});
  expect((await POST(new NextRequest("https://app.test/api?sender=123456", {method: "POST", body}))).status).toBe(200);
  expect(mock.store.mock.calls[0][2]).toBe("actor");
});
