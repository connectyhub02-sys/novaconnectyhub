import { createHash } from "node:crypto";

/** Pure rules of the public Meta API: inputs, admin ceilings and event families. */

const fail = (message: string): never => { throw new Error(message); };
const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {});

/** Family a meta.* webhook event belongs to, so a family turned off also stops its events. */
export function metaEventFamily(eventType: string) {
  if (eventType.startsWith("meta.message.")) return "inbox";
  if (eventType.startsWith("meta.comment.")) return "comments";
  if (eventType.startsWith("meta.lead.")) return "lead_ads";
  if (eventType.startsWith("meta.publish.")) return "publishing";
  return null;
}
export const metaWebhookEvents = ["meta.message.received", "meta.comment.received", "meta.lead.received", "meta.publish.published", "meta.publish.failed"] as const;

/** Families the administration may turn off per project (WhatsApp messaging is governed by the official project). */
export const adminControlledFamilies = ["whatsapp_campaigns", "inbox", "comments", "publishing", "organic_insights", "lead_ads", "pixel_conversions", "ads_read", "ads_manage", "whatsapp_conversion_events", "catalog"] as const;

export function parseAdminFamilies(value: unknown) {
  if (!Array.isArray(value) || value.length > adminControlledFamilies.length) fail("Lista de áreas inválida.");
  const list = [...new Set(value as unknown[])];
  for (const item of list) if (!(adminControlledFamilies as readonly unknown[]).includes(item)) fail(`Área desconhecida: ${String(item)}.`);
  return list as string[];
}

export function parseBudgetCap(value: unknown) {
  if (value === null || value === "") return null;
  const cap = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(cap) || cap < 1 || cap > 1_000_000) fail("Teto diário entre R$ 1 e R$ 1.000.000, ou vazio para bloquear mudanças de orçamento.");
  return Math.round(cap * 100) / 100;
}

/** Hosted connection links. */
export const onboardingKinds = ["meta_assets", "whatsapp"] as const;
export type OnboardingKind = (typeof onboardingKinds)[number];
export const onboardingTtlMs = 7 * 86400_000;
export function parseOnboardingRequest(body: unknown) {
  const input = record(body);
  const kind = input.kind ?? "meta_assets";
  if (!(onboardingKinds as readonly unknown[]).includes(kind)) fail("kind: use meta_assets (Facebook, Instagram e anúncios) ou whatsapp.");
  let returnUrl: string | null = null;
  if (input.return_url !== undefined && input.return_url !== null) {
    let url: URL;
    try { url = new URL(String(input.return_url)); } catch { return fail("return_url inválida."); }
    if (url.protocol !== "https:" || url.username || url.password || String(input.return_url).length > 2000) fail("return_url deve ser https, sem usuário e senha.");
    returnUrl = url.toString();
  }
  return { kind: kind as OnboardingKind, returnUrl };
}
export const onboardingTokenHash = (token: string) => createHash("sha256").update(`meta-onboarding:${token}`).digest("hex");
export function onboardingState(session: { status: string; expires_at: string; completed_at: string | null }, now = Date.now()) {
  if (session.completed_at || session.status === "completed") return "completed";
  if (session.status === "cancelled") return "cancelled";
  if (Date.parse(session.expires_at) <= now) return "expired";
  return session.status === "opened" ? "opened" : "pending";
}

/** Website Conversions API events sent by the company's own system. */
export const pixelEventNames = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase", "Lead"] as const;
const sha = (value: string) => createHash("sha256").update(value).digest("hex");
export function normalizeEmailHash(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[^@\s]{1,64}@[^@\s]{1,255}\.[a-z]{2,}$/.test(email) ? sha(email) : fail("user_data.email inválido.");
}
export function normalizePhoneHash(value: unknown) {
  if (typeof value !== "string") return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15 ? sha(digits) : fail("user_data.phone deve ter DDI e DDD.");
}
export function parsePixelEvent(body: unknown, now = Date.now()) {
  const input = record(body);
  if (input.consent !== true) fail("consent: confirme que a pessoa autorizou a medição (true).");
  const name = input.event_name;
  if (!(pixelEventNames as readonly unknown[]).includes(name)) fail(`event_name: use ${pixelEventNames.join(", ")}.`);
  const eventId = input.event_id;
  if (typeof eventId !== "string" || !/^[A-Za-z0-9_.:-]{1,100}$/.test(eventId)) fail("event_id: até 100 letras, números, ponto, dois-pontos, traço ou sublinhado.");
  const visitorId = input.visitor_id;
  if (typeof visitorId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitorId)) fail("visitor_id: UUID que identifica o visitante no seu sistema.");
  const nowSeconds = Math.floor(now / 1000);
  const eventTime = input.event_time === undefined ? nowSeconds : Number(input.event_time);
  if (!Number.isInteger(eventTime) || eventTime > nowSeconds + 60 || eventTime < nowSeconds - 6 * 86400) fail("event_time: Unix em segundos, até 6 dias atrás.");
  let sourceUrl: URL;
  try { sourceUrl = new URL(String(input.event_source_url)); } catch { return fail("event_source_url: URL https da página."); }
  if (sourceUrl.protocol !== "https:") fail("event_source_url: URL https da página.");
  const user = record(input.user_data);
  const userAgent = typeof user.client_user_agent === "string" ? user.client_user_agent.slice(0, 500) : "";
  const ip = typeof user.client_ip_address === "string" && /^[0-9a-f.:]{3,45}$/i.test(user.client_ip_address) ? user.client_ip_address : null;
  const cookie = (v: unknown) => (typeof v === "string" && /^fb\.\d\.\d{10,13}\.[A-Za-z0-9_-]{1,500}$/.test(v) ? v : undefined);
  const email = normalizeEmailHash(user.email), phone = normalizePhoneHash(user.phone);
  const userData: Record<string, unknown> = {
    ...(userAgent ? { client_user_agent: userAgent } : {}),
    ...(ip ? { client_ip_address: ip } : {}),
    ...(email ? { em: [email] } : {}),
    ...(phone ? { ph: [phone] } : {}),
    ...(cookie(user.fbp) ? { fbp: cookie(user.fbp) } : {}),
    ...(cookie(user.fbc) ? { fbc: cookie(user.fbc) } : {}),
  };
  const custom = record(input.custom_data);
  let customData: Record<string, unknown> | undefined;
  if (custom.value !== undefined || custom.currency !== undefined) {
    const value = Number(custom.value), currency = String(custom.currency ?? "");
    if (!Number.isFinite(value) || value < 0 || value > 100_000_000 || !/^[A-Za-z]{3}$/.test(currency)) fail("custom_data: value e currency (3 letras) juntos.");
    customData = { value: Math.round(value * 100) / 100, currency: currency.toUpperCase() };
  }
  if (name === "Purchase" && !(customData && Number(customData.value) > 0)) fail("Purchase exige custom_data.value maior que zero e currency.");
  return { name: name as string, eventId: eventId as string, eventTime, visitorId: (visitorId as string).toLowerCase(), sourceUrl: sourceUrl.toString(), userData, customData };
}

/** Ads: status changes and a daily budget under the ceiling the administration set for the project. */
export function parseAdsStatus(value: unknown) {
  if (value !== "ACTIVE" && value !== "PAUSED") fail("status: use ACTIVE ou PAUSED.");
  return value as "ACTIVE" | "PAUSED";
}
export function parseDailyBudget(value: unknown, capBrl: number | null) {
  if (capBrl === null) fail("A administração da ConnectyHub ainda não definiu um teto de orçamento para este projeto; mudanças de orçamento estão bloqueadas.");
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || amount < 1) fail("daily_budget_brl: valor em reais maior que 1.");
  if (amount > capBrl!) fail(`daily_budget_brl acima do teto do projeto (R$ ${capBrl!.toFixed(2)} por dia).`);
  return Math.round(amount * 100);
}

/** WhatsApp opt-outs and contact lists sent as JSON. */
export function parsePhoneList(value: unknown, max = 1000) {
  if (!Array.isArray(value) || !value.length || value.length > max) fail(`phones: envie de 1 a ${max} telefones.`);
  return [...new Set((value as unknown[]).map((phone, index) => {
    const digits = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
    if (digits.length < 10 || digits.length > 15) fail(`phones[${index}] deve ter DDI e DDD.`);
    return digits;
  }))];
}
