import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { archiveFormTemplate, listFormTemplates, saveFormTemplate, suggestedForms } from "@/lib/meta/form-templates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error && e.message.length < 300 ? e.message : "Modelos indisponíveis." }, { status: e instanceof AnalyticsAccessError ? e.status : 400, headers });

/** The company's lead-form templates and the suggestions of its niche. */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    const activity = await getCompanyActivity(client, organizationId).catch(() => null);
    return NextResponse.json({ templates: await listFormTemplates(client, organizationId), suggestions: suggestedForms(activity) }, { headers });
  } catch (e) { return fail(e); }
}

/** Create, edit (keeps previous versions) or archive. Never deletes. */
export async function POST(request: Request) {
  try {
    const access = await requireAdsManager(request);
    const body = await request.json() as Record<string, unknown>;
    if (body.action === "archive") {
      if (typeof body.id !== "string") throw Error("Modelo não informado.");
      await archiveFormTemplate(access.client, access.organizationId, body.id);
      return NextResponse.json({ ok: true }, { headers });
    }
    const userId = access.workspace.user.id ?? null;
    return NextResponse.json({ template: await saveFormTemplate(access.client, access.organizationId, userId, body) }, { headers });
  } catch (e) { return fail(e); }
}
