import { NextResponse } from "next/server";
import { authenticateGatewayRequest, formatGatewayError, GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { evaluateMetaCapabilities } from "@/lib/connectyhub-api/meta-capabilities";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** What this API project can use from Meta right now, with the reason and next step for the rest. */
export async function GET(request: Request) {
  try {
    const auth = await authenticateGatewayRequest(request, ["meta:read"]);
    const organizationId = auth.apiClient.organization_id;
    const [integration, grants, project] = await Promise.all([
      auth.client.from("organization_integrations").select("status,scopes,metadata").eq("organization_id", organizationId).eq("provider_id", "meta-ads").maybeSingle(),
      auth.client.from("connectyhub_official_api_grants").select("phone_number_id", { count: "exact", head: true }).eq("client_id", auth.apiClient.id),
      auth.client.from("connectyhub_official_api_projects").select("enabled").eq("client_id", auth.apiClient.id).maybeSingle(),
    ]);
    if (integration.error || grants.error || project.error) {
      throw new GatewayHttpError(503, "capabilities_unavailable", "Não foi possível consultar as capacidades agora. Tente de novo em instantes.");
    }

    const row = integration.data;
    const metadata = (row?.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
    const capabilities = evaluateMetaCapabilities({
      oauth: row ? {
        connected: row.status === "connected",
        grantedPermissions: Array.isArray(row.scopes) ? row.scopes.filter((scope): scope is string => typeof scope === "string") : [],
        facebookPageId: text(metadata.selected_facebook_page_id) ?? text(metadata.facebook_page_id),
        instagramBusinessId: text(metadata.selected_instagram_business_id) ?? text(metadata.instagram_business_id),
        adAccountId: text(metadata.selected_ad_account_id) ?? text(metadata.ad_account_id),
      } : null,
      whatsappGrantCount: grants.count ?? 0,
      officialProjectEnabled: project.data?.enabled === true,
    });

    return NextResponse.json(
      { data: capabilities, checked_at: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const formatted = formatGatewayError(error);
    return NextResponse.json(formatted.body, { status: formatted.status, headers: { "Cache-Control": "private, no-store" } });
  }
}
