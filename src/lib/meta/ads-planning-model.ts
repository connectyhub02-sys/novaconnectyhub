/**
 * Planning tools of the Ads Manager, pure rules shared by the server and the panel: forecast from the account's own
 * history, reusable audiences, budget increases on strong dates, spend limits per ad set and changes made at Meta.
 */
import type { ManagerMetrics } from "./ads-manager-model";
import { placementTargeting, type Placements } from "./placements";
import { cleanGeoItems, describeGeo, parseZips, type GeoItem } from "./geo-targets";

const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const fail = (m: string): never => { throw Error(m); };

/* ---------- Forecast ---------- */
export type Outcome = "linkClicks" | "purchases" | "leads" | "conversations" | "thruplays";
export const outcomeLabels: Record<Outcome, [string, string]> = { linkClicks: ["clique no link", "cliques no link"], purchases: ["compra", "compras"], leads: ["cadastro", "cadastros"], conversations: ["conversa", "conversas"], thruplays: ["visualização do vídeo", "visualizações do vídeo"] };
/** What the goal is measured by, or null when the panel cannot count it (reach, calls, cart). */
export function outcomeOf(goal: string, pixelEvent?: string | null): Outcome | null {
  if (goal === "LANDING_PAGE_VIEWS" || goal === "LINK_CLICKS") return "linkClicks";
  if (goal === "VALUE") return "purchases";
  if (goal === "OFFSITE_CONVERSIONS") return pixelEvent === "PURCHASE" ? "purchases" : pixelEvent === "LEAD" ? "leads" : null;
  if (goal === "LEAD_GENERATION" || goal === "QUALITY_LEAD") return "leads";
  if (goal === "CONVERSATIONS") return "conversations";
  if (goal === "THRUPLAY") return "thruplays";
  return null;
}
export type ForecastHistory = { cpm: number | null; outcome: Outcome | null; costPerResult: number | null; results: number };
export const MIN_FORECAST_RESULTS = 5;
/** The last 30 days of the account: CPM of everything, and cost per result only of ad sets with the same objective and goal. */
export function forecastHistory(rows: { objective: string; goal: string; metrics: ManagerMetrics }[], objective: string, goal: string, pixelEvent?: string | null): ForecastHistory {
  const spend = rows.reduce((n, r) => n + r.metrics.spend, 0), impressions = rows.reduce((n, r) => n + r.metrics.impressions, 0);
  const outcome = outcomeOf(goal, pixelEvent), same = rows.filter(r => r.objective === objective && r.goal === goal);
  const results = outcome ? same.reduce((n, r) => n + r.metrics[outcome], 0) : 0, cost = same.reduce((n, r) => n + r.metrics.spend, 0);
  return { cpm: impressions >= 1000 && spend > 0 ? spend / impressions * 1000 : null, outcome, results, costPerResult: outcome && results >= MIN_FORECAST_RESULTS && cost > 0 ? cost / results : null };
}
export function forecastDay(h: ForecastHistory, daily: number) {
  return { impressions: h.cpm && daily > 0 ? Math.round(daily / h.cpm * 1000) : null, results: h.costPerResult && daily > 0 ? daily / h.costPerResult : null };
}
export type AudienceSize = { lower: number; upper: number } | null;
/** Meta answers -1 when it cannot estimate. */
export function audienceSize(raw: unknown): AudienceSize {
  const root = rec(raw), r = root.data === undefined ? root : rec(Array.isArray(root.data) ? root.data[0] : root.data), lower = Number(r.users_lower_bound), upper = Number(r.users_upper_bound);
  return Number.isFinite(lower) && Number.isFinite(upper) && lower >= 0 && upper > 0 ? { lower, upper } : null;
}

/* ---------- Reusable audiences ---------- */
export type AudiencePreset = {
  audience: { where: "country" | "places"; geo: GeoItem[]; ageMin: number; ageMax: number; gender: "all" | "1" | "2"; interests: { id: string; name: string }[]; include: string[]; exclude: string[]; advantage: boolean;
    placements: { automatic: boolean; positions: Record<string, string[]>; devices: "all" | "mobile" | "desktop"; os: "all" | "android" | "ios" } };
};
const list = (v: unknown) => Array.isArray(v) ? v : [];
const metaIds = (v: unknown) => [...new Set(list(v).map(String).filter(x => /^\d{1,30}$/.test(x)))].slice(0, 50);
export function parsePreset(raw: unknown): AudiencePreset {
  const r = rec(raw), a = rec(r.audience), p = rec(a.placements);
  const ageMin = Number(a.ageMin ?? 18), ageMax = Number(a.ageMax ?? 65);
  if (!Number.isInteger(ageMin) || !Number.isInteger(ageMax) || ageMin < 18 || ageMax > 65 || ageMin > ageMax) fail("Idade de 18 a 65 anos.");
  // Audiences saved before the map kept cities (25 km each) and a text of CEPs, which replaced the cities.
  const oldZips = parseZips(String(a.zips ?? "").slice(0, 2000)).areas.map(key => ({ kind: "zip", key }));
  const old = oldZips.length ? oldZips : r.where === "cities" ? list(r.cities).map(c => ({ ...rec(c), kind: "city", radiusKm: 25 })) : [];
  const geo = cleanGeoItems(a.geo ?? old), where = a.where === "places" || (a.where === undefined && (r.where === "cities" || oldZips.length > 0)) ? "places" : "country";
  if (where === "places" && !geo.some(g => !g.exclude)) fail("Escolha pelo menos um lugar antes de salvar.");
  const placements = { automatic: p.automatic !== false, positions: Object.fromEntries(["facebook", "instagram", "messenger", "audience_network"].map(k => [k, list(rec(p.positions)[k]).map(String).filter(x => /^[a-z_]{2,40}$/.test(x)).slice(0, 20)])),
    devices: (["mobile", "desktop"].includes(String(p.devices)) ? p.devices : "all") as "all", os: (["android", "ios"].includes(String(p.os)) ? p.os : "all") as "all" };
  if (!placements.automatic) placementTargeting(placements as Placements, fail);
  return { audience: { where, geo: where === "places" ? geo : [], ageMin, ageMax, gender: a.gender === "1" || a.gender === "2" ? a.gender : "all", advantage: a.advantage !== false, placements,
      interests: list(a.interests).map(rec).filter(i => /^\d{1,30}$/.test(String(i.id))).slice(0, 25).map(i => ({ id: String(i.id), name: String(i.name ?? "").slice(0, 120) })),
      include: metaIds(a.include), exclude: metaIds(a.exclude) } };
}
export function presetSummary(p: AudiencePreset) {
  const a = p.audience;
  return [a.where === "places" ? describeGeo(a.geo, false, 3) : "Brasil",
    `${a.ageMin} a ${a.ageMax}${a.ageMax === 65 ? "+" : ""} anos`, a.gender === "1" ? "homens" : a.gender === "2" ? "mulheres" : "", a.interests.length ? `${a.interests.length} interesse(s)` : "",
    a.include.length ? `${a.include.length} público(s) incluído(s)` : "", a.exclude.length ? `${a.exclude.length} excluído(s)` : ""].filter(Boolean).join(" · ");
}

/* ---------- Budget increase on strong dates (Meta's "Programação de orçamento") ---------- */
const HOUR = 3600000, QUARTER = 900000;
export type BoostPlan = { addMinor: number; totalMinor: number; start: number; end: number };
/**
 * Meta adds `budget_value` to the daily budget during the period. Rules it documents: daily budget only, at least 3 hours,
 * up to 8x the daily budget. The 10% floor is ours: with it, a value read in the wrong unit would pass 8x and be refused.
 */
export function boostPlan(input: { dailyMinor: number; percent: unknown; start: unknown; end: unknown; capMinor: number }, now = Date.now()): BoostPlan {
  const percent = Number(input.percent), start = Date.parse(String(input.start)), end = Date.parse(String(input.end));
  if (!(input.dailyMinor > 0)) fail("O aumento por data vale só para orçamento diário.");
  if (!Number.isInteger(percent) || percent < 10 || percent > 700) fail("Escolha um aumento de 10% a 700%.");
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < now + QUARTER) fail("Escolha um início pelo menos 15 minutos à frente.");
  if (start % QUARTER || end % QUARTER) fail("Use horários de 15 em 15 minutos (ex.: 08:00, 08:15).");
  if (end - start < 3 * HOUR) fail("O período precisa ter pelo menos 3 horas.");
  if (end - start > 30 * 24 * HOUR || start > now + 365 * 24 * HOUR) fail("Use períodos de até 30 dias, nos próximos 12 meses.");
  const addMinor = Math.round(input.dailyMinor * percent / 100), totalMinor = input.dailyMinor + addMinor;
  if (totalMinor > input.capMinor) fail(`O total por dia passa do teto do painel (R$ ${(input.capMinor / 100).toLocaleString("pt-BR")}).`);
  return { addMinor, totalMinor, start: start / 1000, end: end / 1000 };
}

/* ---------- Minimum and maximum spend of an ad set under a campaign budget ---------- */
/** Meta's value for "no cap" and anything beyond it. */
export const NO_SPEND_CAP = 922337203685478;
export function spendTarget(v: unknown) { const n = Number(v); return Number.isFinite(n) && n > 0 && n < NO_SPEND_CAP ? n / 100 : null; }
export function spendLimitFields(budget: { dailyMinor: number; lifetimeMinor: number }, min: number | null, max: number | null, clear = false): Record<string, string> {
  const base = budget.dailyMinor || budget.lifetimeMinor, kind = budget.dailyMinor ? "daily" : "lifetime";
  if (!base) fail("O gasto mínimo e máximo por conjunto vale quando a verba está na campanha.");
  const minor = (v: number | null) => { if (v === null) return null; if (!Number.isFinite(v) || v < 1 || Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) fail("Use valores a partir de R$ 1, com até duas casas decimais."); return Math.round(v * 100); };
  const low = minor(min), high = minor(max);
  if (low !== null && low > base) fail("O gasto mínimo não pode passar da verba da campanha.");
  if (low !== null && high !== null && low > high) fail("O gasto mínimo não pode ser maior que o máximo.");
  return { ...(low !== null || clear ? { [`${kind}_min_spend_target`]: String(low ?? 0) } : {}), ...(high !== null || clear ? { [`${kind}_spend_cap`]: String(high ?? NO_SPEND_CAP) } : {}) };
}

/* ---------- Minimum return ---------- */
export const MIN_ROAS = "LOWEST_COST_WITH_MIN_ROAS";
/** Meta expects the return multiplied by 10,000 (1.5 = 15000). */
export function roasFloor(v: unknown) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0.01 || n > 1000) fail("Informe o retorno mínimo entre 0,01 e 1.000 (ex.: 2 = R$ 2 em vendas para cada R$ 1).");
  return Math.round(n * 10000);
}
export function readRoasFloor(constraints: unknown) { const n = Number(rec(constraints).roas_average_floor); return Number.isFinite(n) && n > 0 ? n / 10000 : null; }

/* ---------- Changes made directly at Meta ---------- */
const activityLabels: Record<string, string> = {
  create_campaign_group: "Campanha criada", create_campaign_legacy: "Campanha criada", update_campaign_name: "Campanha renomeada", update_campaign_run_status: "Situação da campanha alterada", update_campaign_budget: "Orçamento da campanha alterado",
  update_campaign_group_spend_cap: "Limite de gasto da campanha alterado", campaign_ended: "Campanha terminou", update_campaign_group_high_demand_periods: "Aumento de orçamento por data na campanha", update_campaign_high_demand_periods: "Aumento de orçamento por data no conjunto",
  create_ad_set: "Conjunto criado", update_ad_set_name: "Conjunto renomeado", update_ad_set_run_status: "Situação do conjunto alterada", update_ad_set_budget: "Orçamento do conjunto alterado", update_ad_set_duration: "Datas do conjunto alteradas", update_campaign_schedule: "Datas alteradas",
  update_ad_set_target_spec: "Público do conjunto alterado", update_ad_set_optimization_goal: "Meta do conjunto alterada", update_ad_set_bidding: "Lance do conjunto alterado", update_ad_set_bid_strategy: "Estratégia de lance alterada", update_ad_set_spend_cap: "Gasto máximo do conjunto alterado",
  update_ad_set_min_spend_target: "Gasto mínimo do conjunto alterado", update_ad_set_learning_stage_status: "Fase de aprendizado mudou", di_ad_set_learning_stage_exit: "Conjunto saiu do aprendizado", create_ad: "Anúncio criado", update_ad_creative: "Anúncio editado", edit_and_update_ad_creative: "Anúncio editado",
  update_ad_run_status: "Situação do anúncio alterada", update_ad_run_status_to_be_set_after_review: "Situação do anúncio após a análise", update_ad_friendly_name: "Anúncio renomeado", ad_review_approved: "Anúncio aprovado pela Meta", ad_review_declined: "Anúncio reprovado pela Meta", first_delivery_event: "Anúncio começou a aparecer",
  create_audience: "Público criado", update_audience: "Público alterado", delete_audience: "Público apagado", share_audience: "Público compartilhado", ad_account_update_spend_limit: "Limite de gasto da conta alterado", ad_account_reset_spend_limit: "Limite de gasto da conta zerado", ad_account_remove_spend_limit: "Limite de gasto da conta retirado",
  ad_account_update_status: "Situação da conta alterada", ad_account_add_user_to_role: "Pessoa adicionada à conta", ad_account_remove_user_from_role: "Pessoa retirada da conta", ad_account_billing_charge: "Cobrança da Meta", ad_account_billing_charge_failed: "Cobrança da Meta falhou", ad_account_billing_decline: "Pagamento recusado",
  ad_account_billing_refund: "Reembolso da Meta", add_funding_source: "Forma de pagamento adicionada", remove_funding_source: "Forma de pagamento retirada", account_spending_limit_reached: "Limite de gasto da conta atingido", campaign_spending_limit_reached: "Limite de gasto da campanha atingido", lifetime_budget_spent: "Verba total gasta",
};
const statusWord: Record<string, string> = { active: "ativo", paused: "pausado", inactive: "desativado", archived: "arquivado", deleted: "excluído", "pending review": "em análise", "pending process": "em processamento" };
export type ActivityEntry = { id: string; at: string; actor: string; title: string; detail: string | null; itemId: string | null; uncertain: false };
/** One change of Meta's own log; changes sent by our app are skipped because the panel's list already has them. */
export function activityEntry(raw: unknown, appId: string, index = 0): ActivityEntry | null {
  const r = rec(raw), type = String(r.event_type ?? ""), at = Date.parse(String(r.event_time ?? ""));
  if (!type || type === "unknown" || !Number.isFinite(at) || (appId && String(r.application_id ?? "") === appId)) return null;
  let extra: Record<string, unknown> = {};
  try { extra = rec(typeof r.extra_data === "string" ? JSON.parse(r.extra_data) : r.extra_data); } catch { /* no detail */ }
  const show = (v: unknown) => {
    if (extra.type === "payment_amount" && Number.isFinite(Number(v)) && v !== "" && v !== null) {
      try { return (Number(v) / 100).toLocaleString("pt-BR", { style: "currency", currency: typeof extra.currency === "string" ? extra.currency : "BRL" }); } catch { return null; }
    }
    return typeof v === "string" && v.trim() && v.length <= 80 ? statusWord[v.trim().toLowerCase()] ?? v.trim() : null;
  };
  const before = show(extra.old_value), after = show(extra.new_value), name = typeof r.object_name === "string" ? r.object_name.trim() : "";
  const itemId = /^\d{5,30}$/.test(String(r.object_id ?? "")) ? String(r.object_id) : null;
  return { id: `${at}:${type}:${itemId ?? ""}:${index}`, at: new Date(at).toISOString(), title: activityLabels[type] ?? (typeof r.translated_event_type === "string" && r.translated_event_type ? r.translated_event_type : type.replace(/_/g, " ")),
    actor: typeof r.actor_name === "string" && r.actor_name ? r.actor_name : "Meta", detail: [name ? `"${name}"` : "", before && after ? `${before} → ${after}` : after ?? ""].filter(Boolean).join(" · ") || null, itemId, uncertain: false };
}

/* ---------- Audiences from videos and forms ---------- */
export const videoEvents = { video_watched: "Assistiu pelo menos 3 segundos", video_view_10s: "Assistiu pelo menos 10 segundos", video_view_15s: "Assistiu pelo menos 15 segundos", video_view_25_percent: "Assistiu 25% do vídeo",
  video_view_50_percent: "Assistiu metade do vídeo", video_view_75_percent: "Assistiu 75% do vídeo", video_completed: "Assistiu até o fim (95%)" } as const;
export const formEvents = { lead_generation_dropoff: "Abriu e não enviou", lead_generation_opened: "Abriu o formulário (enviou ou não)", lead_generation_submitted: "Enviou o formulário" } as const;
export function videoRule(ids: unknown, event: unknown) {
  const videos = metaIds(ids).filter(i => i.length >= 5);
  if (!videos.length) fail("Escolha pelo menos um vídeo.");
  if (!Object.hasOwn(videoEvents, String(event))) fail("Escolha quanto do vídeo a pessoa assistiu.");
  return videos.map(object_id => ({ object_id, event_name: String(event) }));
}
export function formRule(ids: unknown, event: unknown, days: unknown, instagram: boolean) {
  const forms = metaIds(ids).filter(i => i.length >= 5), keep = Math.max(1, Math.min(90, Math.round(Number(days) || 90)));
  if (!forms.length) fail("Escolha pelo menos um formulário.");
  if (!Object.hasOwn(formEvents, String(event))) fail("Escolha o que a pessoa fez no formulário.");
  return { inclusions: { operator: "or", rules: [{ event_sources: forms.flatMap(id => [{ id, type: "lead" }, ...(instagram ? [{ id, type: "ig_lead_generation" }] : [])]), retention_seconds: keep * 86400,
    filter: { operator: "and", filters: [{ field: "event", operator: "eq", value: String(event) }] } }] } };
}
