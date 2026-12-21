import type { CreativeReport } from "./creative-policy";
import { placementTargeting, type Placements } from "./placements";

export type CampaignDestination = "WEBSITE" | "WHATSAPP" | "LEAD_FORM";
export type CampaignSettings = { country: string; ageMin: number; ageMax: number; days: number; dailyBudget: number; currency: string; destination: string; placement: "facebook_feed" | "feeds"; category: "NONE";
  /** Meta-style placements (Advantage+ or manual with devices and OS). Absent in older campaigns: `placement` decides. */
  placements?: Placements;
  /** Absent in campaigns prepared before WhatsApp and lead forms existed: those are WEBSITE. */
  destinationType?: CampaignDestination; connectionId?: string; instanceId?: string; whatsappPhone?: string; questions?: string[]; privacyUrl?: string };
export const destinationOf = (s: Pick<CampaignSettings, "destinationType">): CampaignDestination => s.destinationType ?? "WEBSITE";
export const objectiveOf = (s: Pick<CampaignSettings, "destinationType">) => ({ WEBSITE: "OUTCOME_TRAFFIC", WHATSAPP: "OUTCOME_ENGAGEMENT", LEAD_FORM: "OUTCOME_LEADS" })[destinationOf(s)];
const httpsUrl = (raw: unknown, message: string) => {
  let url: URL; try { url = new URL(String(raw)); } catch { throw Error(message); }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".") || url.hostname === "localhost") throw Error("Use um endereço HTTPS público, sem credenciais.");
  return url.href;
};
export type CampaignMedia = { id: string; url: string; contentType: string };
export type CampaignSnapshot = { name: string; accountId: string; accountName: string; pageId: string; instagramId: string; settings: CampaignSettings; budgetMode: "CBO" | "ABO"; totalMinor: number; dailyMinor: number; adSets: { name: string; dailyMinor: number }[]; ads: { name: string; headline: string; primaryText: string }[]; media: CampaignMedia; additionalMedia?: CampaignMedia[]; targeting: Record<string, unknown> };
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function campaignSettings(raw: unknown): CampaignSettings {
  const r = record(raw), country = String(r.country || "").toUpperCase();
  const ageMin = Number(r.ageMin), ageMax = Number(r.ageMax), days = Number(r.days), dailyBudget = Number(r.dailyBudget);
  if (!/^[A-Z]{2}$/.test(country) || !Number.isInteger(ageMin) || ageMin < 18 || !Number.isInteger(ageMax) || ageMax < ageMin || ageMax > 65) throw Error("Confira país e faixa etária (18 a 65+).");
  if (!Number.isInteger(days) || days < 1 || days > 90 || !Number.isFinite(dailyBudget) || dailyBudget <= 0 || dailyBudget > 100000 || Math.abs(dailyBudget * 100 - Math.round(dailyBudget * 100)) > .00001) throw Error("Informe verba diária com até duas casas e duração de 1 a 90 dias.");
  if (!["BRL", "USD", "EUR"].includes(String(r.currency))) throw Error("Moeda não suportada nesta versão.");
  const destinationType: CampaignDestination = r.destinationType === "WHATSAPP" || r.destinationType === "LEAD_FORM" ? r.destinationType : "WEBSITE";
  let target: Partial<CampaignSettings> = { destination: "" };
  if (destinationType === "WEBSITE") target = { destination: httpsUrl(r.destination, "Informe o site de destino.") };
  else if (destinationType === "WHATSAPP") {
    const connectionId = typeof r.connectionId === "string" && /^\d{5,30}$/.test(r.connectionId) ? r.connectionId : undefined;
    const instanceId = typeof r.instanceId === "string" && /^[0-9a-f-]{36}$/i.test(r.instanceId) ? r.instanceId : undefined;
    if (!connectionId === !instanceId) throw Error("Escolha o WhatsApp que vai receber as conversas.");
    target = { destination: "", ...(connectionId ? { connectionId } : { instanceId }) };
  } else {
    const questions = Array.isArray(r.questions) ? [...new Set(r.questions.map(String))] : [];
    if (!questions.length || questions.length > 4 || questions.some(q => !["FULL_NAME", "PHONE", "EMAIL", "CITY"].includes(q))) throw Error("Escolha de 1 a 4 perguntas para o formulário.");
    target = { destination: "", questions, privacyUrl: httpsUrl(r.privacyUrl, "Informe o link da política de privacidade.") };
  }
  if (r.category !== "NONE") throw Error("Campanhas de categorias especiais precisam ser configuradas no Gerenciador da Meta nesta versão.");
  const placements = parsePlacements(r.placements);
  const placement = placements ? (usesInstagram(placements) ? "feeds" : "facebook_feed") : r.placement;
  if (!["facebook_feed", "feeds"].includes(String(placement))) throw Error("Selecione os posicionamentos.");
  return { country, ageMin, ageMax, days, dailyBudget, currency: String(r.currency), placement: placement as CampaignSettings["placement"], ...(placements ? { placements } : {}), category: "NONE", destination: "",
    ...(destinationType === "WEBSITE" ? {} : { destinationType }), ...target };
}
const fail = (m: string): never => { throw Error(m); };
const usesInstagram = (p: Placements) => p.automatic !== false || Boolean(p.positions.instagram?.length);
function parsePlacements(raw: unknown): Placements | undefined {
  if (raw === undefined) return undefined;
  const r = record(raw);
  if (r.automatic === true) return { automatic: true };
  const positions = record(r.positions) as Record<string, unknown>;
  const p = { automatic: false as const, positions: Object.fromEntries(Object.entries(positions).map(([k, v]) => [k, Array.isArray(v) ? v.map(String) : []])),
    devices: (r.devices ?? "all") as "all", os: (r.os ?? "all") as "all" };
  placementTargeting(p, fail);
  return p;
}
export function executionSnapshot(report: CreativeReport, settings: CampaignSettings, assets: Pick<CampaignSnapshot, "accountId" | "accountName" | "pageId" | "instagramId" | "media" | "additionalMedia">): CampaignSnapshot {
  const c = report.campaign;
  if (!c || !c.ads.length || c.ads.length > 10 || !c.adSets.length || c.adSets.length > c.ads.length) throw Error("A proposta precisa de pelo menos um anúncio por conjunto, até 10 anúncios.");
  if (!assets.pageId || !/^act_\d+$/.test(assets.accountId) || (settings.placement === "feeds" && settings.placements?.automatic !== true && !assets.instagramId)) throw Error("Conecte os ativos de publicação e anúncios desta empresa.");
  const media=[assets.media,...(assets.additionalMedia??[])];if(media.length>10 || (media.length>1&&media.some(m=>m.contentType!=="image/jpeg")))throw Error("Carrossel pago aceita de 2 a 10 imagens JPG.");
  const dailyMinor = Math.round(settings.dailyBudget * 100), share = Math.floor(dailyMinor / c.adSets.length);
  if (!share) throw Error("A verba é insuficiente para dividir entre os conjuntos.");
  return { ...assets, name: c.name, settings, budgetMode: c.budgetMode, dailyMinor, totalMinor: dailyMinor * settings.days,
    adSets: c.adSets.map((s, i) => ({ name: s.name, dailyMinor: share + (i === 0 ? dailyMinor % c.adSets.length : 0) })),
    ads: c.ads.map(a => ({ name: a.name, headline: a.headline, primaryText: a.primaryText })),
    targeting: { geo_locations: { countries: [settings.country] }, age_min: settings.ageMin, age_max: settings.ageMax,
      ...(settings.placements ? placementTargeting(settings.placements, fail) : { publisher_platforms: settings.placement === "feeds" ? ["facebook", "instagram"] : ["facebook"], facebook_positions: ["feed"],
        ...(settings.placement === "feeds" ? { instagram_positions: ["stream"] } : {}) }), targeting_automation: { advantage_audience: 0 } } };
}
export function campaignPayload(s: CampaignSnapshot) {
  return { name: s.name, objective: objectiveOf(s.settings), special_ad_categories: "[]", status: "PAUSED", spend_cap: String(s.totalMinor),
    ...(s.budgetMode === "CBO" ? { daily_budget: String(s.dailyMinor), bid_strategy: "LOWEST_COST_WITHOUT_CAP" } : { is_adset_budget_sharing_enabled: "false" }) };
}
export function adSetPayload(s: CampaignSnapshot, campaignId: string, index: number, start: string, end: string) {
  const type = destinationOf(s.settings);
  const byType: Record<string, string> = type === "WHATSAPP"
    ? { optimization_goal: "CONVERSATIONS", destination_type: "WHATSAPP", promoted_object: JSON.stringify({ page_id: s.pageId, whatsapp_phone_number: s.settings.whatsappPhone }) }
    : type === "LEAD_FORM" ? { optimization_goal: "LEAD_GENERATION", destination_type: "ON_AD", promoted_object: JSON.stringify({ page_id: s.pageId }) }
    : { optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" };
  return { name: s.adSets[index].name, campaign_id: campaignId, status: "PAUSED", billing_event: "IMPRESSIONS", ...byType,
    targeting: JSON.stringify(s.targeting), start_time: start, end_time: end,
    ...(s.budgetMode === "ABO" ? { daily_budget: String(s.adSets[index].dailyMinor), bid_strategy: "LOWEST_COST_WITHOUT_CAP" } : {}) };
}
export function assertBudgetApproval(snapshot: CampaignSnapshot, expectedHash: string, raw: unknown) {
  const r = record(raw);
  if (r.approveSpend !== true || r.hash !== expectedHash || Number(r.totalMinor) !== snapshot.totalMinor || r.currency !== snapshot.settings.currency) throw Error("Revise novamente o criativo e aprove explicitamente a verba desta versão.");
}
