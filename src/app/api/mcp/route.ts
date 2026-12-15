import { NextResponse, type NextRequest } from "next/server";
import { authenticateGatewayRequest, formatGatewayError } from "@/lib/connectyhub-api/gateway";
import { handleMcpMessage } from "@/lib/connectyhub-api/mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** ConnectyHub MCP (Streamable HTTP, stateless). Auth: the ConnectyHub API key (Bearer or x-connectyhub-api-key). */
export async function POST(request: NextRequest) {
  let auth;
  try {
    auth = await authenticateGatewayRequest(request, ["instances:read"]);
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
    const reply = await handleMcpMessage(auth, (message && typeof message === "object" ? message : {}) as Parameters<typeof handleMcpMessage>[1]);
    if (reply) replies.push(reply);
  }
  if (!replies.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? replies : replies[0]);
}

/** No server-initiated stream: clients use POST only. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
