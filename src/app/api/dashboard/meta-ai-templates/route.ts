import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { generateAiTemplate, quoteAiTemplate } from "@/lib/meta/ai-templates";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 180;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/** The AI reads the company and writes campaign templates or a lead form. `quote` shows the credits; `generate` spends them. */
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-ai-templates", maxPayloadBytes: 4000, rateLimit: { limit: 12, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request), body = await request.json() as Record<string, unknown>;
    const kind = body.kind === "form" ? "form" as const : body.kind === "campaign" ? "campaign" as const : null, goal = typeof body.goal === "string" ? body.goal : "";
    if (!kind) throw Error("Escolha modelo de campanha ou formulário.");
    if (body.action === "quote") return json(await quoteAiTemplate(client, organizationId, kind, goal));
    if (body.action !== "generate" || typeof body.requestId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.requestId)) throw Error("Solicitação inválida.");
    return json(await generateAiTemplate(client, organizationId, workspace.user.id, body.requestId, kind, goal));
  } catch (e) { return json({ error: e instanceof Error && e.message.length < 300 ? e.message : "A IA está indisponível agora." }, e instanceof AnalyticsAccessError ? e.status : 400); }
}
