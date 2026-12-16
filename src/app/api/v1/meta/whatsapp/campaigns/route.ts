import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { createCampaign, listCampaigns } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const family = "whatsapp_campaigns";
export function GET(request: Request) {
  return metaEndpoint(request, { family, scope: "meta:read", operation: "whatsapp.campaigns.list", write: false }, (context) => listCampaigns(context));
}
/** Creates a campaign draft. It never starts by itself: review it and call POST /campaigns/{id}/start. */
export function POST(request: Request) {
  return metaEndpoint(request, { family, scope: "meta:whatsapp:write", operation: "whatsapp.campaigns.create", write: true, maxBody: 400_000 }, (context, body) => createCampaign(context, body));
}
