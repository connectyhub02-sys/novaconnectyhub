import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { listContactLists, saveContactListFromApi } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const offset = Number(new URL(request.url).searchParams.get("offset") || 0);
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.contact_lists.list", write: false }, (context) => listContactLists(context, offset));
}
/** Creates a list, or a new revision when id and revision are sent. */
export function POST(request: Request) {
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:whatsapp:write", operation: "whatsapp.contact_lists.save", write: true, maxBody: 2_000_000 }, (context, body) => saveContactListFromApi(context, body));
}
