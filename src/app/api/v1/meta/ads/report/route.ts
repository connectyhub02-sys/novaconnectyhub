import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { adsReport } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Results of the connected ad account: spend, reach, clicks, leads and per-campaign rows. */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "ads_read", scope: "meta:read", operation: "ads.report", write: false }, (context) => adsReport(context, new URL(request.url).searchParams));
}
