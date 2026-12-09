import { NextResponse } from "next/server";
import { googleHubAccess } from "@/lib/google/hub-access";
import { discoverGoogleAdsAccounts } from "@/lib/google/ads-accounts";
import { organizationAnalyticsToken, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request);
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId, "adwords");
    const result = await discoverGoogleAdsAccounts(token, await loadGoogleGuidedOAuthConfig({ client: ctx.client }), integration.metadata);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível consultar as contas." }, { status: error instanceof OrganizationAnalyticsError ? error.status : 403, headers: { "Cache-Control": "private, no-store" } });
  }
}
