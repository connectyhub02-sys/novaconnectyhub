import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { assertPublishingWrite as assertBillableAccess } from "@/lib/billing/publishing-service-access";
import { requireMetaCompanyAccess as requireClientCompanyAccess } from "@/lib/meta/company-access";
import { resolveDashboardCompanyId } from "@/lib/client-os/dashboard-route-scope";
import {
  exchangeMetaAuthorizationCode,
  getAppBaseUrl,
  listMetaConnectionAssets,
  listMetaGrantedPermissions,
  loadMetaGuidedOAuthConfig,
  logIntegrationAction,
  readOAuthReturnReason,
  saveOAuthCredentials,
  upsertGuidedOAuthConnection,
} from "@/lib/client-os/guided-oauth";
import { queueGrowthIntegrationSyncJob, syncMetaOAuthAssets } from "@/lib/client-os/growth-integrations";
import { getMetaWorkspace as getCurrentWorkspace } from "@/lib/meta/company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { loadAdsLeadsContext } from "@/lib/meta/ads-leads-context";
import { askForSync } from "@/lib/social/sync-request";
import { autoConnectSinglePixel } from "@/lib/meta/pixel-conversions";
import { hashMetaOAuthState, isPendingMetaOAuthState, matchesMetaOAuthCookie, metaOAuthCookie } from "@/lib/meta/oauth-state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

type IntegrationRow = {
  id: string;
  organization_id: string;
  metadata: JsonRecord | null;
};

export async function GET(request: NextRequest) {
  const baseUrl = getAppBaseUrl();
  const returnUrl = new URL("/dashboard/redes-sociais/contas", baseUrl);
  const finish = () => {
    const response = NextResponse.redirect(returnUrl);
    response.cookies.set({ ...metaOAuthCookie(baseUrl), value: "", maxAge: 0 });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  const workspace = await getCurrentWorkspace({allowRestricted:true});
  if (workspace?.profile.isPlatformAdmin) returnUrl.pathname = "/admin/meta/social";
  else if (workspace?.organization?.planCode !== "services") returnUrl.pathname = "/dashboard/integracoes";

  if (!workspace) {
    const loginUrl = new URL("/login", baseUrl);
    loginUrl.searchParams.set("next", "/dashboard/integracoes");
    return NextResponse.redirect(loginUrl);
  }

  const code = request.nextUrl.searchParams.get("code")?.trim();
  const state = request.nextUrl.searchParams.get("state")?.trim();

  if (!code || !state) {
    returnUrl.searchParams.set("integration", "meta_error");
    returnUrl.searchParams.set("reason", "missing_code");
    return finish();
  }

  if (!matchesMetaOAuthCookie(state, request.cookies.get(metaOAuthCookie(baseUrl).name)?.value)) {
    returnUrl.searchParams.set("integration", "meta_error");
    returnUrl.searchParams.set("reason", "invalid_state");
    return finish();
  }

  const stateHash = hashMetaOAuthState(state);
  const client = createServiceClient();
  const { data: integration, error: integrationError } = await client
    .from("organization_integrations")
    .select("id, organization_id, metadata")
    .eq("provider_id", "meta-ads")
    .contains("metadata", { oauth_state_hash: stateHash })
    .maybeSingle<IntegrationRow>();

  if (integrationError || !integration || !isPendingMetaOAuthState(integration.metadata, workspace.user.id)) {
    returnUrl.searchParams.set("integration", "meta_error");
    returnUrl.searchParams.set("reason", "invalid_state");
    return finish();
  }

  let stateConsumed = false;
  try {
    const companyId = resolveDashboardCompanyId({
      workspace,
      requestedCompanyId: integration.organization_id,
    });
    const company = await requireClientCompanyAccess({publishing:true,
      userId: workspace.user.id,
      companyId,
      client,
    });
    await assertBillableAccess({ organizationId: company.id, client });

    if (!["owner", "admin"].includes(company.role)) {
      returnUrl.searchParams.set("integration", "meta_error");
      returnUrl.searchParams.set("reason", "permission");
      return finish();
    }

    const config = await loadMetaGuidedOAuthConfig({ client });
    // Compare-and-set: only one callback may exchange this authorization code.
    const { data: consumed, error: consumeError } = await client
      .from("organization_integrations")
      .update({ metadata: { ...readRecord(integration.metadata), oauth_state_hash: null } })
      .eq("id", integration.id)
      .contains("metadata", { oauth_state_hash: stateHash })
      .select("id")
      .maybeSingle<{ id: string }>();
    if (consumeError || !consumed) {
      returnUrl.searchParams.set("integration", "meta_error");
      returnUrl.searchParams.set("reason", "invalid_state");
      return finish();
    }
    stateConsumed = true;
    const token = await exchangeMetaAuthorizationCode({ code, config });
    const grantedPermissions = await listMetaGrantedPermissions({ accessToken: token.access_token!, config });
    const assets = await listMetaConnectionAssets({
      accessToken: token.access_token!,
      config,
      preferredAdAccountId: readRecord(integration.metadata).selected_ad_account_id as string | undefined,
      preferredPageId: readRecord(integration.metadata).selected_facebook_page_id as string | undefined,
      previousAdAccountIds: (Array.isArray(readRecord(integration.metadata).ad_accounts) ? readRecord(integration.metadata).ad_accounts as unknown[] : [])
        .map(a => readRecord(a).id).filter((id): id is string => typeof id === "string"),
      resourceMetadata: integration.metadata,
    });
    const credentials = [
      {
        integrationId: "meta" as const,
        envName: "META_ACCESS_TOKEN",
        label: "Meta access token",
        kind: "secret" as const,
        requirement: "recommended" as const,
        value: token.access_token!,
      },
      {
        integrationId: "meta" as const,
        envName: "META_AD_ACCOUNT_ID",
        label: "Meta Ad Account ID",
        kind: "identifier" as const,
        requirement: "recommended" as const,
        value: assets.adAccountId,
      },
      {
        integrationId: "meta" as const,
        envName: "FACEBOOK_PAGE_ID",
        label: "Facebook Page ID",
        kind: "identifier" as const,
        requirement: "optional" as const,
        value: assets.pageId ?? "",
      },
      {
        integrationId: "meta" as const,
        envName: "FACEBOOK_PAGE_ACCESS_TOKEN",
        label: "Facebook Page access token",
        kind: "secret" as const,
        requirement: "optional" as const,
        value: assets.pageAccessToken ?? "",
      },
      {
        integrationId: "meta" as const,
        envName: "INSTAGRAM_BUSINESS_ACCOUNT_ID",
        label: "Instagram Business ID",
        kind: "identifier" as const,
        requirement: "optional" as const,
        value: assets.instagramBusinessId ?? "",
      },
    ];
    const savedCredentials = await saveOAuthCredentials({
      client,
      organizationId: company.id,
      actorId: workspace.user.id,
      credentials,
    });
    const now = new Date().toISOString();
    const accountLabel = assets.adAccountLabel || assets.pageLabel || assets.instagramLabel || "Meta autorizado";
    const integrationId = await upsertGuidedOAuthConnection({
      client,
      organizationId: company.id,
      providerId: "meta-ads",
      status: "connected",
      label: assets.adAccountId ? "Meta conectado" : "Meta autorizado",
      externalAccountId: assets.adAccountId || assets.pageId || assets.instagramBusinessId || null,
      externalAccountLabel: accountLabel,
      scopes: grantedPermissions,
      actorId: workspace.user.id,
      metadata: {
        ...readRecord(integration.metadata),
        oauth_state: null,
        oauth_state_hash: null,
        oauth_connected_at: now,
        token_type: token.token_type ?? null,
        token_expires_in: token.expires_in ?? null,
        ad_account_id: assets.adAccountId || null,
        facebook_page_id: assets.pageId || null,
        instagram_business_id: assets.instagramBusinessId || null,
        selected_ad_account_id: assets.adAccountId || null,
        selected_facebook_page_id: assets.pageId || null,
        selected_instagram_business_id: assets.instagramBusinessId || null,
        ad_accounts: assets.adAccounts,
        facebook_pages: assets.pages,
        instagram_accounts: assets.instagramAccounts,
        credential_envs: savedCredentials,
        ...(assets.adAccountChoice?.switched ? { ad_account_switch: { at: now, reason: assets.adAccountChoice.problem ?? "", automatic: true,
          from: readRecord(integration.metadata).selected_ad_account_id ?? null, to: assets.adAccountId } } : {}),
      },
    });

    await logIntegrationAction({
      client,
      organizationId: company.id,
      organizationIntegrationId: integrationId,
      providerId: "meta-ads",
      actorId: workspace.user.id,
      action: "oauth.connected",
      metadata: {
        credential_envs: savedCredentials,
        ad_account_id: assets.adAccountId || null,
        ad_account_choice: assets.adAccountChoice ?? null,
        facebook_page_id: assets.pageId || null,
        instagram_business_id: assets.instagramBusinessId || null,
        ad_accounts: assets.adAccounts,
        facebook_pages: assets.pages,
        instagram_accounts: assets.instagramAccounts,
      },
    });

    await syncMetaGrowthAssetsBestEffort({
      actorId: workspace.user.id,
      assets,
      client,
      companyId: company.id,
      integrationId,
      permissions: grantedPermissions,
    });

    // A single Pixel in the connected ad account is saved automatically, so stores start measuring with no extra step.
    await Promise.resolve().then(() => loadAdsLeadsContext(client, company.id)).then(autoConnectSinglePixel).catch(() => null);
    await askForSync(company.id);

    revalidatePath("/dashboard/integracoes");
    revalidatePath("/dashboard/trafego/meta-ads");

    returnUrl.searchParams.set("integration", "meta_connected");
    return finish();
  } catch (error) {
    if (stateConsumed) await client
      .from("organization_integrations")
      .update({
        status: "error",
        last_error: error instanceof Error ? error.message : "Falha ao conectar Meta.",
        updated_at: new Date().toISOString(),
      })
      .eq("id", integration.id);

    returnUrl.searchParams.set("integration", "meta_error");
    returnUrl.searchParams.set("reason", readOAuthReturnReason(error));
    return finish();
  }
}

function readRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
}

async function syncMetaGrowthAssetsBestEffort(input: {
  actorId: string;
  assets: Awaited<ReturnType<typeof listMetaConnectionAssets>>;
  client: ReturnType<typeof createServiceClient>;
  companyId: string;
  integrationId: string;
  permissions: string[];
}) {
  try {
    const sync = await syncMetaOAuthAssets({
      assets: input.assets,
      client: input.client,
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      permissions: input.permissions,
    });
    const job = await queueGrowthIntegrationSyncJob({
      actorId: input.actorId,
      client: input.client,
      jobType: "traffic_snapshot",
      metadata: { source: "oauth_callback", provider: "meta" },
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      providerId: "meta-ads",
    }).catch(() => null);

    await logIntegrationAction({
      client: input.client,
      organizationId: input.companyId,
      organizationIntegrationId: input.integrationId,
      providerId: "meta-ads",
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
      providerId: "meta-ads",
      actorId: input.actorId,
      action: "growth.assets.sync_skipped",
      status: "warning",
      metadata: {
        reason: error instanceof Error ? error.message : "Falha ao sincronizar assets Meta.",
      },
    });
  }
}
