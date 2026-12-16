import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { changeLeadForm } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** enable { enabled } turns lead delivery on or off; import brings the 25 most recent leads. */
export async function POST(request: Request, ctx: { params: Promise<{ formId: string; action: string }> }) {
  const { formId, action } = await ctx.params;
  return metaEndpoint(request, { family: "lead_ads", scope: "meta:leads:write", operation: `lead_ads.forms.${action === "import" ? "import" : "enable"}`, target: formId, write: true }, (context, body) => changeLeadForm(context, formId, action, body));
}
