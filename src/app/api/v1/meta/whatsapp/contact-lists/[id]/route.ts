import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { archiveContactList, getContactList } from "@/lib/connectyhub-api/meta-whatsapp-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, ctx: Context) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.contact_lists.get", write: false }, (context) => getContactList(context, id));
}
/** Archives the list; campaigns that used it keep their copy. */
export async function DELETE(request: Request, ctx: Context) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "whatsapp_campaigns", scope: "meta:whatsapp:write", operation: "whatsapp.contact_lists.archive", target: id, write: true }, (context) => archiveContactList(context, id));
}
