import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { listConversations } from "@/lib/connectyhub-api/meta-social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Messenger and Instagram Direct conversations, newest first (50 per page, before=next_before). */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "inbox", scope: "meta:read", operation: "inbox.conversations.list", write: false }, (context) => listConversations(context, new URL(request.url).searchParams));
}
