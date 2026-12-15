import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { sendText } = vi.hoisted(() => ({ sendText: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/connectyhub-api/gateway", () => ({
  GatewayHttpError: class extends Error { constructor(public status: number, public code: string, message: string) { super(message); } },
  listGatewayChats: vi.fn(async () => ({ chats: [] })),
  listGatewayContacts: vi.fn(async () => []),
  listGatewayInstances: vi.fn(async () => [{ id: "n1" }]),
  listGatewayMessages: vi.fn(async () => []),
  proxyGatewayProviderRequest: vi.fn(async () => ({ body: { can_start_chats: true } })),
  sendGatewayTextMessage: sendText,
}));
vi.mock("@/lib/connectyhub-api/catalog", () => ({ listCatalogProducts: vi.fn(async () => []) }));
import { handleMcpMessage } from "@/lib/connectyhub-api/mcp";

const auth = (scopes: string[]) => ({ apiKey: { scopes } }) as never;

describe("MCP da ConnectyHub", () => {
  it("negocia a versão e lista só o que a chave pode", async () => {
    const init = await handleMcpMessage(auth(["instances:read"]), { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
    expect(init).toMatchObject({ result: { protocolVersion: "2025-03-26", serverInfo: { name: "connectyhub" } } });
    const read = await handleMcpMessage(auth(["instances:read"]), { jsonrpc: "2.0", id: 2, method: "tools/list" }) as { result: { tools: Array<{ name: string }> } };
    expect(read.result.tools.map((tool) => tool.name)).not.toContain("send_text");
    const full = await handleMcpMessage(auth(["instances:read", "messages:send", "provider:proxy"]), { jsonrpc: "2.0", id: 3, method: "tools/list" }) as { result: { tools: Array<{ name: string }> } };
    expect(full.result.tools.map((tool) => tool.name)).toEqual(expect.arrayContaining(["send_text", "check_number_limits"]));
  });

  it("recusa envio sem permissão e responde notificações sem corpo", async () => {
    const denied = await handleMcpMessage(auth(["instances:read"]), { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "send_text", arguments: { instanceId: "n1", number: "5511999999999", text: "Oi" } } });
    expect(denied).toMatchObject({ error: { code: -32602 } });
    expect(sendText).not.toHaveBeenCalled();
    expect(await handleMcpMessage(auth(["instances:read"]), { jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    const ok = await handleMcpMessage(auth(["instances:read", "messages:send"]), { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "send_text", arguments: { instanceId: "n1", number: "5511999999999", text: "Oi" } } });
    expect(ok).toMatchObject({ result: { isError: false } });
    const missing = await handleMcpMessage(auth(["instances:read"]), { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "list_chats", arguments: {} } });
    expect(missing).toMatchObject({ result: { isError: true } });
  });
});
