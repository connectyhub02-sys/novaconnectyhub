import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { changePublishingPost } from "@/lib/connectyhub-api/meta-publishing-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** approve (schedules it when scheduled_for is set), publish (now) or archive. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await ctx.params;
  return metaEndpoint(request, { family: "publishing", scope: "meta:publish", operation: `publishing.posts.${["approve", "publish", "archive"].includes(action) ? action : "unknown"}`, target: id, write: true }, (context) => changePublishingPost(context, id, action));
}
