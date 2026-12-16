import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { pixelStatus, sendPixelEvent } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return metaEndpoint(request, { family: "pixel_conversions", scope: "meta:read", operation: "pixel.events.list", write: false }, (context) => pixelStatus(context));
}
/** Website event through the Conversions API, only with the visitor's consent. */
export function POST(request: Request) {
  return metaEndpoint(request, { family: "pixel_conversions", scope: "meta:events:write", operation: "pixel.events.create", write: true }, (context, body) => sendPixelEvent(context, body));
}
