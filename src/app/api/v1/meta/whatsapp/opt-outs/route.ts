import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { addOptOuts, listOptOuts } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const offset = Number(new URL(request.url).searchParams.get("offset") || 0);
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.opt_outs.list", write: false }, (context) => listOptOuts(context, Number.isSafeInteger(offset) && offset >= 0 ? offset : 0));
}
/** Records contacts who asked not to receive campaigns. There is no API to undo it. */
export function POST(request: Request) {
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:whatsapp:write", operation: "whatsapp.opt_outs.add", write: true, maxBody: 200_000 }, (context, body) => addOptOuts(context, body));
}
