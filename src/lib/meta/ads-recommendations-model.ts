/**
 * Meta's recommendations for an ad account (the "Opportunity score" tips), in plain Portuguese. Pure.
 * GET/POST act_<id>/recommendations; applying sends the recommendation_signature Meta returned.
 */
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};

/** Recommendation types and what they mean for the owner. */
export const recommendationLabels: Record<string, string> = {
  ADVANTAGE_PLUS_AUDIENCE: "Usar o público Advantage+ (a Meta amplia o público quando encontra mais gente interessada)",
  AUTOMATIC_PLACEMENTS: "Usar posicionamentos automáticos (a Meta escolhe onde o anúncio aparece)",
  LANDING_PAGE_VIEW_OPTIMIZATION_GOAL: "Otimizar para visualizações da página, em vez de cliques",
  PRODUCT_SET_BOOSTING: "Destacar um conjunto de produtos do catálogo",
  SCALE_GOOD_CAMPAIGN: "Aumentar a verba de uma campanha que está indo bem",
  CREATIVE_FATIGUE: "Trocar o criativo: o público já viu muitas vezes",
  FRAGMENTATION: "Juntar conjuntos parecidos para a Meta aprender mais rápido",
  DELIVERY_ERROR: "Corrigir um problema de veiculação",
  MUSIC: "Adicionar música aos anúncios",
  UNCROP_IMAGE: "Expandir a imagem para caber em mais posicionamentos",
  BACKGROUND_GENERATION: "Gerar fundos variados para a imagem",
  CAPI: "Conectar a API de Conversões para medir melhor",
  BUDGET_LIMITED: "Campanha limitada pela verba",
  COST_PER_RESULT_GOAL: "Ajustar a meta de custo",
};
/**
 * Types applied from the panel: they take no extra data and do not change the money spent. Changes of budget
 * (SCALE_GOOD_CAMPAIGN) or of material (music, images) open in Meta, where the owner sees exactly what changes.
 */
export const applicableRecommendations = ["ADVANTAGE_PLUS_AUDIENCE", "AUTOMATIC_PLACEMENTS", "LANDING_PAGE_VIEW_OPTIMIZATION_GOAL", "PRODUCT_SET_BOOSTING"];

export type MetaRecommendation = {
  signature: string; type: string; label: string; body: string | null; lift: string | null; score: number | null;
  objectIds: string[]; url: string | null; applicable: boolean; at: string | null;
};
export function parseRecommendations(body: unknown): MetaRecommendation[] {
  const data = rec(body).data;
  // Meta wraps the list in data[].recommendations (one entry per account); accept both shapes.
  const groups = Array.isArray(data) ? data.map(rec) : [rec(body)];
  const list = groups.flatMap(g => Array.isArray(g.recommendations) ? g.recommendations.map(rec) : g.recommendation_signature ? [g] : []);
  const out: MetaRecommendation[] = [];
  for (const r of list) {
    const signature = String(r.recommendation_signature ?? "");
    if (!/^[\w:.-]{1,200}$/.test(signature)) continue;
    const type = String(r.type ?? r.recommendation_name ?? "").toUpperCase();
    const content = rec(r.recommendation_content);
    const lift = typeof content.lift_estimate === "string" && content.lift_estimate ? content.lift_estimate.slice(0, 200) : null;
    const score = Number(content.opportunity_score_lift ?? r.opportunity_score_lift);
    const url = typeof r.url === "string" && /^https:\/\/([a-z0-9-]+\.)*(facebook|meta)\.com\//i.test(r.url) ? r.url : null;
    out.push({ signature, type, label: recommendationLabels[type] ?? type.replace(/_/g, " ").toLowerCase(),
      body: typeof content.body === "string" && content.body ? content.body.slice(0, 600) : null, lift,
      score: Number.isFinite(score) && score > 0 ? Math.round(score * 10) / 10 : null,
      objectIds: (Array.isArray(r.object_ids) ? r.object_ids : []).map(String).filter(v => /^\d{5,30}$/.test(v)).slice(0, 20),
      url, applicable: applicableRecommendations.includes(type), at: typeof r.recommendation_time === "string" ? r.recommendation_time : null });
  }
  return [...new Map(out.map(r => [r.signature, r])).values()].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}
