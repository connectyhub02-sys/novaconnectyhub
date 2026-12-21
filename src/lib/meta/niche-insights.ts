import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activityPresets } from "@/lib/whatsapp/activity-presets";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord } from "./ads-leads-context";
import { adLibraryUrl, nicheKeyword } from "./niche-model";

/**
 * Niche panel: the company's activity (or any niche typed in the search bar), how many people Meta counts as
 * interested in it, and links to Meta's Ad Library already filtered to Brazil. Reads only, costs no credits.
 */
export async function readNicheInsights(client: SupabaseClient, organizationId: string, query?: string | null) {
  const activity = await getCompanyActivity(client, organizationId);
  const own = activity && activity !== "generic_sales" ? nicheKeyword(activityPresets[activity].label) : null;
  const typed = typeof query === "string" ? query.trim().slice(0, 80) : "";
  const niche = typed.length >= 2 ? typed : own;
  if (!niche) return { niche: null, ownNiche: own, interests: [], links: [], notice: "Informe o ramo da empresa no cadastro ou digite um nicho na busca." };
  let interests: { id: string; name: string; min: number | null; max: number | null; path: string[] }[] = [];
  let notice: string | null = null;
  try {
    const ctx = await loadAdsLeadsContext(client, organizationId);
    const body = await adsLeadsGraph(ctx, "search", { type: "adinterest", q: niche, locale: "pt_BR", limit: "12" }, false);
    interests = (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(i => /^\d{1,30}$/.test(String(i.id)) && typeof i.name === "string")
      .map(i => ({ id: String(i.id), name: String(i.name), min: Number(i.audience_size_lower_bound) || null, max: Number(i.audience_size_upper_bound) || null,
        path: Array.isArray(i.path) ? i.path.filter((p): p is string => typeof p === "string").slice(0, 4) : [] }))
      .sort((a, b) => (b.max ?? 0) - (a.max ?? 0));
  } catch { notice = "Conecte a conta de anúncios para ver o tamanho do público interessado."; }
  const related = [...new Set(interests.slice(0, 4).map(i => i.name).filter(n => n.toLowerCase() !== niche.toLowerCase()))].slice(0, 3);
  return { niche, ownNiche: own, interests, notice,
    links: [{ label: `Anúncios ativos com "${niche}"`, url: adLibraryUrl(niche) }, ...related.map(r => ({ label: `Anúncios ativos com "${r}"`, url: adLibraryUrl(r) }))] };
}
