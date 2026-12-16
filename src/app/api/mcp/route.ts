import { NextResponse, type NextRequest } from "next/server";
import { authenticateGatewayRequest, formatGatewayError, GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { handleMcpMessage, toolsForKey } from "@/lib/connectyhub-api/mcp";
import { assertMcpAllowed, recordMcpCall } from "@/lib/connectyhub-api/mcp-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** ConnectyHub MCP (Streamable HTTP, stateless). Auth: the ConnectyHub API key (Bearer or x-connectyhub-api-key). */
export async function POST(request: NextRequest) {
  let auth;
  try {
    auth = await authenticateGatewayRequest(request);
    // Any key with at least one MCP tool may connect; each tool still requires its own scope.
    if (!toolsForKey(auth).length) throw new GatewayHttpError(403, "insufficient_scope", "Esta chave não tem permissão para nenhuma ferramenta do MCP.");
    await assertMcpAllowed(auth);
  } catch (error) {
    const formatted = formatGatewayError(error);
    return NextResponse.json(formatted.body, {
      status: formatted.status,
      headers: formatted.status === 401 ? { "WWW-Authenticate": 'Bearer realm="connectyhub"' } : undefined,
    });
  }
  const body = await request.json().catch(() => undefined) as unknown;
  if (body === undefined) return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido." } }, { status: 400 });
  const messages = Array.isArray(body) ? body : [body];
  if (!messages.length || messages.length > 20) return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Pedido inválido." } }, { status: 400 });
  const replies = [];
  for (const message of messages) {
    const rpc = (message && typeof message === "object" ? message : {}) as Parameters<typeof handleMcpMessage>[1];
    const startedAt = Date.now();
    const reply = await handleMcpMessage(auth, rpc);
    if (reply) replies.push(reply);
    // Every call is recorded for the admin (pings and notifications are not).
    if (rpc.method === "initialize" || rpc.method === "tools/list" || rpc.method === "tools/call") {
      const failure = mcpFailure(reply);
      await recordMcpCall(auth, {
        method: rpc.method,
        tool: rpc.method === "tools/call" && typeof rpc.params?.name === "string" ? rpc.params.name : null,
        ok: !failure,
        error: failure,
        durationMs: Date.now() - startedAt,
      });
    }
  }
  if (!replies.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? replies : replies[0]);
}

function mcpFailure(reply: unknown): string | null {
  if (!reply || typeof reply !== "object") return null;
  const record = reply as { error?: { message?: string }; result?: { isError?: boolean; content?: Array<{ text?: string }> } };
  if (record.error) return record.error.message ?? "erro";
  if (record.result?.isError) return record.result.content?.[0]?.text ?? "erro";
  return null;
}

/** No server-initiated stream: clients use POST only. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
