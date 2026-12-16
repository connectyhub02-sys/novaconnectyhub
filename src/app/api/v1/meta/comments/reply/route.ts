import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { replyComment } from "@/lib/connectyhub-api/meta-social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public reply to a comment on the company's post. */
export function POST(request: Request) {
  return metaEndpoint(request, { family: "comments", scope: "meta:inbox:send", operation: "comments.reply", write: true }, (context, body) => replyComment(context, body));
}
