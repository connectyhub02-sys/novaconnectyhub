/** Names, numbers and queries of the Google Ads manager (pure code). */
export type Level = "campaign" | "ad_group" | "ad" | "keyword";
export type Metrics = { cost: number; impressions: number; clicks: number; conversions: number; value: number; /** Every conversion, also the ones the campaigns do not aim at. */ all: number };
export type ManagerRow = {
  level: Level; id: string; name: string; status: "ENABLED" | "PAUSED"; state: { label: string; tone: "good" | "wait" | "bad" | "off" }; reasons: string[]; kind: string;
  campaignId: string; campaignName: string; adGroupId: string | null; adGroupName: string | null; daily: number | null; budgetId: string | null; sharedBudget: boolean; bidding: string | null; ended: boolean;
  metrics: Metrics; quality: number | null; strength: string | null; match: string | null; bid: number | null; bidOwn: boolean; firstPage: number | null; firstPosition: number | null; portfolio: string | null;
  ad: { type: string; headlines: string[]; descriptions: string[]; url: string; path1: string; path2: string } | null; endDate: string | null; startDate: string | null; labels: CampaignLabel[];
};
export type CampaignLabel = { id: string; name: string; color: string };
/** Strong enough for white text on top. */
export const labelColors = ["#2563EB", "#DC2626", "#047857", "#7C3AED", "#C2410C", "#DB2777", "#0E7490", "#475569"];
export const emptyMetrics = (): Metrics => ({ cost: 0, impressions: 0, clicks: 0, conversions: 0, value: 0, all: 0 });
export const readMetrics = (m: Record<string, unknown> | undefined): Metrics => ({ cost: (Number(m?.costMicros) || 0) / 1e6, impressions: Number(m?.impressions) || 0, clicks: Number(m?.clicks) || 0, conversions: Number(m?.conversions) || 0, value: Number(m?.conversionsValue) || 0, all: Number(m?.allConversions) || 0 });
export const sumMetrics = (list: Metrics[]) => list.reduce((t, m) => ({ cost: t.cost + m.cost, impressions: t.impressions + m.impressions, clicks: t.clicks + m.clicks, conversions: t.conversions + m.conversions, value: t.value + m.value, all: t.all + m.all }), emptyMetrics());
export const rates = (m: Metrics) => ({ ctr: m.impressions ? m.clicks / m.impressions * 100 : null, cpc: m.clicks ? m.cost / m.clicks : null, cpa: m.conversions ? m.cost / m.conversions : null, roas: m.cost && m.value ? m.value / m.cost : null });
export const metricFields = "metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value, metrics.all_conversions";
export const kindLabels: Record<string, string> = { SEARCH: "Pesquisa", PERFORMANCE_MAX: "Performance Max", DEMAND_GEN: "Geração de demanda", DISPLAY: "Display", SHOPPING: "Shopping", VIDEO: "Vídeo", MULTI_CHANNEL: "Aplicativo", SMART: "Inteligente", LOCAL_SERVICES: "Serviços locais" };
export const biddingLabels: Record<string, string> = { TARGET_SPEND: "Mais cliques", MAXIMIZE_CONVERSIONS: "Mais conversões", TARGET_CPA: "Custo por conversão", MAXIMIZE_CONVERSION_VALUE: "Mais valor de vendas", TARGET_ROAS: "Retorno desejado", MANUAL_CPC: "Lance manual", TARGET_IMPRESSION_SHARE: "Posição na página", MANUAL_CPM: "Por mil exibições", TARGET_CPM: "Por mil exibições" };
export const strengthLabels: Record<string, { label: string; tone: "good" | "wait" | "bad" }> = { EXCELLENT: { label: "Excelente", tone: "good" }, GOOD: { label: "Boa", tone: "good" }, AVERAGE: { label: "Média", tone: "wait" }, POOR: { label: "Fraca", tone: "bad" }, PENDING: { label: "Em análise", tone: "wait" }, NO_ADS: { label: "Sem anúncio", tone: "bad" } };
export const matchLabel: Record<string, string> = { BROAD: "Ampla", PHRASE: "Frase", EXACT: "Exata" };
/** How the search matched the keyword, as Google reports it. */
export const termMatchLabels: Record<string, string> = { BROAD: "Ampla", PHRASE: "Frase", EXACT: "Exata", NEAR_PHRASE: "Frase, variação próxima", NEAR_EXACT: "Exata, variação próxima", AI_MAX: "Ampliada pela IA do Google", PERFORMANCE_MAX: "Performance Max" };
export const adTypeLabels: Record<string, string> = { RESPONSIVE_SEARCH_AD: "Anúncio de pesquisa", RESPONSIVE_DISPLAY_AD: "Anúncio de display", DEMAND_GEN_MULTI_ASSET_AD: "Anúncio com imagem", DEMAND_GEN_VIDEO_RESPONSIVE_AD: "Anúncio em vídeo", SHOPPING_PRODUCT_AD: "Produtos da loja" };

const reasons: Record<string, string> = {
  CAMPAIGN_PAUSED: "Campanha pausada", CAMPAIGN_REMOVED: "Campanha removida", CAMPAIGN_ENDED: "Terminou", CAMPAIGN_PENDING: "Ainda não começou", CAMPAIGN_DRAFT: "Rascunho no Google", BUDGET_CONSTRAINED: "Verba limita o alcance", BUDGET_MISCONFIGURED: "Verba com problema",
  BIDDING_STRATEGY_LEARNING: "O Google está aprendendo", BIDDING_STRATEGY_LIMITED: "Lance limita o alcance", BIDDING_STRATEGY_MISCONFIGURED: "Lance com problema", BIDDING_STRATEGY_CONSTRAINED: "Meta de lance limita o alcance", SEARCH_VOLUME_LIMITED: "Poucas buscas",
  AD_GROUPS_PAUSED: "Grupos pausados", AD_GROUP_PAUSED: "Grupo pausado", NO_AD_GROUPS: "Sem grupos", HAS_ADS_DISAPPROVED: "Há anúncio reprovado", HAS_ADS_LIMITED_BY_POLICY: "Política limita anúncios", MOST_ADS_UNDER_REVIEW: "Anúncios em análise", MISSING_LEAD_FORM_EXTENSION: "Falta o formulário", MISSING_CALL_EXTENSION: "Falta o telefone",
  LEAD_FORM_EXTENSION_UNDER_REVIEW: "Formulário em análise", LEAD_FORM_EXTENSION_DISAPPROVED: "Formulário reprovado", ADVERTISER_VERIFICATION: "Google pede a verificação do anunciante", KEYWORDS_PAUSED: "Palavras pausadas", NO_KEYWORDS: "Sem palavras-chave", ADS_PAUSED: "Anúncios pausados", NO_ADS: "Sem anúncios",
  AD_GROUP_AD_PAUSED: "Anúncio pausado", AD_GROUP_AD_DISAPPROVED: "Reprovado", AD_GROUP_AD_LIMITED: "Limitado pela política", AD_GROUP_AD_UNDER_REVIEW: "Em análise", AD_GROUP_AD_POOR_QUALITY: "Qualidade baixa", AD_GROUP_AD_NO_ADS: "Sem anúncio", ASSET_GROUPS_PAUSED: "Grupos pausados", HAS_ASSET_GROUPS_DISAPPROVED: "Há materiais reprovados", NO_ASSET_GROUPS: "Sem materiais",
  NO_ACCEPTABLE_BIDS: "Lance abaixo do necessário", CAMPAIGN_GROUP_PAUSED: "Grupo de campanhas pausado",
};
export const reasonLabels = (list: unknown) => (Array.isArray(list) ? list : []).map(r => reasons[String(r)]).filter((r): r is string => Boolean(r));
/** One word about what is happening now, from the official status and its reasons. */
export function stateOf(status: string, primary: string, servingEnded = false): ManagerRow["state"] {
  if (servingEnded || primary === "ENDED") return { label: "Terminada", tone: "off" };
  if (status === "PAUSED" || primary === "PAUSED") return { label: "Pausada", tone: "off" };
  if (primary === "ELIGIBLE") return { label: "Ativa", tone: "good" };
  if (primary === "LEARNING") return { label: "Aprendendo", tone: "good" };
  if (primary === "LIMITED") return { label: "Ativa com limite", tone: "wait" };
  if (primary === "PENDING") return { label: "Em análise", tone: "wait" };
  if (primary === "MISCONFIGURED" || primary === "NOT_ELIGIBLE") return { label: "Não está rodando", tone: "bad" };
  return { label: "Ativa", tone: "good" };
}
export type SortKey = "name" | "cost" | "impressions" | "clicks" | "conversions" | "all" | "value" | "ctr" | "cpc" | "cpa" | "roas";
export function sortRows(rows: ManagerRow[], key: SortKey, desc: boolean) {
  const v = (r: ManagerRow): number | string => key === "name" ? r.name.toLowerCase() : key === "ctr" || key === "cpc" || key === "cpa" || key === "roas" ? rates(r.metrics)[key] ?? -1 : r.metrics[key];
  return [...rows].sort((a, b) => { const x = v(a), y = v(b), n = typeof x === "string" ? x.localeCompare(String(y), "pt-BR") : x - Number(y); return desc ? -n : n; });
}
const cell = (v: unknown) => { const t = String(v ?? ""), safe = /^[=+\-@\t]/.test(t) && !/^-?[\d.,]+$/.test(t) ? `'${t}` : t; return `"${safe.replace(/"/g, '""')}"`; };
export function managerCsv(rows: ManagerRow[]) {
  const n = (v: number | null | undefined, d = 2) => v === null || v === undefined ? "" : v.toFixed(d).replace(".", ",");
  return "\uFEFF" + [["Nome", "Campanha", "Tipo", "Situação", "Verba por dia", "Gasto", "Exibições", "Cliques", "Taxa de cliques (%)", "Custo por clique", "Conversões", "Todas as conversões", "Custo por conversão", "Valor de vendas", "Etiquetas", "Lance para a 1ª página", "Lance para a 1ª posição"],
    ...rows.map(r => { const x = rates(r.metrics); return [r.name, r.campaignName, kindLabels[r.kind] ?? r.kind, r.state.label, n(r.daily), n(r.metrics.cost), r.metrics.impressions, r.metrics.clicks, n(x.ctr), n(x.cpc), n(r.metrics.conversions, 1), n(r.metrics.all, 1), n(x.cpa), n(r.metrics.value), r.labels.map(l => l.name).join(", "), n(r.firstPage), n(r.firstPosition)]; })].map(l => l.map(cell).join(";")).join("\r\n");
}

/** What people typed, and whether each term is worth keeping. */
export type SearchTerm = { term: string; campaignId: string; campaignName: string; adGroupId: string | null; status: string; keyword: string | null; matches: string[]; metrics: Metrics; advice: "block" | "add" | "watch" };
export function termAdvice(m: Metrics, averageCpa: number | null, status: string): SearchTerm["advice"] {
  if (status === "ADDED" || status === "EXCLUDED") return "watch";
  if (m.conversions >= 1) return "add";
  // Enough clicks, or more than one sale's cost, and nothing came back.
  return m.clicks >= 8 || (averageCpa !== null && m.cost >= averageCpa * 1.2 && m.clicks >= 3) ? "block" : "watch";
}
export const validId = (v: unknown): string => { const t = String(v ?? ""); if (!/^\d{1,20}$/.test(t)) throw Error("Item inválido."); return t; };
export const validDates = (since: string, until: string) => { if (![since, until].every(d => /^\d{4}-\d{2}-\d{2}$/.test(d)) || since > until) throw Error("Período inválido."); return `segments.date BETWEEN '${since}' AND '${until}'`; };
/* ---------- Labels shared by the reports and their screens ---------- */
export const assetFieldLabels: Record<string, string> = { HEADLINE: "Título", LONG_HEADLINE: "Título longo", DESCRIPTION: "Descrição", MARKETING_IMAGE: "Imagem deitada", SQUARE_MARKETING_IMAGE: "Imagem quadrada", PORTRAIT_MARKETING_IMAGE: "Imagem em pé", TALL_PORTRAIT_MARKETING_IMAGE: "Imagem vertical", LOGO: "Logotipo", LANDSCAPE_LOGO: "Logotipo", YOUTUBE_VIDEO: "Vídeo", BUSINESS_NAME: "Nome da empresa" };
/** Google never tells below 10% nor above 90%: 9.99 and 90.01 mean "less than" and "more than". */
export const shareText = (v: number | null) => v === null ? "—" : v > 0 && v < 10 && Math.abs(v - 9.99) < 0.02 ? "menos de 10%" : Math.abs(v - 90.01) < 0.02 ? "mais de 90%" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
/** The main reason why the ads stop appearing, and what to do about it. */
export function lossAdvice(l: { budget: number | null; rank: number | null }): { tone: "good" | "wait" | "bad"; text: string } | null {
  const b = l.budget ?? 0, r = l.rank ?? 0; if (l.budget === null && l.rank === null) return null;
  if (b < 10 && r < 10) return { tone: "good", text: "Aparece quase sempre que pode." };
  if (b >= r) return { tone: b >= 30 ? "bad" : "wait", text: "Falta verba. Aumente a verba por dia ou corte lugares e palavras que rendem pouco." };
  return { tone: r >= 30 ? "bad" : "wait", text: "Posição baixa. Melhore os textos e a página para subir a nota, ou aumente o lance." };
}
