import { dataManagerAvailable, dataManagerScope } from "@/lib/google/data-manager";
import { businessAvailable, businessScope } from "@/lib/google/business-profile";
import { randomUUID } from "node:crypto";
import { isGoogleService, serviceScopes, serviceAvailable } from "@/lib/google/services-policy";
import { NextResponse, type NextRequest } from "next/server";
import { assertBillableAccess } from "@/lib/billing/trial";
// Platform admins act on ConnectyHub's internal company, exactly like the Meta connection.
import { getMetaWorkspace as getCurrentWorkspace, requireMetaCompanyAccess as requireClientCompanyAccess } from "@/lib/meta/company-access";
import { resolveDashboardCompanyId } from "@/lib/client-os/dashboard-route-scope";
import {
  buildGoogleAuthorizationUrl,
  getAppBaseUrl,
  loadGoogleGuidedOAuthConfig,
  readOAuthReturnReason,
  upsertGuidedOAuthConnection,
} from "@/lib/client-os/guided-oauth";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  // Speculative navigation must never restart OAuth.
  if (request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch"
    || request.headers.get("sec-purpose")?.includes("prefetch") || request.headers.get("rsc") === "1") {
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  }
  const baseUrl = getAppBaseUrl();
  const returnUrl = new URL("/dashboard/integracoes", baseUrl);
  const workspace = await getCurrentWorkspace();
  // Platform admins connect ConnectyHub's own Google from the admin Google Ads page.
  if (workspace?.profile.isPlatformAdmin) returnUrl.pathname = "/admin/trafego/google-ads";
  if (request.nextUrl.searchParams.get("returnTo") === "google_hub") returnUrl.pathname = workspace?.profile.isPlatformAdmin ? "/admin/google" : "/dashboard/google";

  const fromAds = request.nextUrl.searchParams.get("returnTo") === "google_ads";
  if (fromAds) returnUrl.pathname = workspace?.profile.isPlatformAdmin ? "/admin/trafego/google-ads" : "/dashboard/trafego/google-ads";

  if (!workspace) {
    const loginUrl = new URL("/login", baseUrl);
    loginUrl.searchParams.set("next", "/dashboard/integracoes");
    return NextResponse.redirect(loginUrl);
  }

  const requestedCompanyId = request.nextUrl.searchParams.get("companyId");

  try {
    const client = createServiceClient();
    const companyId = resolveDashboardCompanyId({
      workspace,
      requestedCompanyId,
    });
    const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId, client });
    await assertBillableAccess({ organizationId: company.id, client });

    if (!["owner", "admin"].includes(company.role)) {
      returnUrl.searchParams.set("integration", "google_error");
      returnUrl.searchParams.set("reason", "permission");
      return NextResponse.redirect(returnUrl);
    }

    const config = await loadGoogleGuidedOAuthConfig({ client });
    const state = `google_${randomUUID()}`;
    const now = new Date().toISOString();
    const previous = await client.from("organization_integrations").select("metadata,status,scopes,external_account_id,external_account_label").eq("organization_id", company.id).eq("provider_id", "google-growth").maybeSingle();
    if (previous.error) throw new Error("Não foi possível preservar as configurações da conexão.");
    const requestedService = request.nextUrl.searchParams.get("service");
    const business = requestedService === "business";
    const dataManager = requestedService === "datamanager";
    if (requestedService && !business && !dataManager && !isGoogleService(requestedService)) throw new Error("Serviço Google inválido.");
    const platform = company.slug === "connectyhub-platform-whatsapp" && company.planCode === "internal";
    if ((business && !businessAvailable(platform)) || (dataManager && !dataManagerAvailable(platform)) || (isGoogleService(requestedService) && !serviceAvailable(requestedService, platform))) {
      returnUrl.searchParams.set("integration", "google_error");
      returnUrl.searchParams.set("reason", "google_service_review_pending");
      return NextResponse.redirect(returnUrl);
    }
    if (business) config.scopes = [...new Set([...(previous.data?.scopes ?? []), businessScope])];
    if (dataManager) config.scopes = [...new Set([...(previous.data?.scopes ?? []), dataManagerScope])];
    if (isGoogleService(requestedService)) config.scopes = [...new Set([...(previous.data?.scopes ?? []), ...serviceScopes(requestedService)])];

    await upsertGuidedOAuthConnection({
      client,
      organizationId: company.id,
      providerId: "google-growth",
      status: previous.data?.status === "connected" ? "connected" : "pending",
      label: previous.data?.status === "connected" ? "Google conectado" : "Aguardando autorizacao Google",
      scopes: previous.data?.scopes ?? [],
      externalAccountId: previous.data?.external_account_id ?? null,
      externalAccountLabel: previous.data?.external_account_label ?? null,
      actorId: workspace.user.id,
      metadata: {
        ...(previous.data?.metadata ?? {}),
        oauth_state: state,
        oauth_requested_by: workspace.user.id,
        oauth_requested_at: now,
        oauth_redirect_uri: config.redirectUri,
        oauth_requested_scopes: config.scopes,
        oauth_service: requestedService,
        oauth_started_from: request.nextUrl.searchParams.get("returnTo") === "google_hub" ? "google_hub" : fromAds ? "google_ads" : "integrations_hub",
      },
    });

    return NextResponse.redirect(buildGoogleAuthorizationUrl({ config, state }));
  } catch (error) {
    returnUrl.searchParams.set("integration", "google_error");
    returnUrl.searchParams.set("reason", readOAuthReturnReason(error));
    return NextResponse.redirect(returnUrl);
  }
}
