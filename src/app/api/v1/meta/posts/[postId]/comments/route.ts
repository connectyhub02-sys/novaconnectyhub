import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { listComments } from "@/lib/connectyhub-api/meta-social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ postId: string }> }) {
  const { postId } = await ctx.params;
  return metaEndpoint(request, { family: "comments", scope: "meta:read", operation: "comments.list", write: false }, (context) => listComments(context, postId, new URL(request.url).searchParams));
}
