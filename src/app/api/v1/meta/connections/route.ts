import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { metaConnections } from "@/lib/connectyhub-api/meta-onboarding";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Meta assets the company connected: page, Instagram, ad account and WhatsApp numbers. */
export function GET(request: Request) {
  return metaEndpoint(request, { family: "connections", scope: "meta:read", operation: "connections.list", write: false },
    (context) => metaConnections(context.auth.client, context.auth.apiClient.organization_id));
}
