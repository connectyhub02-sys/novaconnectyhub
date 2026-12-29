import { NextResponse, type NextRequest } from "next/server";
import { issueWebAction, prepareWebAction } from "@/lib/commerce-agent/web-actions-server";
import {
  validatePublicWriteRequest,
  type PublicWriteGuardResult,
} from "@/lib/security/public-request-guard";
import {
  buildCommerceAgentReply,
  isCommerceAgentBillingError,
  persistCommerceAgentMessage,
  readCommerceAgentBody,
  readCommerceAgentMessage,
  recordCommerceAgentAction,
  resolveCommerceAgentContext,
} from "@/lib/commerce-agent/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const guard = validatePublicWriteRequest({
    headers: request.headers,
    requestUrl: request.url,
    routeKey: "commerce-agent-message",
    maxPayloadBytes: 24 * 1024,
    rateLimit: {
      limit: 50,
      windowMs: 60_000,
    },
  });

  if (!guard.ok) {
    return publicGuardResponse(guard);
  }

  const body = readCommerceAgentBody(await request.json().catch(() => null));
  const message = readCommerceAgentMessage(body);

  if (!message) {
    return NextResponse.json({ error: "Envie uma mensagem." }, { status: 422 });
  }

  const context = await resolveCommerceAgentContext(body);

  if (!context.ok) {
    return NextResponse.json({ error: context.error }, { status: context.status === 200 ? 403 : context.status });
  }

  const savedLeadMessage = await persistCommerceAgentMessage({
    context,
    role: "lead",
    content: message,
  }).catch(() => null);

  if (!savedLeadMessage?.id) {
    return NextResponse.json(
      { error: "Nao foi possivel salvar sua mensagem. Tente novamente em instantes." },
      { status: 503 },
    );
  }

  let reply: string;
  let assisted: Awaited<ReturnType<typeof prepareWebAction>> = null;

  try {
    assisted = await prepareWebAction(context, message).catch(() => null);
    reply = await buildCommerceAgentReply({ context, message, actionNote: assisted?.note });
  } catch (error) {
    const errorMessage = error instanceof Error
      ? error.message
      : "Nao foi possivel contabilizar os creditos do atendimento na loja.";

    return NextResponse.json(
      { error: errorMessage },
      { status: isCommerceAgentBillingError(error) ? 402 : 500 },
    );
  }

  const savedReply = await persistCommerceAgentMessage({
    context,
    role: "assistant",
    content: reply,
  }).catch(() => null);

  if (!savedReply?.id) {
    return NextResponse.json(
      { error: "Sua mensagem foi salva, mas nao foi possivel registrar a resposta. Tente novamente em instantes." },
      { status: 503 },
    );
  }

  await recordCommerceAgentAction({
    context,
    actionType: "message",
    status: "applied",
    requestPayload: { message },
    resultPayload: { reply },
  }).catch(() => undefined);

  if (assisted) {
    try {
      await issueWebAction(context, assisted.action);
    } catch {
      return NextResponse.json({ error: "Não foi possível registrar a ação. Tente novamente." }, { status: 503 });
    }
  }

  return NextResponse.json({
    ...(assisted ? { action: assisted.action } : {}),
    commerceSessionId: context.commerceSessionId,
    message: {
      id: savedReply.id,
      role: "assistant",
      content: reply,
    },
  });
}

function publicGuardResponse(guard: Extract<PublicWriteGuardResult, { ok: false }>) {
  const headers = guard.retryAfterSeconds
    ? { "Retry-After": String(guard.retryAfterSeconds) }
    : undefined;

  return NextResponse.json({ error: guard.message }, { status: guard.status, headers });
}
