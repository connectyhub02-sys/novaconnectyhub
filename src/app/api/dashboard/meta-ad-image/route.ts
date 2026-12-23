import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { generateAdImage, parseAdImageBrief, quoteAdImage } from "@/lib/meta/ai-ad-image";
import { creativeProducts } from "@/lib/meta/creative-studio";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (e: unknown) => json({ error: e instanceof Error && e.message.length < 300 ? e.message : "Criação de imagem indisponível." }, e instanceof AnalyticsAccessError ? e.status : 400);

/** Products of the store that can be used in the image. */
export async function GET(request: Request) {
  try { const { client, organizationId } = await requireAdsManager(request); return json({ products: (await creativeProducts(client, organizationId)).filter(p => p.image) }); } catch (e) { return fail(e); }
}
/** `quote` shows the credits; `generate` spends the company's credits and stores the image in its library. */
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-ad-image", maxPayloadBytes: 17_000_000, rateLimit: { limit: 12, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request), body = await request.json() as Record<string, unknown>, brief = parseAdImageBrief(body);
    if (body.action === "quote") return json(await quoteAdImage(client, organizationId, brief));
    if (body.action !== "generate" || typeof body.requestId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.requestId)) throw Error("Solicitação inválida.");
    return json(await generateAdImage(client, organizationId, workspace.user.id, body.requestId, brief));
  } catch (e) { return fail(e); }
}
