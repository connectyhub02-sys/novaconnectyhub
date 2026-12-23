import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activityPresets } from "@/lib/whatsapp/activity-presets";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord } from "./ads-leads-context";
import { interestSubjects, nicheKeyword, sameSubject, subjectQuery } from "./niche-model";
import { audienceSize } from "./ads-planning-model";

/**
 * Niche panel: the company's activity (or any niche typed in the search bar) and how many people Meta counts as
 * interested in the subjects its customers follow, in Brazil when the ad account allows it. Reads only, costs no credits.
 */
export async function readNicheInsights(client: SupabaseClient, organizationId: string, query?: string | null) {
  const activity = await getCompanyActivity(client, organizationId);
  const own = activity && activity !== "generic_sales" ? nicheKeyword(activityPresets[activity].label) : null;
  const typed = typeof query === "string" ? query.trim().slice(0, 80) : "";
  const niche = typed.length >= 2 ? typed : own;
  if (!niche) return { niche: null, ownNiche: own, interests: [], notice: "Informe o ramo da empresa no cadastro ou digite um nicho na busca." };
  type Interest = { id: string; name: string; min: number | null; max: number | null; brazil: boolean };
  let interests: Interest[] = [], notice: string | null = null;
  try {
    const ctx = await loadAdsLeadsContext(client, organizationId);
    const found = await Promise.all(interestSubjects(niche, typed.length >= 2 ? null : activity).map(async (subject): Promise<Interest | null> => {
      const body = await adsLeadsGraph(ctx, "search", { type: "adinterest", q: subjectQuery(subject), locale: "pt_BR", limit: "10" }, false);
      const i = (Array.isArray(body.data) ? body.data : []).map(metaRecord).find(x => /^\d{1,30}$/.test(String(x.id)) && typeof x.name === "string" && sameSubject(subject, x.name));
      return i ? { id: String(i.id), name: String(i.name).replace(/\s*\([^)]*\)\s*$/, ""), min: Number(i.audience_size_lower_bound) || null, max: Number(i.audience_size_upper_bound) || null, brazil: false } : null;
    }));
    interests = found.filter((i): i is Interest => !!i).filter((i, n, all) => all.findIndex(x => x.id === i.id) === n);
    // Meta's search only knows world totals. The ad account answers for Brazil; without it the world number stays, labelled as such.
    if (ctx.adAccountId) interests = await Promise.all(interests.map(async i => {
      const targeting = { geo_locations: { countries: ["BR"] }, age_min: 18, flexible_spec: [{ interests: [{ id: i.id, name: i.name }] }] };
      const size = await adsLeadsGraph(ctx, `${ctx.adAccountId}/reachestimate`, { targeting_spec: JSON.stringify(targeting) }, false).then(audienceSize).catch(() => null);
      return size ? { ...i, min: size.lower, max: size.upper, brazil: true } : i;
    }));
    interests.sort((a, b) => Number(b.brazil) - Number(a.brazil) || (b.max ?? 0) - (a.max ?? 0));
  } catch { notice = "Conecte a conta de anúncios para ver o tamanho do público interessado."; }
  return { niche, ownNiche: own, interests, notice };
}
