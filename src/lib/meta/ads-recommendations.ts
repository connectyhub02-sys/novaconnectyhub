import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, MetaGraphError, requireMetaScopes } from "./ads-leads-context";
import { parseRecommendations } from "./ads-recommendations-model";

/** Meta's recommendations for the connected ad account. Reads only. */
export async function listRecommendations(client: SupabaseClient, organizationId: string) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.adAccountId) throw Error("Conecte a conta de anúncios.");
  try {
    const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/recommendations`, {}, false);
    return { recommendations: parseRecommendations(body), available: true };
  } catch (e) {
    // Not every account receives recommendations: an empty list, not an error on the screen.
    if (e instanceof MetaGraphError && e.definitive) return { recommendations: [], available: false };
    throw e;
  }
}

/**
 * Applies one recommendation the owner clicked, among the types that take no extra data and do not change the
 * money spent. The signature must be one Meta lists for this account right now.
 */
export async function applyRecommendation(client: SupabaseClient, organizationId: string, actorId: string, signature: string) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  requireMetaScopes(ctx, ["ads_management"]);
  const { recommendations } = await listRecommendations(client, organizationId);
  const item = recommendations.find(r => r.signature === signature);
  if (!item) throw Error("Esta recomendação não está mais disponível. Atualize a lista.");
  if (!item.applicable) throw Error("Esta recomendação muda verba ou material: aplique pela Meta, onde você vê a mudança exata.");
  let result: Record<string, unknown>;
  try {
    result = await adsLeadsGraph(ctx, `${ctx.adAccountId}/recommendations`, { recommendation_signature: signature, extra_data: "{}" }, false, "POST");
  } catch (e) {
    if (e instanceof MetaGraphError && e.definitive) throw e;
    throw Object.assign(Error("A Meta não confirmou. Atualize a lista antes de repetir."), { uncertain: true });
  }
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: "meta_recommendation_apply", target_table: "meta_ad_account",
    metadata: { organization_id: organizationId, ad_account_id: ctx.adAccountId, type: item.type, object_ids: item.objectIds, success: result.success === true } });
  if (result.success !== true) throw Error("A Meta não aplicou a recomendação. Nada mudou.");
  return { ok: true, type: item.type };
}
