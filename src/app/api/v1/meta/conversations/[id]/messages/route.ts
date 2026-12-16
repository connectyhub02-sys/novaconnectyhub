import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { conversationMessages, replyConversation } from "@/lib/connectyhub-api/meta-social-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, ctx: Context) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "inbox", scope: "meta:read", operation: "inbox.messages.list", write: false }, (context) => conversationMessages(context, id));
}
/** Replies inside the conversation, within Meta's 24-hour window. */
export async function POST(request: Request, ctx: Context) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "inbox", scope: "meta:inbox:send", operation: "inbox.messages.send", target: id, write: true }, (context, body) => replyConversation(context, id, body));
}
