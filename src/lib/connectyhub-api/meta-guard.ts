import "server-only";

import { createHash } from "node:crypto";
import { authenticateGatewayRequest, GatewayHttpError, type GatewayAuthContext, type GatewayScope } from "./gateway";
import { allowedMetaAssets, evaluateMetaCapability, metaCapabilityFamilies, type MetaCapabilityInput } from "./meta-capabilities";
import { canonicalOfficialJson, officialIdempotency } from "./official-policy";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** Company Meta connection and official API state, as the capability map reads them. */
export async function loadMetaCapabilityInput(auth: GatewayAuthContext): Promise<MetaCapabilityInput> {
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
  return {
    oauth: row ? {
      connected: row.status === "connected",
      grantedPermissions: Array.isArray(row.scopes) ? row.scopes.filter((scope): scope is string => typeof scope === "string") : [],
      facebookPageId: text(metadata.selected_facebook_page_id) ?? text(metadata.facebook_page_id),
      instagramBusinessId: text(metadata.selected_instagram_business_id) ?? text(metadata.instagram_business_id),
      adAccountId: text(metadata.selected_ad_account_id) ?? text(metadata.ad_account_id),
    } : null,
    whatsappGrantCount: grants.count ?? 0,
    officialProjectEnabled: project.data?.enabled === true,
  };
}

const claimErrors: Record<string, [number, string, string]> = {
  official_api_disabled: [403, "project_disabled", "A API desta empresa ainda não foi habilitada. Peça a habilitação ao suporte ConnectyHub."],
  access_denied: [403, "access_denied", "Chave ou projeto sem acesso a esta operação."],
  idempotency_required: [400, "idempotency_required", "Envie o cabeçalho Idempotency-Key."],
  idempotency_conflict: [409, "idempotency_conflict", "Esta Idempotency-Key já foi usada com outro corpo."],
  rate_limited: [429, "rate_limited", "Limite por minuto do projeto atingido. Tente de novo em instantes."],
  monthly_limit: [429, "monthly_limit", "Limite mensal de operações do projeto atingido."],
};

export type MetaGuardContext = {
  auth: GatewayAuthContext;
  input: MetaCapabilityInput;
  operationId: string;
  replay: boolean;
  /** Stored result of an already accepted write with the same Idempotency-Key. */
  previousResult: unknown;
};

/**
 * Entry point of every public Meta route beyond the WhatsApp official API: scope, capability
 * (approved, consented, asset chosen, implemented), ownership of the requested asset, shared
 * per-minute budget, monthly write quota and idempotent writes.
 */
export async function guardMetaOperation(request: Request, options: {
  family: string;
  scope: GatewayScope;
  operation: string;
  assetId?: string | null;
  write: boolean;
  body?: unknown;
}): Promise<MetaGuardContext> {
  const family = metaCapabilityFamilies.find((item) => item.id === options.family);
  if (!family) throw new Error(`Família Meta desconhecida: ${options.family}`);

  const auth = await authenticateGatewayRequest(request, [options.scope]);
  const input = await loadMetaCapabilityInput(auth);
  const capability = evaluateMetaCapability(family, input);
  if (!capability.available) {
    throw new GatewayHttpError(capability.status === "coming_soon" ? 501 : 409, capability.status, [capability.reason, capability.next_action].filter(Boolean).join(" "));
  }

  const assetId = options.assetId ?? null;
  if (assetId !== null && family.asset !== "whatsapp_number" && !allowedMetaAssets(input, family.asset).includes(assetId)) {
    throw new GatewayHttpError(403, "asset_not_connected", "Esta conta não está conectada à sua empresa na ConnectyHub.");
  }

  let idempotency: string | null = null, hash: string | null = null;
  if (options.write) {
    try { idempotency = officialIdempotency(request.headers.get("idempotency-key")); }
    catch (error) { throw new GatewayHttpError(400, "idempotency_required", error instanceof Error ? error.message : "Envie o cabeçalho Idempotency-Key."); }
    hash = createHash("sha256").update(canonicalOfficialJson({ asset: assetId, body: options.body ?? null })).digest("hex");
  }

  const claimed = await auth.client.rpc("claim_meta_api_operation", {
    p_client: auth.apiClient.id,
    p_key: auth.apiKey.id,
    p_org: auth.apiClient.organization_id,
    p_family: family.id,
    p_operation: options.operation,
    p_asset: assetId,
    p_write: options.write,
    p_idempotency: idempotency,
    p_hash: hash,
  });
  if (claimed.error) {
    const known = Object.keys(claimErrors).find((code) => claimed.error.message.includes(code));
    if (known) {
      const [status, code, message] = claimErrors[known];
      throw new GatewayHttpError(status, code, message);
    }
    throw new GatewayHttpError(503, "operation_not_registered", "Não foi possível registrar a operação agora. Tente de novo em instantes.");
  }
  const op = claimed.data as { id: string; replay: boolean; result?: unknown };
  return { auth, input, operationId: op.id, replay: op.replay === true, previousResult: op.result ?? null };
}

/** Records the outcome of a write. "uncertain" means Meta may have applied it: never retried automatically. */
export async function finishMetaOperation(context: MetaGuardContext, status: "succeeded" | "failed" | "uncertain", result: unknown) {
  const finished = await context.auth.client.rpc("finish_meta_api_operation", {
    p_client: context.auth.apiClient.id,
    p_id: context.operationId,
    p_status: status,
    p_result: result ?? null,
  });
  if (finished.error) console.error("meta_api_finish_failed", { operationId: context.operationId, message: finished.error.message });
}
