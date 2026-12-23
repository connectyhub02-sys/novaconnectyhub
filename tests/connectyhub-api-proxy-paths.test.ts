import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { isProxyPathAllowed } from "../src/lib/connectyhub-api/gateway";

it("keeps provider infrastructure and instance token rotation out of the customer proxy", () => {
  for (const path of ["/call/make","/CALL/MAKE/","/calls/token","/instance/token/rotate", "/INSTANCE/TOKEN/ROTATE", "/status", "/status/", "/admin/restart", "/globalwebhook", "/instance/create", "/../admin"]) expect(isProxyPathAllowed(path)).toBe(false);
  for (const path of ["/quick-replies/abc", "/business/catalog/save", "/lead/tags", "/send/event", "/send/status", "/message/find"]) expect(isProxyPathAllowed(path)).toBe(true);
});

it("lets Orkesio-format routes through but keeps inbox lifecycle, tokens, provider webhooks and ledger-skipping sends out", async () => {
  const { isProxySendBypass, standardWebhookEventType } = await import("../src/lib/connectyhub-api/gateway");
  for (const path of ["/inboxes", "/inbox/delete", "/inbox/token", "/access/tokens/x", "/webhooks", "/webhooks/wh_1"]) expect(isProxyPathAllowed(path)).toBe(false);
  for (const path of ["/inbox/limits", "/business-profiles/me", "/replies", "/blocks", "/numbers/check", "/labels/sync", "/access/me"]) expect(isProxyPathAllowed(path)).toBe(true);
  expect(isProxySendBypass("/messages", "POST")).toBe(true);
  expect(isProxySendBypass("/campaigns/c1/pause", "POST")).toBe(true);
  expect(isProxySendBypass("/messages", "GET")).toBe(false);
  expect(isProxySendBypass("/send/text", "POST")).toBe(false);
  expect(standardWebhookEventType("messages", { message: { fromMe: false } })).toBe("message.received");
  expect(standardWebhookEventType("messages", { fromMe: true })).toBe("message.sent");
  expect(standardWebhookEventType("connection", {})).toBe("inbox.status");
});

it("creates keys at the chosen level and keeps full as the default", async () => {
  const { gatewayKeyLevels, gatewayKeyLevelOf } = await import("../src/lib/connectyhub-api/gateway");
  expect(gatewayKeyLevelOf("read")).toBe("read");
  expect(gatewayKeyLevelOf("admin")).toBe("full");
  expect(gatewayKeyLevels.read).not.toContain("messages:send");
  expect(gatewayKeyLevels.send).toContain("messages:send");
  expect(gatewayKeyLevels.manage).not.toContain("provider:proxy");
});
