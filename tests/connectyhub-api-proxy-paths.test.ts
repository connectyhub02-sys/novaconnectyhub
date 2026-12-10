import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { isProxyPathAllowed } from "../src/lib/connectyhub-api/gateway";

it("keeps provider infrastructure and instance token rotation out of the customer proxy", () => {
  for (const path of ["/instance/token/rotate", "/INSTANCE/TOKEN/ROTATE", "/status", "/status/", "/admin/restart", "/globalwebhook", "/instance/create", "/../admin"]) expect(isProxyPathAllowed(path)).toBe(false);
  for (const path of ["/quick-replies/abc", "/business/catalog/save", "/lead/tags", "/send/event", "/send/status", "/message/find"]) expect(isProxyPathAllowed(path)).toBe(true);
});
