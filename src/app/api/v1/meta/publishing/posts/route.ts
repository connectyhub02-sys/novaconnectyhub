import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { createPublishingPost, listPublishingPosts } from "@/lib/connectyhub-api/meta-publishing-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Calendar of posts (from/until in ISO 8601), with status and media. */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "publishing", scope: "meta:read", operation: "publishing.posts.list", write: false }, (context) => listPublishingPosts(context, new URL(request.url).searchParams));
}
export function POST(request: Request) {
  return metaEndpoint(request, { family: "publishing", scope: "meta:publish", operation: "publishing.posts.create", write: true, maxBody: 100_000 }, (context, body) => createPublishingPost(context, body));
}
