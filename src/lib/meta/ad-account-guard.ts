import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord } from "@/lib/meta/ads-leads-context";
import { adAccountProblem } from "@/lib/meta/ad-account-choice";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";

const RECHECK_MS = 10 * 60_000;
type Live = { id?: string; name?: string; account_status?: number; currency?: string; business?: { id?: string; name?: string } };
export type AdAccountHealth = { checked_at: string; account_id: string | null; currency: string | null; problem: string;
  alternatives: { id: string; label: string; business: string | null }[] };

/** Confirms the account that creates campaigns is still active and in reais, and lists the working accounts
 * the person could use instead. It never switches by itself: the same login can see other companies' accounts,
 * so the panel shows the problem and the person confirms the account. Nothing changes in the Meta. */
export async function checkAdAccountHealth(client: SupabaseClient, organizationId: string, options: { force?: boolean } = {}) {
  if (organizationId === process.env.META_REVIEW_TEST_ORGANIZATION) return null;
  const row = await client.from("organization_integrations").select("id,metadata").eq("organization_id", organizationId)
    .eq("provider_id", "meta-ads").eq("status", "connected").maybeSingle();
  if (row.error || !row.data) return null;
  const metadata = metaRecord(row.data.metadata);
  const previous = metaRecord(metadata.ad_account_health);
  const lastCheck = Date.parse(String(previous.checked_at ?? ""));
  if (!options.force && Number.isFinite(lastCheck) && Date.now() - lastCheck < RECHECK_MS) return previous as unknown as AdAccountHealth;
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.token || !ctx.adAccountId || !ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) return null;
  // The portfolio name helps tell our accounts from clients'; without that permission the list still comes.
  const body = await adsLeadsGraph(ctx, "me/adaccounts", { fields: "id,name,account_status,currency,business{id,name}", limit: "200" }, false)
    .catch(() => adsLeadsGraph(ctx, "me/adaccounts", { fields: "id,name,account_status,currency", limit: "200" }, false));
  const live = (Array.isArray(body.data) ? body.data as Live[] : []).filter(a => a.id && resourceAllowed(metadata, "meta_ads", a.id));
  const toOption = (a: Live) => ({ id: String(a.id), status: a.account_status ?? null, currency: a.currency ?? null });
  const authorized = new Set((Array.isArray(metadata.ad_accounts) ? metadata.ad_accounts : []).map(a => String(metaRecord(a).id ?? "")).map(id => id.startsWith("act_") ? id : `act_${id}`));
  const current = live.find(a => a.id === ctx.adAccountId);
  const problem = adAccountProblem(current ? toOption(current) : null);
  const health: AdAccountHealth = {
    checked_at: new Date().toISOString(), account_id: ctx.adAccountId, currency: current?.currency ?? null, problem,
    // Only accounts already authorized in this connection can be chosen in the panel.
    alternatives: problem ? live.filter(a => a.id !== ctx.adAccountId && authorized.has(String(a.id)) && !adAccountProblem(toOption(a)))
      .map(a => ({ id: String(a.id), label: a.name || String(a.id), business: a.business?.name ?? null })).slice(0, 20) : [],
  };
  const saved = await client.from("organization_integrations").update({ metadata: { ...metadata, ad_account_health: health } })
    .eq("id", row.data.id).eq("organization_id", organizationId);
  if (saved.error) throw new Error("Não foi possível registrar a verificação da conta de anúncios.");
  // Logged once per new problem so the history shows when the account stopped working.
  if (problem && previous.problem !== problem) await client.from("integration_action_logs").insert({ organization_id: organizationId,
    organization_integration_id: row.data.id, provider_id: "meta-ads", actor_id: null, action: "ad_account.not_usable", status: "warning",
    metadata: { account_id: ctx.adAccountId, problem, alternatives: health.alternatives.map(a => a.id) } }).then(() => null, () => null);
  return health;
}

/** Hourly sweep over every company with Meta Ads connected. */
export async function checkAllAdAccounts(client: SupabaseClient) {
  const rows = await client.from("organization_integrations").select("organization_id").eq("provider_id", "meta-ads").eq("status", "connected").limit(500);
  if (rows.error) throw new Error("Falha ao listar conexões Meta.");
  const result = { checked: 0, withProblem: 0, failed: 0 };
  for (const r of rows.data ?? []) {
    const health = await checkAdAccountHealth(client, r.organization_id as string, { force: true }).catch(() => undefined);
    if (health === undefined) result.failed++;
    else if (health) { result.checked++; if (health.problem) result.withProblem++; }
  }
  return result;
}
