import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { getCampaign } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.campaigns.get", write: false }, (context) => getCampaign(context, id));
}
