/** The campaign the owner writes in the panel, and the requests TikTok needs to create it (pure code). */
export type CampaignKind = "whatsapp" | "site" | "form";
export const kindInfo: Record<CampaignKind, { label: string; hint: string }> = {
  whatsapp: { label: "Conversas no WhatsApp", hint: "Quem toca no anúncio abre uma conversa com o seu número." },
  site: { label: "Visitas e vendas no site", hint: "Leva as pessoas para a sua loja ou página." },
  form: { label: "Formulário de contato", hint: "A pessoa deixa nome e telefone sem sair do TikTok." },
};
export const siteGoals = { visit: "Visitas que abrem a página", click: "Mais cliques", convert: "Compras ou cadastros no site" } as const;
export const ageLabels = { AGE_18_24: "18 a 24", AGE_25_34: "25 a 34", AGE_35_44: "35 a 44", AGE_45_54: "45 a 54", AGE_55_100: "55 ou mais" } as const;
export const genderLabels = { GENDER_UNLIMITED: "Todos", GENDER_FEMALE: "Mulheres", GENDER_MALE: "Homens" } as const;
export const minDaily = 50;
export type Place = { id: string; name: string };
export type PlanMedia = { kind: "library"; id: string; name: string } | { kind: "post"; id: string; name: string; cover: string | null };
export type CampaignPlan = {
  kind: CampaignKind; name: string; daily: number; days: number; /** Nobody chosen means everyone from 18. */ ages: (keyof typeof ageLabels)[]; gender: keyof typeof genderLabels; /** Nowhere chosen means the whole country. */ places: Place[];
  url: string; siteGoal: keyof typeof siteGoals; pixelId: string; pixelEvent: string; whatsappId: string; formId: string;
  identityId: string; media: PlanMedia[]; texts: string[]; comments: boolean; /** Ads made from library videos also show in the profile. */ showInProfile: boolean;
};
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}, list = (v: unknown) => Array.isArray(v) ? v : [];
export const cleanLine = (v: unknown, max = 200) => (typeof v === "string" ? v : "").replace(/[\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
/** TikTok refuses emojis in names and ad texts. */
export const noEmoji = (v: string) => v.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\ufe0f\u20e3]/gu, "").replace(/\s+/g, " ").trim();
const digits = (v: unknown) => /^\d{1,25}$/.test(String(v ?? "")) ? String(v) : "", uuid = (v: unknown) => /^[0-9a-f-]{36}$/i.test(String(v ?? "")) ? String(v) : "", oneOf = <T extends object>(o: T, v: unknown, other: keyof T) => (Object.keys(o) as (keyof T)[]).find(k => k === v) ?? other;
export function normalizePlan(raw: unknown): CampaignPlan {
  const p = rec(raw), daily = Math.round(Number(p.daily) * 100) / 100, seen = new Set<string>(); let url = "";
  try { const u = new URL(cleanLine(p.url, 2000)); if (u.protocol === "https:" && !u.username) url = u.toString(); } catch { /* left empty: the check explains */ }
  return {
    kind: oneOf(kindInfo, p.kind, "whatsapp"), name: noEmoji(cleanLine(p.name, 120)), daily: daily > 0 ? Math.min(daily, 100000) : 0, days: [0, 7, 15, 30, 60, 90].includes(Number(p.days)) ? Number(p.days) : 0,
    ages: (Object.keys(ageLabels) as (keyof typeof ageLabels)[]).filter(a => list(p.ages).includes(a)), gender: oneOf(genderLabels, p.gender, "GENDER_UNLIMITED"),
    places: list(p.places).map(rec).map(x => ({ id: digits(x.id), name: cleanLine(x.name, 120) })).filter(x => x.id && !seen.has(`p${x.id}`) && seen.add(`p${x.id}`)).slice(0, 100),
    url, siteGoal: oneOf(siteGoals, p.siteGoal, "visit"), pixelId: digits(p.pixelId), pixelEvent: /^[A-Z_0-9]{2,60}$/.test(String(p.pixelEvent)) ? String(p.pixelEvent) : "", whatsappId: uuid(p.whatsappId), formId: digits(p.formId),
    identityId: /^[\w-]{3,80}$/.test(String(p.identityId ?? "")) ? String(p.identityId) : "",
    media: list(p.media).map(rec).flatMap((m): PlanMedia[] => { const library = m.kind === "library", id = library ? uuid(m.id) : m.kind === "post" ? digits(m.id) : ""; if (!id || seen.has(`m${id}`)) return []; seen.add(`m${id}`); const name = cleanLine(m.name, 120); return [library ? { kind: "library", id, name } : { kind: "post", id, name, cover: /^https:\/\//.test(String(m.cover)) ? String(m.cover).slice(0, 1000) : null }]; }).slice(0, 10),
    texts: list(p.texts).map(t => noEmoji(cleanLine(t, 300))).filter(t => t && !seen.has(`t${t}`) && seen.add(`t${t}`)).slice(0, 5), comments: p.comments !== false, showInProfile: p.showInProfile === true,
  };
}
export function planProblems(p: CampaignPlan): string[] {
  const out: string[] = [];
  if (p.name.length < 3) out.push("Dê um nome à campanha.");
  if (p.daily < minDaily) out.push(`O TikTok exige pelo menos R$ ${minDaily} por dia.`);
  if (p.kind === "whatsapp" && !p.whatsappId) out.push("Escolha o número de WhatsApp que vai atender.");
  if (p.kind === "site" && !p.url) out.push("Informe o endereço do site, começando com https://.");
  if (p.kind === "site" && p.siteGoal === "convert" && (!p.pixelId || !p.pixelEvent)) out.push("Para buscar compras ou cadastros, escolha o Pixel do TikTok e o que ele deve contar.");
  if (p.kind === "form" && !p.formId) out.push("Escolha um formulário publicado no TikTok.");
  if (!p.identityId) out.push("Escolha o perfil do TikTok que assina o anúncio.");
  if (!p.media.length) out.push("Escolha pelo menos um vídeo.");
  if (p.media.some(m => m.kind === "library") && !p.texts.length) out.push("Escreva pelo menos um texto para os vídeos da biblioteca.");
  if (p.texts.some(t => t.length > 100)) out.push("Cada texto pode ter até 100 letras.");
  return out;
}
/** With an end date TikTok stops by itself; without one it runs until somebody pauses. A day may reach 125% of the amount, a week never passes seven days of it. */
export const planTotal = (p: Pick<CampaignPlan, "daily" | "days">) => p.days ? p.daily * p.days : null;
export const stampOf = (id: string) => id.replace(/-/g, "").slice(0, 8);
export const tiktokName = (p: Pick<CampaignPlan, "name">, id: string) => `${p.name} · ${stampOf(id)}`;
const utc = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

export const campaignBody = (p: CampaignPlan, id: string) => ({ campaign_name: tiktokName(p, id), objective_type: p.kind === "site" ? "WEB_CONVERSIONS" : "LEAD_GENERATION", ...(p.kind === "site" ? { sales_destination: "WEBSITE" } : {}), budget_optimize_on: true, budget_mode: "BUDGET_MODE_DYNAMIC_DAILY_BUDGET", budget: p.daily,
  // Born paused: it is turned on only after the group and the ad exist.
  operation_status: "DISABLE" });
export function groupBody(p: CampaignPlan, x: { campaignId: string; start: Date; country: string; phone: string }) {
  const targeted = p.ages.length > 0 || p.gender !== "GENDER_UNLIMITED";
  const goal = p.kind === "whatsapp" ? { promotion_type: "LEAD_GEN_CLICK_TO_SOCIAL_MEDIA_APP_MESSAGE", messaging_app_type: "WHATSAPP", phone_info: { phone_number: x.phone.replace(/^55/, ""), phone_region_code: "BR", phone_region_calling_code: "+55" }, optimization_goal: "CLICK", billing_event: "CPC" }
    : p.kind === "form" ? { promotion_type: "LEAD_GENERATION", promotion_target_type: "INSTANT_PAGE", optimization_goal: "LEAD_GENERATION", billing_event: "OCPM" }
    : { promotion_type: "WEBSITE", ...(p.siteGoal === "click" ? { optimization_goal: "CLICK", billing_event: "CPC" } : p.siteGoal === "visit" ? { optimization_goal: "TRAFFIC_LANDING_PAGE_VIEW", billing_event: "OCPM" } : { optimization_goal: "CONVERT", billing_event: "OCPM", pixel_id: p.pixelId, optimization_event: p.pixelEvent }) };
  return { campaign_id: x.campaignId, adgroup_name: p.name.slice(0, 100), ...goal, bid_type: "BID_TYPE_NO_BID", placement_type: "PLACEMENT_TYPE_NORMAL", placements: ["PLACEMENT_TIKTOK"], comment_disabled: !p.comments,
    // Chosen ages and gender are obeyed; without them TikTok looks for the best audience, always adults.
    targeting_optimization_mode: targeted ? "MANUAL" : "AUTOMATIC",
    targeting_spec: { location_ids: p.places.length ? p.places.map(l => l.id) : [x.country], ...(targeted ? { age_groups: p.ages.length ? p.ages : Object.keys(ageLabels), gender: p.gender } : { spc_audience_age: "OVER_EIGHTEEN" }) },
    ...(p.days ? { schedule_type: "SCHEDULE_START_END", schedule_end_time: utc(new Date(x.start.getTime() + p.days * 86400000)) } : { schedule_type: "SCHEDULE_FROM_NOW" }), schedule_start_time: utc(x.start), operation_status: "ENABLE" };
}
export type ReadyMedia = { kind: "library"; videoId: string; cover: string } | { kind: "post"; id: string; photo: boolean };
export function adBody(p: CampaignPlan, x: { groupId: string; identity: { id: string; type: string; bcId: string | null }; cta: string; media: ReadyMedia[] }) {
  const who = { identity_type: x.identity.type, identity_id: x.identity.id, ...(x.identity.type === "BC_AUTH_TT" && x.identity.bcId ? { identity_authorized_bc_id: x.identity.bcId } : {}) };
  return { adgroup_id: x.groupId, ad_name: p.name.slice(0, 100), operation_status: "ENABLE",
    creative_list: x.media.map(m => ({ creative_info: m.kind === "post" ? { ad_format: m.photo ? "CAROUSEL_ADS" : "SINGLE_VIDEO", tiktok_item_id: m.id, ...who } : { ad_format: "SINGLE_VIDEO", video_info: { video_id: m.videoId }, image_info: [{ web_uri: m.cover }], ...who, dark_post_status: p.showInProfile ? "OFF" : "ON" } })),
    ...(x.media.some(m => m.kind === "library") ? { ad_text_list: p.texts.map(ad_text => ({ ad_text })) } : {}),
    ...(p.kind === "site" ? { landing_page_url_list: [{ landing_page_url: p.url }] } : p.kind === "form" ? { page_list: [{ page_id: p.formId }] } : {}), ad_configuration: { call_to_action_id: x.cta } };
}
