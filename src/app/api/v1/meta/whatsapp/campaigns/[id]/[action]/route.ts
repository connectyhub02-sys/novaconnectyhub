import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { changeCampaign } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** start (after reviewing cost: cost_accepted + version), pause or cancel. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await ctx.params;
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:whatsapp:write", operation: `whatsapp.campaigns.${["start", "pause", "cancel"].includes(action) ? action : "unknown"}`, target: id, write: true }, (context, body) => changeCampaign(context, id, action, body));
}
