import { extendedEndpoint } from "@/lib/connectyhub-api/meta-extended";
import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { adsCampaigns } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return metaEndpoint(request, { family: "ads_read", scope: "meta:read", operation: "ads.campaigns.list", write: false }, (context) => adsCampaigns(context, new URL(request.url).searchParams));
}

export function POST(request:Request) {
  return extendedEndpoint(request,"create_campaign");
}
