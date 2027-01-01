/** Names, numbers and states of TikTok Ads (pure code, shared with the screens). */
import { emptyMetrics, type Metrics } from "@/lib/google-ads/model";

export type Level = "campaign" | "ad_group" | "ad";
export const isLevel = (v: unknown): v is Level => v === "campaign" || v === "ad_group" || v === "ad";
/** Who manages the item at TikTok; each kind is changed by a different address. */
export type Automation = "MANUAL" | "SMART_PLUS" | "UPGRADED_SMART_PLUS";
export type Video = { plays: number; two: number; six: number; average: number | null; full: number; likes: number; comments: number; shares: number; follows: number; visits: number };
export type Tone = "good" | "wait" | "bad" | "off";
export type ManagerRow = {
  level: Level; id: string; name: string; status: "ENABLED" | "PAUSED"; state: { label: string; tone: Tone }; reasons: string[]; kind: string; automation: Automation;
  campaignId: string; campaignName: string; adGroupId: string | null; adGroupName: string | null; /** Budget per day of this very item, when it has one. */ daily: number | null; total: number | null; sharedBudget: boolean; ended: boolean;
  metrics: Metrics; video: Video;
};
export const emptyVideo = (): Video => ({ plays: 0, two: 0, six: 0, average: null, full: 0, likes: 0, comments: 0, shares: 0, follows: 0, visits: 0 });
export const metricNames = ["spend", "impressions", "clicks", "conversion", "video_play_actions", "video_watched_2s", "video_watched_6s", "average_video_play", "video_views_p100", "likes", "comments", "shares", "follows", "profile_visits"];
const n = (v: unknown) => Number(v) || 0;
export type Numbers = { metrics: Metrics; video: Video };
export function readNumbers(m: Record<string, unknown> | undefined): Numbers {
  if (!m) return { metrics: emptyMetrics(), video: emptyVideo() };
  const conversions = n(m.conversion);
  return { metrics: { cost: n(m.spend), impressions: n(m.impressions), clicks: n(m.clicks), conversions, value: 0, all: conversions },
    video: { plays: n(m.video_play_actions), two: n(m.video_watched_2s), six: n(m.video_watched_6s), average: n(m.average_video_play) || null, full: n(m.video_views_p100), likes: n(m.likes), comments: n(m.comments), shares: n(m.shares), follows: n(m.follows), visits: n(m.profile_visits) } };
}
export function sumVideo(list: Video[]): Video {
  const t = emptyVideo(); let weight = 0, seconds = 0;
  for (const v of list) { for (const k of ["plays", "two", "six", "full", "likes", "comments", "shares", "follows", "visits"] as const) t[k] += v[k]; if (v.average) { weight += v.plays; seconds += v.average * v.plays; } }
  return { ...t, average: weight ? seconds / weight : null };
}
export const objectiveLabels: Record<string, string> = { WEB_CONVERSIONS: "Site", LEAD_GENERATION: "Contatos", TRAFFIC: "Tráfego", REACH: "Alcance", VIDEO_VIEWS: "Visualizações", ENGAGEMENT: "Comunidade", APP_PROMOTION: "Aplicativo", PRODUCT_SALES: "Vendas", RF_REACH: "Alcance reservado" };
export const automationLabels: Record<Automation, string> = { MANUAL: "Manual", SMART_PLUS: "Smart+", UPGRADED_SMART_PLUS: "Smart+" };

/** One short word for the situation, from the status TikTok gives; the reason goes beside it. */
const situations: [RegExp, string, Tone, string?][] = [
  [/_DELETE$/, "Excluído", "off"], [/(TIME_DONE|_DONE|CLOSED|TERMINATE)/, "Terminou", "off"],
  [/BALANCE_EXCEED|SHORT_BALANCE|DEDUCTION_FAILED/, "Sem saldo", "bad", "A conta de anúncios está sem saldo no TikTok"],
  [/ADVERTISER_(ACCOUNT_)?(AUDIT_DENY|PUNISH|CONTRACT)|ADVERTISER_ACCOUNT_INVALID/, "Conta bloqueada", "bad", "O TikTok bloqueou a conta de anúncios"],
  [/(AUDIT_DENY|QUALIFICATION_DENY|AD_NOT_APPROVED|NO_VALID_CREATIVE)/, "Reprovado", "bad", "O TikTok reprovou"],
  [/QUALIFICATION_(MISSING|EXPIRED)/, "Falta documento", "bad", "O TikTok pede um documento do seu ramo"],
  [/ADVERTISER_AUDIT/, "Conta em análise", "wait"], [/PARTIALLY_APPROVED/, "Parte reprovada", "wait", "Parte dos vídeos foi reprovada"],
  [/PARTIAL_AUDIT_(DELIVERY_OK)/, "Ativo", "good", "Parte ainda em análise"], [/(CAMPAIGN|BUDGET|ADGROUP)_EXCEED/, "Verba do dia usada", "wait", "A verba de hoje acabou"],
  [/FROZEN/, "Encerrado", "off"], [/ASSET_AUTHORIZATION_LOST|PIXEL_UNBIND|MUSIC_AUTHORIZATION/, "Falta autorização", "bad", "Falta uma autorização no TikTok"], [/TRANSCODING_FAIL/, "Vídeo com erro", "bad", "O TikTok não conseguiu preparar o vídeo"],
  [/QUOTA_LIMIT/, "Limite de anúncios", "bad", "A conta atingiu o limite de anúncios ativos"], [/NOT_START/, "Agendado", "wait"],
  [/AUDIT|PROCESS_AUDIO|CREATE$|PRE_ONLINE|IN_REVIEW/, "Em análise", "wait"], [/CAMPAIGN_DISABLE/, "Campanha pausada", "off"], [/ADGROUP_DISABLE/, "Grupo pausado", "off"], [/DISABLE/, "Pausado", "off"], [/DELIVERY_OK|_ENABLE$/, "Ativo", "good"],
];
export function stateOf(secondary: string, operation: string): { state: ManagerRow["state"]; reasons: string[] } {
  // Turned off by the owner wins over anything else, except what blocks it for good.
  const known = situations.find(([r]) => r.test(secondary)), off = operation === "DISABLE";
  if (off && known?.[2] !== "bad") return { state: { label: known?.[1] === "Terminou" || known?.[1] === "Excluído" ? known[1] : "Pausado", tone: "off" }, reasons: [] };
  if (!known) return { state: { label: operation === "FROZEN" ? "Encerrado" : "Verificar no TikTok", tone: operation === "FROZEN" ? "off" : "wait" }, reasons: [] };
  return { state: { label: known[1], tone: known[2] }, reasons: known[3] ? [known[3]] : [] };
}
export const accountStates: Record<string, { label: string; tone: Tone }> = {
  STATUS_ENABLE: { label: "Aprovada", tone: "good" }, STATUS_DISABLE: { label: "Fechada", tone: "bad" }, STATUS_LIMIT: { label: "Punida pelo TikTok", tone: "bad" }, STATUS_CONFIRM_FAIL: { label: "Reprovada", tone: "bad" }, STATUS_CONFIRM_FAIL_END: { label: "Reprovada", tone: "bad" }, STATUS_CONFIRM_MODIFY_FAIL: { label: "Mudança reprovada", tone: "bad" },
};
export const accountState = (status: string) => accountStates[status] ?? { label: "Em análise", tone: "wait" as Tone };

export const breakdowns = { age: "Idade", gender: "Gênero", province_id: "Estado", platform: "Aparelho", placement: "Onde apareceu" } as const;
export type Breakdown = keyof typeof breakdowns;
export const isBreakdown = (v: unknown): v is Breakdown => typeof v === "string" && Object.hasOwn(breakdowns, v);
const names: Partial<Record<Breakdown, Record<string, string>>> = {
  age: { AGE_13_17: "13 a 17 anos", AGE_18_24: "18 a 24 anos", AGE_25_34: "25 a 34 anos", AGE_35_44: "35 a 44 anos", AGE_45_54: "45 a 54 anos", AGE_55_100: "55 anos ou mais", NONE: "Não informado" },
  gender: { FEMALE: "Mulheres", MALE: "Homens", NONE: "Não informado" }, platform: { ANDROID: "Android", IPHONE: "iPhone", IOS: "iPhone", IPAD: "iPad", PC: "Computador", NONE: "Não informado" },
  placement: { PLACEMENT_TIKTOK: "TikTok", TikTok: "TikTok", PLACEMENT_PANGLE: "Aplicativos parceiros", Pangle: "Aplicativos parceiros", PLACEMENT_GLOBAL_APP_BUNDLE: "Outros aplicativos" },
};
export const breakdownLabel = (by: Breakdown, value: string) => names[by]?.[value] ?? (value && !["None", "NONE", "-1", "0"].includes(value) ? value : "Não informado");

export const validId = (v: unknown): string => { const t = String(v ?? ""); if (!/^\d{1,25}$/.test(t)) throw Error("Item inválido."); return t; };
export function validDates(since: string, until: string) {
  if (![since, until].every(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d))) || since > until) throw Error("Período inválido.");
  const days = Math.round((Date.parse(until) - Date.parse(since)) / 86400000) + 1; if (days > 365) throw Error("O TikTok mostra no máximo 365 dias por vez."); return days;
}
export const shiftDay = (d: string, days: number) => new Date(Date.parse(`${d}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
/** TikTok answers day by day only for 30 days at a time. */
export function dayWindows(since: string, until: string) { const out: [string, string][] = []; for (let s = since; s <= until; s = shiftDay(s, 30)) { const e = shiftDay(s, 29); out.push([s, e < until ? e : until]); } return out; }
export type AdComment = { id: string; text: string; author: string; at: string; likes: number; replies: number; reply: boolean; hidden: boolean; campaign: string; ad: string; adId: string; itemId: string; identityId: string; identityType: string; cover: string | null; canAnswer: boolean };
export type Identity = { id: string; type: string; bcId: string | null; name: string; username: string; image: string | null; push: boolean; pull: boolean; problem: string | null };
export type Overview = { account: { id: string; name: string; status: string; reason: string | null; currency: string; timezone: string; balance: number | null }; totals: Metrics; video: Video; previous: Metrics; days: { date: string; metrics: Metrics }[] };
