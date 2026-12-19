import "server-only";

import { createHash } from "node:crypto";
import { authenticateGatewayRequest, formatGatewayError, GatewayHttpError, type GatewayAuthContext, type GatewayScope } from "./gateway";
import { allowedMetaAssets, evaluateMetaCapability, metaCapabilityFamilies, type MetaCapabilityInput } from "./meta-capabilities";
import { canonicalOfficialJson, officialIdempotency } from "./official-policy";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** Company Meta connection and official API state, as the capability map reads them. */
export async function loadMetaCapabilityInput(auth: GatewayAuthContext): Promise<MetaCapabilityInput> {
  const organizationId = auth.apiClient.organization_id;
  const [integration, grants, project, settings, global] = await Promise.all([
    auth.client.from("organization_integrations").select("status,scopes,metadata").eq("organization_id", organizationId).eq("provider_id", "meta-ads").maybeSingle(),
    auth.client.from("connectyhub_official_api_grants").select("phone_number_id", { count: "exact", head: true }).eq("client_id", auth.apiClient.id),
    auth.client.from("connectyhub_official_api_projects").select("enabled").eq("client_id", auth.apiClient.id).maybeSingle(),
    auth.client.from("connectyhub_meta_api_settings").select("disabled_families").eq("client_id", auth.apiClient.id).maybeSingle(),
    auth.client.from("connectyhub_meta_api_global").select("enabled").eq("id", true).maybeSingle(),
  ]);
  if (integration.error || grants.error || project.error || settings.error || global.error) {
    throw new GatewayHttpError(503, "capabilities_unavailable", "Não foi possível consultar as capacidades agora. Tente de novo em instantes.");
  }
  const row = integration.data;
  const metadata = (row?.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
  const pick = (key:string) => text(Object.hasOwn(metadata,"selected_"+key)?metadata["selected_"+key]:metadata[key]);
  return {
    oauth: row ? {
      connected: row.status === "connected",
      grantedPermissions: Array.isArray(row.scopes) ? row.scopes.filter((scope): scope is string => typeof scope === "string") : [],
      facebookPageId: pick("facebook_page_id"),
      instagramBusinessId: pick("instagram_business_id"),
      adAccountId: pick("ad_account_id"),
    } : null,
    whatsappGrantCount: grants.count ?? 0,
    officialProjectEnabled: project.data?.enabled === true,
    metaApiEnabled: global.data?.enabled !== false,
    disabledFamilies: settings.data?.disabled_families ?? [],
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
  write: boolean;
  replay: boolean;
  /** Stored result of an already accepted write with the same Idempotency-Key. */
  previousResult: unknown;
};

/**
 * Entry point of every public Meta route beyond the WhatsApp official API: scope, capability
 * (approved, consented, asset chosen, implemented), ownership of the requested asset, shared
 * per-minute budget, monthly write quota and idempotent writes.
 */
export type MetaOperationOptions = {
  family: string;
  scope: GatewayScope;
  operation: string;
  assetId?: string | null;
  /** Resource in the path (campaign, list, post...): part of the idempotency hash, never an ownership claim. */
  target?: string | null;
  write: boolean;
  body?: unknown;
};

export async function guardMetaOperation(request: Request, options: MetaOperationOptions): Promise<MetaGuardContext> {
  if (!metaCapabilityFamilies.some((item) => item.id === options.family)) throw new Error(`Família Meta desconhecida: ${options.family}`);
  const auth = await authenticateGatewayRequest(request, [options.scope]);
  return claimMetaOperation(auth, request.headers.get("idempotency-key"), options);
}

/** Same checks for a caller already authenticated with the scope (MCP): capability, asset, budget, idempotency. */
export async function claimMetaOperation(auth: GatewayAuthContext, idempotencyKey: string | null, options: MetaOperationOptions): Promise<MetaGuardContext> {
  const family = metaCapabilityFamilies.find((item) => item.id === options.family);
  if (!family) throw new Error(`Família Meta desconhecida: ${options.family}`);
  const input = await loadMetaCapabilityInput(auth);
  const capability = evaluateMetaCapability(family, input);
  if (!capability.available) {
    throw new GatewayHttpError(capability.status === "coming_soon" ? 501 : 409, capability.status, [capability.reason, capability.next_action].filter(Boolean).join(" "));
  }

  const assetId = options.assetId ?? null;
  if (assetId !== null && family.asset !== "whatsapp_number" && family.asset !== "none" && !allowedMetaAssets(input, family.asset).includes(assetId)) {
    throw new GatewayHttpError(403, "asset_not_connected", "Esta conta não está conectada à sua empresa na ConnectyHub.");
  }

  const claim = await reserveProjectOperation(auth, idempotencyKey, options);
  return { auth, input, ...claim };
}

/** Shared project budget. Only call after validating the service, scope and company access. */
export async function reserveProjectOperation(auth: GatewayAuthContext, idempotencyKey: string | null, options: MetaOperationOptions) {
  const assetId = options.assetId ?? null;
  let idempotency: string | null = null, hash: string | null = null;
  if (options.write) {
    try { idempotency = officialIdempotency(idempotencyKey); }
    catch (error) { throw new GatewayHttpError(400, "idempotency_required", error instanceof Error ? error.message : "Envie o cabeçalho Idempotency-Key."); }
    hash = createHash("sha256").update(canonicalOfficialJson({ asset: assetId, target: options.target ?? null, operation: options.operation, body: options.body ?? null })).digest("hex");
  }

  const claimed = await auth.client.rpc("claim_meta_api_operation", {
    p_client: auth.apiClient.id,
    p_key: auth.apiKey.id,
    p_org: auth.apiClient.organization_id,
    p_family: options.family,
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
  return { operationId: op.id, write: options.write, replay: op.replay === true, previousResult: op.result ?? null };
}

/** Records the outcome of a write. "uncertain" means Meta may have applied it: never retried automatically. */
export async function finishMetaOperation(context: Pick<MetaGuardContext, "auth" | "operationId">, status: "succeeded" | "failed" | "uncertain", result: unknown) {
  const finished = await context.auth.client.rpc("finish_meta_api_operation", {
    p_client: context.auth.apiClient.id,
    p_id: context.operationId,
    p_status: status,
    p_result: result ?? null,
  });
  if (finished.error) console.error("meta_api_finish_failed", { operationId: context.operationId, message: finished.error.message });
}

type DomainError = Error & { code?: unknown; status?: unknown };

/**
 * Runs a public Meta route: JSON response, private cache, replay of an accepted write and errors
 * mapped to the public shape. Domain errors (code + status) keep their message; others do not leak.
 */
export async function metaRoute(handler: (track: (context: MetaGuardContext) => MetaGuardContext) => Promise<{ body: unknown; status?: number }>) {
  const headers = { "Cache-Control": "private, no-store" };
  let tracked: MetaGuardContext | null = null;
  const track = (context: MetaGuardContext) => (tracked = context);
  try {
    const { body, status } = await handler(track);
    const done = tracked as MetaGuardContext | null;
    if (done?.write && !done.replay) await finishMetaOperation(done, "succeeded", body);
    return Response.json(body, { status: status ?? 200, headers });
  } catch (error) {
    const done = tracked as MetaGuardContext | null;
    if (done?.write && !done.replay) {
      const uncertain = Boolean((error as { uncertain?: unknown })?.uncertain);
      await finishMetaOperation(done, uncertain ? "uncertain" : "failed", null);
    }
    const known = error as DomainError;
    const domain = !(error instanceof GatewayHttpError) && typeof known?.code === "string" && typeof known?.status === "number";
    const formatted = formatGatewayError(domain ? new GatewayHttpError(known.status as number, known.code as string, known.message) : error);
    return Response.json(formatted.body, { status: formatted.status, headers });
  }
}

/** Replay of a write already accepted under the same Idempotency-Key, or a conflict while it runs. */
export function metaReplay(context: MetaGuardContext) {
  if (!context.replay) return null;
  if (context.previousResult === null) throw new GatewayHttpError(409, "operation_in_progress", "Esta operação está em processamento ou teve resultado incerto na Meta. Confira antes de enviar com outra Idempotency-Key.");
  return context.previousResult;
}

/** JSON body with a size cap, read before the guard so the write hash covers what was sent. */
export async function readMetaJson(request: Request, max = 64_000): Promise<Record<string, unknown>> {
  const { limitedOfficialBody } = await import("./official-request");
  const raw = new TextDecoder().decode(await limitedOfficialBody(request, max));
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch { /* fall through */ }
  throw new GatewayHttpError(400, "invalid_json", "Envie um objeto JSON válido.");
}

/** Turns a validation message from a policy parser into a 400 for the API client. */
export function metaInput<T>(parse: () => T): T {
  try { return parse(); } catch (error) { throw new GatewayHttpError(400, "invalid_request", error instanceof Error ? error.message : "Entrada inválida."); }
}

/** Runs one Meta operation for an authenticated caller and records its outcome (used by the MCP). */
export async function runMetaOperation<T>(auth: GatewayAuthContext, idempotencyKey: string | null, options: MetaOperationOptions, run: (context: MetaGuardContext) => Promise<T>) {
  const context = await claimMetaOperation(auth, idempotencyKey, options);
  const replay = metaReplay(context);
  if (replay) return replay as T;
  try {
    const result = await run(context);
    if (context.write) await finishMetaOperation(context, "succeeded", result);
    return result;
  } catch (error) {
    if (context.write) await finishMetaOperation(context, (error as { uncertain?: unknown })?.uncertain ? "uncertain" : "failed", null);
    throw error;
  }
}

/** The official number must be granted to the API project before any write on its behalf. */
export async function assertMetaNumberGranted(auth: GatewayAuthContext, phoneNumberId: unknown) {
  if (typeof phoneNumberId !== "string" || !/^\d{5,30}$/.test(phoneNumberId)) throw new GatewayHttpError(400, "invalid_request", "Informe connection_id (número oficial).");
  const grant = await auth.client.from("connectyhub_official_api_grants").select("phone_number_id").eq("client_id", auth.apiClient.id).eq("phone_number_id", phoneNumberId).maybeSingle();
  if (grant.error) throw new GatewayHttpError(503, "grant_lookup_failed", "Não foi possível conferir o número agora.");
  if (!grant.data) throw new GatewayHttpError(403, "connection_not_granted", "Este número não está autorizado para o projeto. Solicite o vínculo em Administração › API oficial Meta.");
  return phoneNumberId;
}

/**
 * One public Meta route: reads the JSON body of a write, runs the guard, replays an accepted write
 * and records the outcome. `run` returns the response body (and status).
 */
export function metaEndpoint(
  request: Request,
  options: Omit<MetaOperationOptions, "body"> & { maxBody?: number },
  run: (context: MetaGuardContext, body: Record<string, unknown>) => Promise<{ body: unknown; status?: number } | unknown>,
) {
  return metaRoute(async (track) => {
    const body = options.write ? await readMetaJson(request, options.maxBody) : {};
    const context = track(await guardMetaOperation(request, { ...options, body }));
    const replay = metaReplay(context);
    if (replay) return { body: replay };
    const out = await run(context, body);
    return out && typeof out === "object" && "body" in out ? out as { body: unknown; status?: number } : { body: out };
  });
}

/** Deterministic UUID for panel services that take a request id, so a retried key maps to the same action. */
export function metaRequestUuid(context: MetaGuardContext) {
  return context.operationId;
}
