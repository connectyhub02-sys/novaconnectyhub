import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { listPosts } from "@/lib/connectyhub-api/meta-social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Published posts of the connected Page (network=facebook) or Instagram account (network=instagram). */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "comments", scope: "meta:read", operation: "comments.posts.list", write: false }, (context) => listPosts(context, new URL(request.url).searchParams));
}
