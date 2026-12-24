import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { assertBillableAccess } from "@/lib/billing/trial";
// Platform admins act on ConnectyHub's internal company, exactly like the Meta connection.
import { getMetaWorkspace as getCurrentWorkspace, requireMetaCompanyAccess as requireClientCompanyAccess } from "@/lib/meta/company-access";
import { resolveDashboardCompanyId } from "@/lib/client-os/dashboard-route-scope";
import {
  exchangeGoogleAuthorizationCode,
  getAppBaseUrl,
  deleteOAuthCredentials,
  loadGoogleGuidedOAuthConfig,
  logIntegrationAction,
  readOAuthReturnReason,
  saveOAuthCredentials,
  upsertGuidedOAuthConnection,
} from "@/lib/client-os/guided-oauth";
import { queueGrowthIntegrationSyncJob, syncGoogleOAuthAssets } from "@/lib/client-os/growth-integrations";
import { createServiceClient } from "@/lib/supabase/service";
import { discoverGoogleAdsAccounts } from "@/lib/google/ads-accounts";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import { chooseGoogleAdsCustomer } from "@/lib/google/customer-selection";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

type IntegrationRow = {
  id: string;
  organization_id: string;
  metadata: JsonRecord | null;
};

export async function GET(request: NextRequest) {
  const calendarState = request.nextUrl.searchParams.get("state");
  if (calendarState?.startsWith("pilot_")) {
    const { finishPilotGoogle } = await import("@/lib/voice-pilot/google-auth");
    return finishPilotGoogle(calendarState, request.nextUrl.searchParams.get("code"));
  }
  if (calendarState?.startsWith("agenda_")) {
    const { finishCalendar } = await import("@/lib/automations/agenda-google-oauth");
    return finishCalendar(calendarState,request.nextUrl.searchParams.get("code") ?? undefined);
  }
  const baseUrl = getAppBaseUrl();
  const returnUrl = new URL("/dashboard/integracoes", baseUrl);
  const workspace = await getCurrentWorkspace();
  // Platform admins connect ConnectyHub's own Google from the admin Google Ads page.
  if (workspace?.profile.isPlatformAdmin) returnUrl.pathname = "/admin/trafego/google-ads";

  if (!workspace) {
    const loginUrl = new URL("/login", baseUrl);
    loginUrl.searchParams.set("next", "/dashboard/integracoes");
    return NextResponse.redirect(loginUrl);
  }

  const code = request.nextUrl.searchParams.get("code")?.trim();
  const state = request.nextUrl.searchParams.get("state")?.trim();

  if (!code || !state) {
    returnUrl.searchParams.set("integration", "google_error");
    returnUrl.searchParams.set("reason", "missing_code");
    return NextResponse.redirect(returnUrl);
  }

  const client = createServiceClient();
  const { data: integration, error: integrationError } = await client
    .from("organization_integrations")
    .select("id, organization_id, metadata")
    .eq("provider_id", "google-growth")
    .contains("metadata", { oauth_state: state })
    .maybeSingle<IntegrationRow>();

  if (integrationError || !integration) {
    returnUrl.searchParams.set("integration", "google_error");
    returnUrl.searchParams.set("reason", "invalid_state");
    return NextResponse.redirect(returnUrl);
  }

  if (integration.metadata?.oauth_started_from === "google_ads") returnUrl.pathname = workspace.profile.isPlatformAdmin ? "/admin/trafego/google-ads" : "/dashboard/trafego/google-ads";
  if (integration.metadata?.oauth_started_from === "google_hub") returnUrl.pathname = workspace.profile.isPlatformAdmin ? "/admin/google" : "/dashboard/google";

  try {
    const companyId = resolveDashboardCompanyId({
      workspace,
      requestedCompanyId: integration.organization_id,
    });
    const company = await requireClientCompanyAccess({
      userId: workspace.user.id,
      companyId,
      client,
    });
    await assertBillableAccess({ organizationId: company.id, client });

    if (!["owner", "admin"].includes(company.role)) {
      returnUrl.searchParams.set("integration", "google_error");
      returnUrl.searchParams.set("reason", "permission");
      return NextResponse.redirect(returnUrl);
    }

    const stateMetadata = readRecord(integration.metadata);
    const stateAge = Date.now() - Date.parse(String(stateMetadata.oauth_requested_at || ""));
    if (stateMetadata.oauth_requested_by !== workspace.user.id || !Number.isFinite(stateAge) || stateAge < 0 || stateAge > 15 * 60 * 1000) throw new Error("Autorização expirada. Inicie novamente a conexão Google.");
    const config = await loadGoogleGuidedOAuthConfig({ client });
    const requestedScopes = stateMetadata.oauth_requested_scopes;
    if (Array.isArray(requestedScopes) && requestedScopes.every(s => typeof s === "string")) config.scopes = requestedScopes;
    const tokens = await exchangeGoogleAuthorizationCode({ code, config });
    const incremental = typeof stateMetadata.oauth_service === "string";
    if (incremental && tokens.scope) {
      const returned = new Set(tokens.scope.split(/\s+/));
      if (config.scopes.some(scope => !returned.has(scope))) {
        throw new Error("Permissões incompletas. A conexão anterior foi preservada. Confira a conta e as permissões selecionadas.");
      }
    }
    // A missing Ads grant/quota must not invalidate successful Analytics/Search authorization.
    const discovery = incremental ? { accounts: [], notices: [] } : await discoverGoogleAdsAccounts(tokens.access_token!, config, stateMetadata).catch(() => ({ accounts: [], notices: ["Google autorizado. A lista de contas Ads está indisponível; consulte novamente na Central Google."] }));
    const accessibleCustomers = (incremental && Array.isArray(stateMetadata.accessible_customers) ? stateMetadata.accessible_customers.filter((id): id is string => typeof id === "string") : discovery.accounts.filter(a => a.available).map(a => a.id)).filter(id => resourceAllowed(stateMetadata, "google_ads", id));
    const previousCustomer = readRecord(integration.metadata).selected_customer_id;
    const advertisers = discovery.accounts.filter(a => a.available && !a.manager && a.status === "ENABLED");
    const selectedCustomerId = incremental ? (typeof stateMetadata.selected_customer_id === "string" ? stateMetadata.selected_customer_id : "") : chooseGoogleAdsCustomer(advertisers.map(a => a.id), typeof previousCustomer === "string" ? previousCustomer : null);
    const selectedLoginCustomerId = incremental ? (typeof stateMetadata.selected_login_customer_id === "string" ? stateMetadata.selected_login_customer_id : null) : advertisers.find(a => a.id === selectedCustomerId)?.loginCustomerId || null;
    if (!incremental && !selectedLoginCustomerId) await deleteOAuthCredentials({ client, organizationId: company.id, integrationId: "google-ads", envNames: ["GOOGLE_ADS_LOGIN_CUSTOMER_ID"] });
    if (!incremental && !selectedCustomerId) {
      // Never leave an old account feeding the dashboards after a reconnect with several accounts.
      const stale = await client.from("integration_credentials").delete()
        .eq("scope", "organization").eq("organization_id", company.id)
        .eq("integration_id", "google-ads").eq("env_name", "GOOGLE_ADS_CUSTOMER_ID");
      if (stale.error) throw new Error(stale.error.message);
    }
    const savedCredentials = await saveOAuthCredentials({
      client,
      organizationId: company.id,
      actorId: workspace.user.id,
      credentials: [
        { integrationId: "google-ads", envName: "GOOGLE_ADS_LOGIN_CUSTOMER_ID", label: "Administradora de acesso Google Ads", kind: "identifier", requirement: "optional", value: selectedLoginCustomerId || "" },
        {
          integrationId: "google-ads",
          envName: "GOOGLE_ADS_REFRESH_TOKEN",
          label: "Google refresh token",
          kind: "secret",
          requirement: "recommended",
          value: tokens.refresh_token!,
        },
        {
          integrationId: "google-ads",
          envName: "GOOGLE_ADS_CUSTOMER_ID",
          label: "Google Ads Customer ID",
          kind: "identifier",
          requirement: "recommended",
          value: selectedCustomerId,
        },
      ],
    });
    const now = new Date().toISOString();
    const integrationId = await upsertGuidedOAuthConnection({
      client,
      organizationId: company.id,
      providerId: "google-growth",
      status: "connected",
      label: selectedCustomerId || incremental ? "Google conectado" : "Google autorizado: escolha a conta Google Ads",
      externalAccountId: selectedCustomerId || null,
      externalAccountLabel: selectedCustomerId ? `Google Ads ${selectedCustomerId}` : "Google autorizado",
      scopes: tokens.scope ? tokens.scope.split(/\s+/).filter(Boolean) : config.scopes,
      actorId: workspace.user.id,
      metadata: {
        ...readRecord(integration.metadata),
        oauth_state: null,
        oauth_connected_at: now,
        token_type: tokens.token_type ?? null,
        token_expires_in: tokens.expires_in ?? null,
        accessible_customers: accessibleCustomers,
        ads_discovery_notice: incremental ? stateMetadata.ads_discovery_notice || null : discovery.notices.join(" ") || null,
        selected_customer_id: selectedCustomerId || null,
        selected_login_customer_id: selectedLoginCustomerId,
        credential_envs: savedCredentials,
      },
    });

    await logIntegrationAction({
      client,
      organizationId: company.id,
      organizationIntegrationId: integrationId,
      providerId: "google-growth",
      actorId: workspace.user.id,
      action: "oauth.connected",
      metadata: {
        credential_envs: savedCredentials,
        accessible_customers: accessibleCustomers,
      },
    });

    if (!incremental) await syncGoogleGrowthAssetsBestEffort({
      accessibleCustomers,
      actorId: workspace.user.id,
      client,
      companyId: company.id,
      integrationId,
      scopes: tokens.scope ? tokens.scope.split(/\s+/).filter(Boolean) : config.scopes,
      selectedCustomerId,
    });

    revalidatePath("/dashboard/integracoes");
    revalidatePath("/dashboard/trafego/google-ads");

    returnUrl.searchParams.set("integration", "google_connected");
    return NextResponse.redirect(returnUrl);
  } catch (error) {
    await client
      .from("organization_integrations")
      .update({
        // An unsuccessful incremental authorization must not disable an existing grant.
        ...(integration.metadata?.oauth_connected_at ? {} : { status: "error" }),
        last_error: error instanceof Error ? error.message : "Falha ao conectar Google.",
        updated_at: new Date().toISOString(),
      })
      .eq("id", integration.id);

    returnUrl.searchParams.set("integration", "google_error");
    returnUrl.searchParams.set("reason", readOAuthReturnReason(error));
    return NextResponse.redirect(returnUrl);
  }
}

function readRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
}

async function syncGoogleGrowthAssetsBestEffort(input: {
  accessibleCustomers: string[];
  actorId: string;
  client: ReturnType<typeof createServiceClient>;
  companyId: string;
  integrationId: string;
  scopes: string[];
  selectedCustomerId: string;
}) {
  try {
    const sync = await syncGoogleOAuthAssets({
      accessibleCustomers: input.accessibleCustomers,
      client: input.client,
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      scopes: input.scopes,
      selectedCustomerId: input.selectedCustomerId,
    });
    const job = await queueGrowthIntegrationSyncJob({
      actorId: input.actorId,
      client: input.client,
      jobType: "traffic_snapshot",
      metadata: { source: "oauth_callback", provider: "google" },
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      providerId: "google-growth",
    }).catch(() => null);

    await logIntegrationAction({
      client: input.client,
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      providerId: "google-growth",
      actorId: input.actorId,
      action: "growth.assets.synced",
      metadata: {
        ...sync,
        sync_job_id: job?.id ?? null,
      },
    });
  } catch (error) {
    await logIntegrationAction({
      client: input.client,
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      providerId: "google-growth",
      actorId: input.actorId,
      action: "growth.assets.sync_skipped",
      status: "warning",
      metadata: {
        reason: error instanceof Error ? error.message : "Falha ao sincronizar assets Google.",
      },
    });
  }
}
