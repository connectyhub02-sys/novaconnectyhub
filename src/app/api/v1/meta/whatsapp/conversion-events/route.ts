import { GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { assertMetaNumberGranted, guardMetaOperation, metaInput, metaReplay, metaRoute, readMetaJson } from "@/lib/connectyhub-api/meta-guard";
import { queueWhatsAppConversion } from "@/lib/meta/whatsapp-conversions";
import { parseWhatsAppConversion } from "@/lib/meta/whatsapp-conversion-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reports a conversion of a WhatsApp contact (purchase, qualified lead...) to Meta for ad measurement. */
export function POST(request: Request) {
  return metaRoute(async (track) => {
    const body = await readMetaJson(request);
    const conversion = metaInput(() => parseWhatsAppConversion(body));
    const connectionId = typeof body.connection_id === "string" && /^\d{5,30}$/.test(body.connection_id) ? body.connection_id : null;
    if (!connectionId || typeof body.phone !== "string") throw new GatewayHttpError(400, "invalid_request", "Informe connection_id (número oficial) e phone do contato.");
    const context = track(await guardMetaOperation(request, { family: "whatsapp_conversion_events", scope: "meta:events:write", operation: "whatsapp.conversion_events.create", write: true, body }));
    const replay = metaReplay(context);
    if (replay) return { body: replay };
    await assertMetaNumberGranted(context.auth, connectionId);
    const result = await queueWhatsAppConversion(context.auth.client, {
      ...conversion,
      organizationId: context.auth.apiClient.organization_id,
      phoneNumberId: connectionId,
      phone: body.phone,
      source: "api",
      apiClientId: context.auth.apiClient.id,
    });
    return { body: { id: result.id, status: result.status, attribution: result.attribution, replay: result.replay }, status: result.replay ? 200 : 202 };
  });
}
