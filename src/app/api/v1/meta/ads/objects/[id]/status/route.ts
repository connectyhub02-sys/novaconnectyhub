import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { setAdStatus } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pauses or activates a campaign, ad set or ad of the connected account. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "ads_manage", scope: "meta:ads:write", operation: "ads.objects.status", target: id, write: true }, (context, body) => setAdStatus(context, id, body));
}
