import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { numberHealth } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Quality, limits, profile and statistics of a granted number, plus the account's campaign capacity. */
export async function GET(request: Request, ctx: { params: Promise<{ connectionId: string }> }) {
  const { connectionId } = await ctx.params;
  const params = new URL(request.url).searchParams;
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.numbers.health", write: false },
    (context) => numberHealth(context, connectionId, params.get("section") || "overview", Number(params.get("days") || 7)));
}
