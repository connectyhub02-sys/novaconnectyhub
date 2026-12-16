import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { listLeads } from "@/lib/connectyhub-api/meta-growth-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Leads received from instant forms, newest first (form_id, before=next_before). */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "lead_ads", scope: "meta:read", operation: "lead_ads.leads.list", write: false }, (context) => listLeads(context, new URL(request.url).searchParams));
}
