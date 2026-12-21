/**
 * Ads Manager table (Campaigns, Ad sets, Ads) as Meta shows it: pure rules shared by the server and the panel.
 */
export type ManagerLevel = "campaign" | "adset" | "ad";
export type Breakdown = "none" | "age" | "gender" | "age_gender" | "placement" | "device" | "region" | "day";
export const breakdownLabels: Record<Breakdown, string> = {
  none: "Sem detalhamento", age: "Idade", gender: "Gênero", age_gender: "Idade e gênero", placement: "Posicionamento", device: "Aparelho", region: "Região", day: "Dia",
};
/** Meta `breakdowns` (or time_increment for days) per detail. */
export const breakdownParams: Record<Breakdown, Record<string, string>> = {
  none: {}, age: { breakdowns: "age" }, gender: { breakdowns: "gender" }, age_gender: { breakdowns: "age,gender" },
  placement: { breakdowns: "publisher_platform,platform_position" }, device: { breakdowns: "impression_device" }, region: { breakdowns: "region" }, day: { time_increment: "1" },
};
export const insightFields = "spend,impressions,reach,frequency,clicks,inline_link_clicks,actions,action_values,video_thruplay_watched_actions";

export type ManagerMetrics = {
  spend: number; impressions: number; reach: number; frequency: number; clicks: number; linkClicks: number;
  leads: number; purchases: number; purchaseValue: number; conversations: number; thruplays: number;
  ctr: number | null; cpc: number | null; cpm: number | null; roas: number | null;
};
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
function action(list: unknown, types: string[]) {
  const rows = (Array.isArray(list) ? list : []).map(rec);
  // Meta repeats the same conversion under several names: take the first available, never the sum.
  for (const t of types) { const row = rows.find(r => r.action_type === t); if (row) return num(row.value); }
  return 0;
}
const purchases = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"];
export function managerMetrics(raw: unknown): ManagerMetrics {
  const r = rec(raw);
  return ratios({ spend: num(r.spend), impressions: num(r.impressions), reach: num(r.reach), frequency: num(r.frequency), clicks: num(r.clicks), linkClicks: num(r.inline_link_clicks),
    leads: action(r.actions, ["lead", "omni_lead", "offsite_conversion.fb_pixel_lead"]), purchases: action(r.actions, purchases), purchaseValue: action(r.action_values, purchases),
    conversations: action(r.actions, ["onsite_conversion.messaging_conversation_started_7d"]), thruplays: action(r.video_thruplay_watched_actions, ["video_view"]) });
}
function ratios(m: Omit<ManagerMetrics, "ctr" | "cpc" | "cpm" | "roas">): ManagerMetrics {
  return { ...m, ctr: m.impressions ? m.clicks / m.impressions * 100 : null, cpc: m.clicks ? m.spend / m.clicks : null,
    cpm: m.impressions ? m.spend / m.impressions * 1000 : null, roas: m.spend && m.purchaseValue ? m.purchaseValue / m.spend : null };
}
/** Attribution windows compared side by side, as Meta's "Comparar janelas de atribuição". */
export const attributionWindows = ["1d_click", "7d_click", "28d_click", "1d_view"] as const;
export type AttributionWindow = typeof attributionWindows[number];
export const windowLabels: Record<AttributionWindow, string> = { "1d_click": "1 dia após clique", "7d_click": "7 dias após clique", "28d_click": "28 dias após clique", "1d_view": "1 dia após visualização" };
/** The conversions of one window: Meta repeats each action with one key per requested window. */
export function windowMetrics(raw: unknown, window: AttributionWindow): ManagerMetrics {
  const r = rec(raw), pick = (list: unknown) => (Array.isArray(list) ? list : []).map(rec).map(a => ({ ...a, value: num(a[window]) }));
  return managerMetrics({ ...r, actions: pick(r.actions), action_values: pick(r.action_values) });
}
/** Reach cannot be summed across rows (people overlap): the total keeps the largest, as a lower bound. */
export function sumManager(rows: ManagerMetrics[]): ManagerMetrics {
  const s = rows.reduce((a, r) => ({ spend: a.spend + r.spend, impressions: a.impressions + r.impressions, reach: Math.max(a.reach, r.reach), frequency: 0, clicks: a.clicks + r.clicks,
    linkClicks: a.linkClicks + r.linkClicks, leads: a.leads + r.leads, purchases: a.purchases + r.purchases, purchaseValue: a.purchaseValue + r.purchaseValue,
    conversations: a.conversations + r.conversations, thruplays: a.thruplays + r.thruplays }),
  { spend: 0, impressions: 0, reach: 0, frequency: 0, clicks: 0, linkClicks: 0, leads: 0, purchases: 0, purchaseValue: 0, conversations: 0, thruplays: 0 });
  return ratios({ ...s, frequency: s.reach ? s.impressions / s.reach : 0 });
}
/** The result of an objective, as the Ads Manager "Results" column. */
export function resultOf(m: ManagerMetrics | null, goal: string | null): { value: number; label: string } | null {
  if (!m) return null;
  const g = String(goal ?? "");
  if (/LEAD/.test(g)) return { value: m.leads, label: "Leads" };
  if (/SALES|PURCHASE|OFFSITE_CONVERSIONS|VALUE/.test(g)) return { value: m.purchases, label: "Compras" };
  if (/CONVERSATIONS|ENGAGEMENT/.test(g) && m.conversations) return { value: m.conversations, label: "Conversas" };
  if (/AWARENESS|REACH/.test(g)) return { value: m.reach, label: "Alcance" };
  if (/THRUPLAY|VIDEO/.test(g)) return { value: m.thruplays, label: "ThruPlays" };
  return { value: m.linkClicks || m.clicks, label: "Cliques no link" };
}
/** The period right before, with the same number of days, to compare. */
export function previousPeriod(since: string, until: string) {
  const day = 86400000, start = Date.parse(since), end = Date.parse(until), length = Math.round((end - start) / day) + 1;
  const prevUntil = new Date(start - day).toISOString().slice(0, 10), prevSince = new Date(start - length * day).toISOString().slice(0, 10);
  return { since: prevSince, until: prevUntil };
}
/** Plain reasons Meta gives for a rejected or limited ad. */
export function reviewMessages(ad: Record<string, unknown>): string[] {
  const out: string[] = [];
  const feedback = rec(ad.ad_review_feedback);
  for (const group of Object.values(feedback)) for (const [k, v] of Object.entries(rec(group))) out.push(typeof v === "string" && v ? v : k.replace(/_/g, " "));
  for (const i of (Array.isArray(ad.issues_info) ? ad.issues_info : []).map(rec)) {
    const text = [i.error_summary, i.error_message].filter(x => typeof x === "string" && x).join(": ");
    if (text) out.push(text);
  }
  return [...new Set(out)].slice(0, 6);
}
export const statusLabels: Record<string, string> = {
  ACTIVE: "Ativo", PAUSED: "Pausado", CAMPAIGN_PAUSED: "Campanha pausada", ADSET_PAUSED: "Conjunto pausado", ARCHIVED: "Arquivado", DELETED: "Excluído",
  PENDING_REVIEW: "Em análise", IN_PROCESS: "Processando", DISAPPROVED: "Reprovado", WITH_ISSUES: "Com problemas", PREAPPROVED: "Pré-aprovado",
  PENDING_BILLING_INFO: "Aguardando pagamento", COMPLETED: "Concluído", NOT_DELIVERING: "Sem veiculação",
};
/** Label of a breakdown row ("25-34 · Mulheres", "Instagram · Stories"...). */
export function breakdownKey(row: Record<string, unknown>, b: Breakdown): string {
  const gender: Record<string, string> = { male: "Homens", female: "Mulheres", unknown: "Não informado" };
  const platform: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", messenger: "Messenger", audience_network: "Audience Network", threads: "Threads" };
  const position: Record<string, string> = { feed: "Feed", story: "Stories", reels: "Reels", facebook_reels: "Reels", instagram_reels: "Reels", marketplace: "Marketplace", video_feeds: "Feeds de vídeo",
    instagram_explore: "Explorar", instagram_explore_grid_home: "Explorar (início)", search: "Pesquisa", instream_video: "Vídeos in-stream", an_classic: "Nativo/banner", rewarded_video: "Vídeo com premiação",
    profile_feed: "Feed do perfil", right_hand_column: "Coluna da direita", messenger_inbox: "Caixa de entrada", instagram_profile_reels: "Reels do perfil", ig_search: "Pesquisa" };
  const device: Record<string, string> = { iphone: "iPhone", ipad: "iPad", android_smartphone: "Celular Android", android_tablet: "Tablet Android", desktop: "Computador", ipod: "iPod", other: "Outros" };
  switch (b) {
    case "age": return String(row.age ?? "—");
    case "gender": return gender[String(row.gender)] ?? String(row.gender ?? "—");
    case "age_gender": return `${row.age ?? "—"} · ${gender[String(row.gender)] ?? String(row.gender ?? "—")}`;
    case "placement": return `${platform[String(row.publisher_platform)] ?? String(row.publisher_platform ?? "—")} · ${position[String(row.platform_position)] ?? String(row.platform_position ?? "").replace(/_/g, " ")}`;
    case "device": return device[String(row.impression_device)] ?? String(row.impression_device ?? "—");
    case "region": return String(row.region ?? "—");
    case "day": return String(row.date_start ?? "—");
    default: return "Total";
  }
}
/** CSV with ";" (Excel in Portuguese opens it in columns), quoting every field. */
export function toCsv(head: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "\uFEFF" + [head, ...rows].map(r => r.map(cell).join(";")).join("\r\n");
}

/** Learning phase of an ad set, as Meta's `learning_stage_info.status`. */
export type Learning = { status: "LEARNING" | "SUCCESS" | "FAIL"; conversions: number | null; threshold: number | null };
export function learningOf(raw: unknown): Learning | null {
  const r = rec(raw), status = String(r.status ?? "");
  if (status !== "LEARNING" && status !== "SUCCESS" && status !== "FAIL") return null;
  const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? x : null; };
  return { status, conversions: n(r.conversions), threshold: n(r.dynamic_lp_conversions_threshold) };
}
/** The "Delivery" column of the Ads Manager: Meta's words and colors (green active, blue learning, amber limited...). */
export type DeliveryTone = "active" | "learning" | "limited" | "review" | "error" | "off" | "done";
export function delivery(effectiveStatus: string, learning: Learning | null): { label: string; tone: DeliveryTone; hint?: string } {
  const s = effectiveStatus;
  if (s === "ACTIVE" && learning?.status === "LEARNING")
    return { label: "Em aprendizado", tone: "learning", hint: `A Meta ainda está aprendendo quem responde ao anúncio${learning.conversions != null ? ` (${learning.conversions}${learning.threshold ? ` de ${learning.threshold}` : ""} resultados desde a última mudança importante)` : ""}. Evite mudar verba ou público agora: isso recomeça o aprendizado.` };
  if (s === "ACTIVE" && learning?.status === "FAIL")
    return { label: "Aprendizado limitado", tone: "limited", hint: "O conjunto não gera resultados suficientes para a Meta terminar o aprendizado. Junte conjuntos parecidos, aumente a verba ou amplie o público." };
  if (s === "ACTIVE") return { label: "Ativo", tone: "active" };
  if (["DISAPPROVED", "WITH_ISSUES"].includes(s)) return { label: statusLabels[s], tone: "error" };
  if (["PENDING_REVIEW", "IN_PROCESS", "PREAPPROVED", "PENDING_BILLING_INFO"].includes(s)) return { label: statusLabels[s], tone: "review" };
  if (s === "COMPLETED") return { label: statusLabels[s], tone: "done" };
  if (s === "PAUSED") return { label: "Desativado", tone: "off" };
  return { label: statusLabels[s] ?? s, tone: "off" };
}
export const deliveryColors: Record<DeliveryTone, string> = {
  active: "bg-[#31A24C]", learning: "bg-[#1877F2]", limited: "bg-[#F7B928]", review: "bg-[#F7B928]", error: "bg-[#E41E3F]", off: "bg-[#BCC0C4]", done: "bg-[#65676B]",
};
