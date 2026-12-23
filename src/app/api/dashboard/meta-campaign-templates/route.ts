import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { archiveCampaignTemplate, listCampaignTemplates, saveCampaignTemplate } from "@/lib/meta/saved-campaign-templates";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (e: unknown) => json({ error: e instanceof Error && e.message.length < 300 ? e.message : "Modelos indisponíveis." }, e instanceof AnalyticsAccessError ? e.status : 400);

/** The company's own campaign templates. */
export async function GET(request: Request) {
  try { const { client, organizationId } = await requireAdsManager(request); return json({ templates: await listCampaignTemplates(client, organizationId) }); } catch (e) { return fail(e); }
}
/** Create, edit (keeps previous versions) or archive. Never deletes. */
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-campaign-templates", maxPayloadBytes: 20000, rateLimit: { limit: 40, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request), body = await request.json() as Record<string, unknown>;
    if (body.action === "archive") {
      if (typeof body.rowId !== "string" || !/^[0-9a-f-]{36}$/.test(body.rowId)) throw Error("Modelo não informado.");
      await archiveCampaignTemplate(client, organizationId, body.rowId);
      return json({ ok: true });
    }
    return json({ template: await saveCampaignTemplate(client, organizationId, workspace.user.id ?? null, body) });
  } catch (e) { return fail(e); }
}
