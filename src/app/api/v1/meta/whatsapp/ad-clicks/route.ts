import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { whatsappAdClicks } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Click-to-WhatsApp ads a contact clicked in the last 30 days (?phone=). */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.ad_clicks.list", write: false }, (context) => whatsappAdClicks(context, new URL(request.url).searchParams));
}
