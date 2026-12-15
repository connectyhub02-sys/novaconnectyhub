import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/connectyhub-api/gateway", () => ({
  GatewayHttpError: class extends Error { constructor(public status: number, public code: string, message: string) { super(message); } },
}));
import { assertMcpAllowed, mcpDisabledForClient, recordMcpCall } from "@/lib/connectyhub-api/mcp-control";

const db = (enabled: boolean | null, inserts: unknown[] = []) => ({
  from: (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) q[m] = () => q;
    q.maybeSingle = async () => ({ data: table === "connectyhub_mcp_settings" && enabled !== null ? { enabled } : null, error: enabled === null ? { message: "missing" } : null });
    q.insert = (row: unknown) => { inserts.push(row); return Promise.resolve({ error: null }); };
    return q;
  },
});
const auth = (client: unknown, metadata: Record<string, unknown> = {}) =>
  ({ client, apiClient: { id: "c1", organization_id: "o1", metadata }, apiKey: { id: "k1" } }) as never;

describe("controle do MCP", () => {
  it("bloqueia por cliente sem depender da chave geral", async () => {
    expect(mcpDisabledForClient({ mcp_disabled: true })).toBe(true);
    expect(mcpDisabledForClient(null)).toBe(false);
    await expect(assertMcpAllowed(auth(db(true), { mcp_disabled: true }))).rejects.toThrow(/desligado para esta conta/);
    await expect(assertMcpAllowed(auth(db(true)))).resolves.toBeUndefined();
  });

  it("registra a chamada com cliente, chave, ferramenta e resultado", async () => {
    const inserts: unknown[] = [];
    await recordMcpCall(auth(db(true, inserts)), { method: "tools/call", tool: "send_text", ok: false, error: "not_on_whatsapp", durationMs: 12.4 });
    expect(inserts[0]).toMatchObject({ client_id: "c1", organization_id: "o1", api_key_id: "k1", tool: "send_text", ok: false, error: "not_on_whatsapp", duration_ms: 12 });
  });
});
