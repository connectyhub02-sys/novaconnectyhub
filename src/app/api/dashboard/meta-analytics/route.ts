import { NextResponse } from "next/server";
import { metaAnalyticsAccess, AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { getMetaAdsAnalytics, readAccountsOverview } from "@/lib/meta/ads-analytics";
import { checkAdAccountHealth } from "@/lib/meta/ad-account-guard";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { client, organizationId, selectedAccountOnly } = await metaAnalyticsAccess(request);
    const p = new URL(request.url).searchParams;
    if (p.get("view") === "accounts") return NextResponse.json(await readAccountsOverview(client, organizationId, { since: p.get("since"), until: p.get("until"), days: p.get("days"), ...(selectedAccountOnly ? { selectedAccountOnly: true } : {}) }), { headers: { "Cache-Control": "private, no-store" } });
    // Every panel load (at most every 10 minutes) confirms the account that creates campaigns still works.
    if (!selectedAccountOnly) await checkAdAccountHealth(client, organizationId).catch(() => null);
    const report = await getMetaAdsAnalytics(client, organizationId, { accountId: p.get("accountId"), days: p.get("days"), since: p.get("since"), until: p.get("until"), ...(selectedAccountOnly ? { selectedAccountOnly: true } : {}) });
    return NextResponse.json(report, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Relatório indisponível." }, {
      status: statusForDashboardCompanyScopeError(error, error instanceof AnalyticsAccessError ? error.status : 400), headers: { "Cache-Control": "private, no-store" },
    });
  }
}
