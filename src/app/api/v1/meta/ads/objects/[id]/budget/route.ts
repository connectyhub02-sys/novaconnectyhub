import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { setAdBudget } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Changes the daily budget (BRL) of a campaign or ad set, up to the project's ceiling. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "ads_manage", scope: "meta:ads:write", operation: "ads.objects.budget", target: id, write: true }, (context, body) => setAdBudget(context, id, body));
}
