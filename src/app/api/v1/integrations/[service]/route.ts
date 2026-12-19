import { createHash } from "node:crypto";
import { assertOrganizationFeatureAccess } from "@/lib/billing/access-control";
import { assertPublishingContract, assertPublishingWrite } from "@/lib/billing/publishing-service-access";
import { assertOrganicPublishingAccess } from "@/lib/meta/organic-publishing-access";
import { maxVideoBytes } from "@/lib/social/media";
import { authenticateGatewayRequest, formatGatewayError, GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { metaApiActor } from "@/lib/connectyhub-api/meta-actor";
import { finishMetaOperation, readMetaJson, reserveProjectOperation } from "@/lib/connectyhub-api/meta-guard";
import { limitedOfficialBody } from "@/lib/connectyhub-api/official-request";
import { requiredIntegrationScopes, integrationRoutes, type IntegrationRoute } from "@/lib/connectyhub-api/integration-policy";
import { integrationFields } from "@/lib/connectyhub-api/integration-contract";
import { googleIntegrationWrite } from "@/lib/connectyhub-api/integration-google-write";
import { integrationReport } from "@/lib/connectyhub-api/integration-reports";
import { youtubeOperation } from "@/lib/connectyhub-api/integration-youtube";
import { officialIdempotency } from "@/lib/connectyhub-api/official-policy";
import { officialApiProject } from "@/lib/connectyhub-api/official";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const headers = { "Cache-Control": "private, no-store" };
const invalid = () => new GatewayHttpError(400, "invalid_request", "Confira os campos obrigatórios e os parâmetros aceitos por esta rota.");

function validate(service: IntegrationRoute, params: URLSearchParams, body: Record<string, unknown>, write: boolean) {
  const fields = integrationFields[service];
  if (write && params.size) throw invalid();
  const input = write ? body : Object.fromEntries(params);
  if (Object.keys(input).some(k => !fields || !Object.hasOwn(fields.properties, k)) ||
      fields?.required.some(k => !Object.hasOwn(input, k))) throw invalid();
  for (const [key, value] of params) {
    const choices = fields?.properties[key]?.enum;
    if (params.getAll(key).length !== 1 || value.length > 500 || (Array.isArray(choices) && !choices.includes(value))) throw invalid();
  }
}

async function handle(request: Request, context: { params: Promise<{service:string}> }) {
  try {
    const { service: name } = await context.params;
    if (!Object.hasOwn(integrationRoutes, name)) throw new GatewayHttpError(404, "not_found", "Integração indisponível.");
    const service = name as IntegrationRoute;
    const [method, scope] = integrationRoutes[service];
    if (method !== request.method) throw new GatewayHttpError(405, "method_not_allowed", "Método inválido.");
    const write = method === "POST", youtube = scope.startsWith("youtube:");
    const auth = await authenticateGatewayRequest(request, requiredIntegrationScopes(service));
    await officialApiProject(auth);
    const { client, apiClient: { organization_id: organizationId } } = auth;
    const { userId } = await metaApiActor(auth, { publishing: youtube });
    if (youtube) {
      await assertOrganicPublishingAccess(client, organizationId);
      if (write) {
        await assertPublishingWrite({ client, organizationId });
        await assertPublishingContract(organizationId, client);
      }
    } else await assertOrganizationFeatureAccess({ client, organizationId, featureCode: "google_ads_analytics" });

    const params = new URL(request.url).searchParams;
    const key = request.headers.get("idempotency-key");
    let media: Buffer | undefined;
    let body: Record<string, unknown> = {};
    if (write) {
      try { officialIdempotency(key); }
      catch { throw new GatewayHttpError(400, "idempotency_required", "Envie Idempotency-Key com 8 a 128 caracteres válidos."); }
      const binary = service === "youtube-media";
      if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== (binary ? "video/mp4" : "application/json"))
        throw new GatewayHttpError(415, "unsupported_media_type", "Confira o Content-Type desta rota.");
      if (binary) media = Buffer.from((await limitedOfficialBody(request, maxVideoBytes)).buffer);
      else body = await readMetaJson(request, 32000);
    }
    validate(service, params, body, write);
    const operation = await reserveProjectOperation(auth, key, {
      scope, operation: "integrations." + service, family: scope.split(":")[0], write,
      body: media ? { digest: createHash("sha256").update(media).digest("hex") } : body,
    });
    if (operation.replay) {
      if (!operation.previousResult) throw new GatewayHttpError(409, "operation_in_progress", "Confira o resultado antes de repetir esta operação.");
      return Response.json(operation.previousResult, { headers });
    }
    const tracking = { auth, operationId: operation.operationId };
    try {
      const data = youtube ? await youtubeOperation(auth, userId, service, params, body, media)
        : service === "merchant-sync" || service === "tagmanager-publish"
          ? await googleIntegrationWrite(auth, service, body) : await integrationReport(auth, service, params);
      const result = { ok: true, data };
      if (write) await finishMetaOperation(tracking, "succeeded", result);
      return Response.json(result, { headers });
    } catch (error) {
      // A dropped reply after a storage write or approval must never enqueue a second submission.
      if (write) await finishMetaOperation(tracking, error instanceof GatewayHttpError ? "failed" : "uncertain", null);
      if (error instanceof GatewayHttpError) throw error;
      throw new GatewayHttpError(422, "integration_unavailable", "Confira a conta, os dados e a autorização no painel antes de repetir.");
    }
  } catch (error) {
    const formatted = formatGatewayError(error);
    if (formatted.status >= 500) return Response.json({ ok: false, error: {code:"unavailable",message:"Serviço indisponível. Confira a operação antes de repetir."} }, {status:formatted.status, headers});
    return Response.json(formatted.body, { status: formatted.status, headers });
  }
}
export { handle as GET, handle as POST };
