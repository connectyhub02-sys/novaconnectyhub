import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { moderateComment } from "@/lib/connectyhub-api/meta-social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** hide, unhide or delete a comment on the company's post. */
export function POST(request: Request) {
  return metaEndpoint(request, { family: "comments", scope: "meta:comments:moderate", operation: "comments.moderate", write: true }, (context, body) => moderateComment(context, body));
}
