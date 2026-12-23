import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import { googleAdsIssues, googleAdsMessage, retryAfter, type GoogleAdsIssue } from "./errors";

/** Version checked against the live API; older ones stop working in 2027. */
export const GOOGLE_ADS_VERSION = "v26";
export class GoogleAdsError extends Error {
  /** `definitive`: Google answered and refused, so nothing changed there. */
  constructor(message: string, public status: number, public definitive: boolean, public issues: GoogleAdsIssue[] = []) { super(message); }
}
export type Row = Record<string, Record<string, unknown>>;
export type MutateOperation = Record<string, Record<string, unknown>>;
export type GoogleAdsContext = {
  client: SupabaseClient; organizationId: string; customerId: string; loginCustomerId: string | null; customerName: string; scopes: string[]; metadata: Record<string, unknown>; token: string;
  search: (query: string) => Promise<Row[]>;
  mutate: (operations: MutateOperation[], validateOnly?: boolean) => Promise<string[]>;
  call: (path: string, body: Record<string, unknown>) => Promise<Record<string, unknown>>;
  path: (resource: string) => string;
};

// Once Google says the day's quota is over, asking again only fails: every company shares the same limit.
let exhausted = { until: 0, message: "" };
/** Repeated reads of the panel (changing tabs, coming back) within two minutes do not spend the shared quota again. */
const reads = new Map<string, { at: number; rows: Promise<Row[]> }>();
export function cachedReads(ctx: GoogleAdsContext, fresh = false): GoogleAdsContext {
  return { ...ctx, search(query) {
    const key = `${ctx.organizationId}|${ctx.customerId}|${query}`, known = reads.get(key); if (!fresh && known && Date.now() - known.at < 120000) return known.rows;
    if (reads.size > 500) for (const [k, v] of reads) if (reads.size > 400 || Date.now() - v.at > 120000) reads.delete(k);
    const rows = ctx.search(query); reads.set(key, { at: Date.now(), rows }); rows.catch(() => { if (reads.get(key)?.rows === rows) reads.delete(key); }); return rows;
  } };
}
export const forgetReads = (organizationId: string) => { for (const k of reads.keys()) if (k.startsWith(`${organizationId}|`)) reads.delete(k); };

export async function loadGoogleAds(client: SupabaseClient, organizationId: string): Promise<GoogleAdsContext> {
  const { token, integration } = await organizationAnalyticsToken(client, organizationId, "adwords");
  const metadata = (integration.metadata ?? {}) as Record<string, unknown>;
  const customerId = String(metadata.selected_customer_id || ""), loginCustomerId = metadata.selected_login_customer_id ? String(metadata.selected_login_customer_id) : null;
  if (!/^\d{10}$/.test(customerId) || !resourceAllowed(metadata, "google_ads", customerId)) throw new GoogleAdsError("Escolha a conta do Google Ads desta empresa na Central Google.", 422, true);
  const call = async (path: string, body: Record<string, unknown>) => {
    if (Date.now() < exhausted.until) throw new GoogleAdsError(exhausted.message, 429, true);
    let r: Response;
    try {
      r = await fetch(`https://googleads.googleapis.com/${GOOGLE_ADS_VERSION}/${path}`, { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60000),
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(loginCustomerId ? { "login-customer-id": loginCustomerId } : {}) }, body: JSON.stringify(body) });
    } catch { throw new GoogleAdsError("O Google Ads não respondeu a tempo.", 504, false); }
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      const message = googleAdsMessage(data, r.status), wait = r.status === 429 ? retryAfter(JSON.stringify(data)) : 0;
      // Long waits are the daily quota of the platform; checked again every ten minutes in case Google raises it.
      if (wait > 1800) exhausted = { until: Date.now() + Math.min(wait, 600) * 1000, message };
      throw new GoogleAdsError(message, r.status, r.status < 500, googleAdsIssues(data));
    }
    return (data ?? {}) as Record<string, unknown>;
  };
  const base = `customers/${customerId}`;
  return {
    client, organizationId, customerId, loginCustomerId, customerName: String(metadata.selected_customer_name || customerId), scopes: integration.scopes ?? [], metadata, token, call,
    path: resource => `${base}/${resource}`,
    async search(query) {
      const rows: Row[] = [];
      let pageToken = "";
      for (let page = 0; page < 5; page++) {
        const data = await call(`${base}/googleAds:search`, { query, ...(pageToken ? { pageToken } : {}) });
        if (Array.isArray(data.results)) rows.push(...data.results as Row[]);
        pageToken = typeof data.nextPageToken === "string" ? data.nextPageToken : "";
        if (!pageToken) break;
      }
      return rows;
    },
    /** All or nothing: one refused operation cancels the whole request. */
    async mutate(operations, validateOnly = false) {
      const data = await call(`${base}/googleAds:mutate`, { mutateOperations: operations, partialFailure: false, validateOnly });
      return (Array.isArray(data.mutateOperationResponses) ? data.mutateOperationResponses : []).map(r => String((Object.values(r as object)[0] as { resourceName?: string } | undefined)?.resourceName ?? ""));
    },
  };
}
export async function auditGoogleAds(ctx: Pick<GoogleAdsContext, "client" | "organizationId" | "customerId">, actorId: string | null, event: string, metadata: Record<string, unknown>) {
  await ctx.client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: `google_ads_${event}`, target_table: "google_ads",
    metadata: { organization_id: ctx.organizationId, customer_id: ctx.customerId, ...metadata } });
}
