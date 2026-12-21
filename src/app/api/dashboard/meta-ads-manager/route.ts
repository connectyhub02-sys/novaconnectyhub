import { NextResponse } from "next/server";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { readAdPreview, readAdsManager, readManagerDaily } from "@/lib/meta/ads-manager";
import { listHistory } from "@/lib/meta/ads-history";
import { hideAdComment, readAdComments } from "@/lib/meta/ads-comments";
import { sendInboxReply } from "@/lib/meta/inbox-reply";
import { archiveReport, listReports, saveReport } from "@/lib/meta/ads-reports";
import { applyRecommendation, listRecommendations } from "@/lib/meta/ads-recommendations";
import { parseManagerAction, runManagerAction } from "@/lib/meta/ads-manager-actions";
import { createRule, createStudy, listRules, setRuleStatus } from "@/lib/meta/ads-rules";
import { parseRuleInput, parseStudyInput } from "@/lib/meta/ads-rules-model";
import { breakdownLabels, type Breakdown, type ManagerLevel } from "@/lib/meta/ads-manager-model";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error && e.message.length < 480 ? e.message : "Não foi possível concluir.", uncertain: Boolean((e as { uncertain?: boolean })?.uncertain) },
  statusForDashboardCompanyScopeError(e, e instanceof AnalyticsAccessError ? e.status : 400));

/** Ads Manager table: campaigns, ad sets or ads of the connected account, with metrics. Reads only. */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    const p = new URL(request.url).searchParams;
    if (p.get("view") === "rules") return json(await listRules(client, organizationId));
    if (p.get("view") === "recommendations") return json(await listRecommendations(client, organizationId));
    if (p.get("view") === "history") return json(await listHistory(client, organizationId, p.get("before")));
    if (p.get("view") === "reports") return json(await listReports(client, organizationId));
    if (p.get("view") === "comments") return json(await readAdComments(client, organizationId, String(p.get("id") ?? ""), String(p.get("after") ?? "")));
    if (p.get("view") === "preview") return json(await readAdPreview(client, organizationId, String(p.get("id") ?? ""), String(p.get("format") ?? "MOBILE_FEED_STANDARD")));
    const level = (["campaign", "adset", "ad"] as const).find(l => l === p.get("level")) ?? "campaign";
    if (p.get("view") === "daily") return json(await readManagerDaily(client, organizationId, { level, id: String(p.get("id") ?? ""), days: p.get("days"), since: p.get("since"), until: p.get("until") }));
    const breakdown = (Object.keys(breakdownLabels) as Breakdown[]).find(b => b === p.get("breakdown")) ?? "none";
    return json(await readAdsManager(client, organizationId, { level: level as ManagerLevel, breakdown, compare: p.get("compare") === "1", archived: p.get("archived") === "1", attribution: p.get("attribution") === "1",
      campaignIds: p.getAll("campaign"), adsetIds: p.getAll("adset"), days: p.get("days"), since: p.get("since"), until: p.get("until") }));
  } catch (e) { return failure(e); }
}

/** Changes from the table, always from an explicit click; spending changes need the confirmed amount. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-ads-manager", maxPayloadBytes: 8000, rateLimit: { limit: 30, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace, company } = await requireAdsManager(request);
    const raw = await request.text();
    if (raw.length > 8000) throw Error("Dados inválidos.");
    const body = JSON.parse(raw) as Record<string, unknown>;
    const actor = workspace.user.id;
    if (body.action === "rule_create") return json(await createRule(client, organizationId, actor, parseRuleInput(body)));
    if (body.action === "rule_status") return json(await setRuleStatus(client, organizationId, actor, String(body.id ?? ""), body.enabled === true));
    if (body.action === "recommendation_apply") {
      if (body.confirm !== true) throw Error("Confirme antes de aplicar.");
      return json(await applyRecommendation(client, organizationId, actor, String(body.signature ?? "")));
    }
    if (body.action === "report_save") return json(await saveReport(client, organizationId, actor, body));
    if (body.action === "report_archive") return json(await archiveReport(client, organizationId, actor, String(body.id ?? "")));
    if (body.action === "comment_hide") return json(await hideAdComment(client, organizationId, actor, String(body.token ?? ""), body.hidden !== false));
    if (body.action === "comment_reply") return json(await sendInboxReply({ client, company, userId: actor, requestId: String(body.requestId ?? ""), text: body.text, commentToken: String(body.token ?? "") }));
    if (body.action === "ab_test") return json(await createStudy(client, organizationId, actor, parseStudyInput(body)));
    return json(await runManagerAction(client, organizationId, actor, parseManagerAction(body)));
  } catch (e) { return failure(e); }
}
