import "server-only";
import { googleHubAccess } from "@/lib/google/hub-access";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { assertBillableAccess } from "@/lib/billing/trial";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { GoogleAdsError } from "./client";

/** Owners and admins of the company, with an active plan. */
export async function googleAdsAccess(request: Request) {
  const access = await googleHubAccess(request);
  await assertBillableAccess({ client: access.client, organizationId: access.organizationId });
  return access;
}
export const privateJson = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export function googleAdsFailure(e: unknown) {
  const known = e instanceof Error && e.message.length < 480;
  return privateJson({ error: known ? e.message : "Não foi possível concluir.", uncertain: e instanceof GoogleAdsError ? !e.definitive : Boolean((e as { uncertain?: boolean })?.uncertain) },
    e instanceof OrganizationAnalyticsError ? e.status : e instanceof GoogleAdsError ? (e.status >= 500 ? 502 : 422) : statusForDashboardCompanyScopeError(e, 400));
}
/** Reads a write request made by our own page, or returns the refusal. */
export async function readWrite(request: Request, routeKey: string, maxPayloadBytes = 60000, limit = 30): Promise<{ body: Record<string, unknown> } | { refused: Response }> {
  if (!isSameOriginRequest(request)) return { refused: privateJson({ error: "Origem inválida." }, 403) };
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey, maxPayloadBytes, rateLimit: { limit, windowMs: 60000 } });
  if (!guard.ok) return { refused: privateJson({ error: guard.message }, guard.status) };
  const raw = await request.text();
  if (raw.length > maxPayloadBytes) return { refused: privateJson({ error: "Dados grandes demais." }, 413) };
  try { const body = JSON.parse(raw); if (body && typeof body === "object" && !Array.isArray(body)) return { body }; } catch { /* plain answer below */ }
  return { refused: privateJson({ error: "Dados inválidos." }, 400) };
}
