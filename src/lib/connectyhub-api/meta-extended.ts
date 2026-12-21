import { insightAccess } from "./meta-capabilities";
import "server-only";
import { GatewayHttpError, type GatewayAuthContext } from "./gateway";
import { assertMetaNumberGranted, metaEndpoint, runMetaOperation, type MetaGuardContext } from "./meta-guard";
import { metaApiActor, panelCall } from "./meta-actor";
import { adsCap } from "./meta-growth-api";
import { resolvePlanFeatureEntitlement } from "../billing/plan-entitlements";
import { assertBillableAccess } from "../billing/trial";
import { extendedKeys, extendedMeta, adBodyLimit, audienceBodyLimit, type ExtendedOperation } from "../meta/expanded-contract";
import { manageTemplate } from "../meta/template-management";
import { officialConnection } from "../meta/whatsapp-cloud";
import { createAdPart } from "../meta/expanded-ads";
import { expandedInsights } from "../meta/expanded-insights";
import { leadScoreboard } from "../meta/lead-journey";

type Data = Record<string, unknown>;
async function execute(ctx: MetaGuardContext, key: ExtendedOperation, body: Data, id?: string) {
  const { company } = await metaApiActor(ctx.auth);
  const {
    client,
    apiClient: { organization_id: org },
  } = ctx.auth;
  await assertBillableAccess({ client, organizationId: org });
  if (key === "template" || key === "edit_template" || key === "delete_template") {
    const sender = await assertMetaNumberGranted(ctx.auth, body.connection_id);
    const connection = await officialConnection(client, org, sender);
    if (!connection || !id)
      throw new GatewayHttpError(404, "connection_missing", "Número ou modelo indisponível.");
    return panelCall(() => manageTemplate(client, connection, key, id, body));
  }
  const organic = key === "insights" || key === "post_insights";
  const features = organic
    ? (["meta_organic_insights"] as const)
    : (["meta_ads_analytics", "ai_traffic_manager"] as const);
  for (const feature of features) {
    const entitlement = resolvePlanFeatureEntitlement(feature, {
      planCode: company.planCode,
      organizationStatus: company.status,
      featureOverrides: company.featureOverrides,
    });
    if (!entitlement.allowed) throw new GatewayHttpError(403, "feature_disabled", entitlement.description);
  }
  if (organic) {
    const network = body.network;
    if (network !== "instagram" && network !== "facebook")
      throw new GatewayHttpError(400, "invalid_network", "Escolha instagram ou facebook.");
    const status = insightAccess(ctx.input.oauth)[network];
    if (status !== "available") {
      const permission = network === "facebook" ? "read_insights" : "instagram_manage_insights";
      throw new GatewayHttpError(409, status, status === "asset_missing"
        ? "Selecione a conta de " + network + " em Contas conectadas."
        : "Reconecte a Meta e autorize " + permission + " para " + network + ".");
    }
    return panelCall(() => expandedInsights(client, org, body, key === "post_insights"));
  }
  if (key === "ads_results") {
    const days = Math.max(7, Math.min(90, Number(body.days) || 30));
    return panelCall(() => leadScoreboard(client, org, days));
  }
  if (body.destination === "WHATSAPP" && key !== "create_campaign") {
    const access = await assertMetaNumberGranted(ctx.auth, body.connection_id);
    if (!access || ctx.input.disabledFamilies?.includes("whatsapp_messaging"))
      throw new GatewayHttpError(403, "whatsapp_disabled", "WhatsApp indisponível.");
  }
  const cap = await adsCap(ctx);
  return panelCall(() => createAdPart(client, org, key, body, cap, { source: "api" }));
}

function options(key: ExtendedOperation, id?: string) {
  const { family, scope, method } = extendedMeta[key];
  return { family, scope, operation: "meta." + key, write: method !== "GET", target: id ?? null };
}
export function extendedEndpoint(request: Request, key: ExtendedOperation, id?: string) {
  const config = options(key, id);
  return metaEndpoint(
    request,
    { ...config, maxBody: key === "upload_ad_media" ? adBodyLimit : key === "create_audience" ? audienceBodyLimit : 64000 },
    (context, body) =>
      execute(context, key, config.write ? body : Object.fromEntries(new URL(request.url).searchParams), id),
  );
}

export const extendedTools = extendedKeys.map((key) => {
  const spec = extendedMeta[key],
    readOnly = spec.method === "GET",
    hasId = spec.path.includes("{id}");
  return {
    name: "meta_" + key,
    title: spec.title,
    description: spec.title,
    scope: spec.scope,
    readOnly,
    destructive: key === "delete_template" || key === "edit_template",
    inputSchema: {
      type: "object",
      properties: {
        ...spec.properties,
        ...(hasId ? { id: { type: "string" } } : {}),
        ...(readOnly ? {} : { idempotency_key: { type: "string", minLength: 8, maxLength: 128 } }),
      },
      required: [...spec.required, ...(hasId ? ["id"] : []), ...(readOnly ? [] : ["idempotency_key"])],
    },
    run(auth: GatewayAuthContext, args: Data) {
      const { id, idempotency_key, ...body } = args;
      const target = hasId ? String(id ?? "") : undefined;
      return runMetaOperation(
        auth,
        typeof idempotency_key === "string" ? idempotency_key : null,
        { ...options(key, target), body },
        (context) => execute(context, key, body, target),
      );
    },
  };
});
