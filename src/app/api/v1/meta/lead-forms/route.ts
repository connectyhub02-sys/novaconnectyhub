import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { leadForms } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Instant forms of the connected Page and whether ConnectyHub imports their leads. */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "lead_ads", scope: "meta:read", operation: "lead_ads.forms.list", write: false }, (context) => leadForms(context));
}
