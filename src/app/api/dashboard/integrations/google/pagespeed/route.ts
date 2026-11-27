import { NextResponse } from "next/server";
import { googleHubAccess } from "@/lib/google/hub-access";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { pageSpeedApiKey } from "@/lib/google/pagespeed-config";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-pagespeed", maxPayloadBytes: 1024, rateLimit: { limit: 5, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    const ctx = await googleHubAccess(request);
    // The URL is derived from the authorized company. No arbitrary/private URL proxy.
    const url = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    url.searchParams.set("url", ctx.siteUrl); url.searchParams.set("strategy", "mobile"); url.searchParams.set("locale", "pt-BR");
    for (const category of ["performance", "accessibility", "best-practices", "seo"]) url.searchParams.append("category", category);
    const key = await pageSpeedApiKey(ctx.client);
    if (!key) throw new Error("O PageSpeed ainda precisa ser habilitado pela plataforma. Os outros serviços Google continuam disponíveis.");
    url.searchParams.set("key", key);
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(55000) });
    if (!response.ok) throw new Error(response.status === 429 ? "A cota do PageSpeed está indisponível. Tente novamente mais tarde." : `O PageSpeed não concluiu a análise (HTTP ${response.status}).`);
    const data = await response.json();
    if (data.lighthouseResult?.runtimeError) throw new Error("O PageSpeed não conseguiu analisar esta página.");
    const categories = Object.values(data.lighthouseResult?.categories ?? {}).map(v => { const c = v as { id: string; title: string; score: number | null }; return { id: c.id, title: c.title, score: typeof c.score === "number" ? Math.round(c.score * 100) : null }; });
    const audits = Object.values(data.lighthouseResult?.audits ?? {}).map(v => v as { id: string; title: string; score: number | null; displayValue?: string }).filter(a => typeof a.score === "number" && a.score < 0.9).slice(0, 15).map(a => ({ id: a.id, title: a.title, value: a.displayValue || "" }));
    return NextResponse.json({ url: ctx.siteUrl, generatedAt: data.analysisUTCTimestamp, categories, audits, fieldData: data.loadingExperience?.overall_category || null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Análise indisponível." }, { status: error instanceof OrganizationAnalyticsError ? error.status : statusForDashboardCompanyScopeError(error, 422), headers: { "Cache-Control": "private, no-store" } }); }
}
