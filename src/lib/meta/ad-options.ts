/** Options shared by the panel's campaign flows and the server that creates the ads (no server-only code here). */
export type AdDestination = "WEBSITE" | "WHATSAPP" | "LEAD_FORM" | "MESSENGER" | "INSTAGRAM_DIRECT" | "PHONE_CALL" | "INSTANT_EXPERIENCE";
/** Destinations where the conversation starts in a Meta inbox (Messenger or Instagram Direct). */
export const messageDestinations = ["MESSENGER", "INSTAGRAM_DIRECT"] as const;
/** Extra primary texts and headlines Meta rotates in the same ad ("várias opções de texto"); up to 5 of each in total. */
export const MAX_TEXT_OPTIONS = 5;
/** Brazilian phone typed in any shape → +55DDDNÚMERO; "" when it is not a phone. */
export function phoneE164(raw: string) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  const full = digits.length === 10 || digits.length === 11 ? "55" + digits : digits;
  return /^\d{12,15}$/.test(full) ? "+" + full : "";
}

/** WhatsApp button of an ad. No "link" here: Meta refuses it on videos ("Demasiados parâmetros"); the number comes from the link of the ad and the promoted Page. */
export const whatsappButton = () => ({ type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } });

/** Action buttons Meta accepts for each destination, with the label the person sees on the ad. */
export const ctaOptions: Record<AdDestination, { value: string; label: string }[]> = {
  WEBSITE: [
    { value: "LEARN_MORE", label: "Saiba mais" },
    { value: "SHOP_NOW", label: "Comprar agora" },
    { value: "ORDER_NOW", label: "Pedir agora" },
    { value: "BOOK_NOW", label: "Agendar" },
    { value: "SIGN_UP", label: "Cadastre-se" },
    { value: "GET_OFFER", label: "Obter oferta" },
    { value: "CONTACT_US", label: "Fale conosco" },
  ],
  WHATSAPP: [{ value: "WHATSAPP_MESSAGE", label: "Enviar mensagem" }],
  LEAD_FORM: [
    { value: "SIGN_UP", label: "Cadastre-se" },
    { value: "LEARN_MORE", label: "Saiba mais" },
    { value: "GET_QUOTE", label: "Pedir orçamento" },
    { value: "APPLY_NOW", label: "Candidate-se" },
    { value: "BOOK_NOW", label: "Agendar" },
    { value: "SUBSCRIBE", label: "Inscreva-se" },
  ],
  MESSENGER: [{ value: "MESSAGE_PAGE", label: "Enviar mensagem" }],
  INSTAGRAM_DIRECT: [{ value: "INSTAGRAM_MESSAGE", label: "Enviar mensagem" }],
  PHONE_CALL: [{ value: "CALL_NOW", label: "Ligar agora" }],
  INSTANT_EXPERIENCE: [
    { value: "LEARN_MORE", label: "Saiba mais" },
    { value: "SHOP_NOW", label: "Comprar agora" },
    { value: "SIGN_UP", label: "Cadastre-se" },
    { value: "GET_OFFER", label: "Obter oferta" },
  ],
};
export const ctaAllowed = (destination: string, value: string) =>
  (ctaOptions[destination as AdDestination] ?? []).some((o) => o.value === value);
export const ctaLabel = (destination: AdDestination, value?: string | null) =>
  ctaOptions[destination].find((o) => o.value === value)?.label ?? ctaOptions[destination][0].label;

/** Adds "https://" when the person types only the address (connectyhub.com.br) and upgrades http://. */
export function normalizeHttps(raw: string) {
  const text = raw.trim();
  if (!text) return "";
  const withScheme = /^https?:\/\//i.test(text) ? text.replace(/^http:\/\//i, "https://") : `https://${text.replace(/^\/+/, "")}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".") || url.hostname.endsWith(".")) return "";
    return url.href;
  } catch {
    return "";
  }
}

export const MAX_DAILY_BUDGET = 100000;
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** Money typed like a cash register: every digit enters from the cents, capped at the daily limit. */
export function moneyFromDigits(text: string, max = MAX_DAILY_BUDGET) {
  const digits = text.replace(/\D/g, "").replace(/^0+/, "").slice(0, 12);
  const value = Number(digits || "0") / 100;
  return Math.min(value, max);
}

/**
 * Link parameters of website ads. The first two always stay: they tie each visit to its campaign and ad, so the
 * lead's origin is confirmed. The owner adds their own (utm_term, coupon codes...) after them.
 */
export const BASE_URL_TAGS = "utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.id}}&utm_content={{ad.id}}";
const baseKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
const macro = /\{\{(campaign|adset|ad)\.(id|name)\}\}/g;
/** The owner's extra parameters ("utm_term=verao&cupom=X"), checked; "" when none. */
export function parseExtraUrlTags(raw: unknown) {
  const text = typeof raw === "string" ? raw.trim().replace(/^[?&]+|&+$/g, "") : "";
  if (!text) return "";
  if (text.length > 500) throw Error("Use até 500 caracteres nos parâmetros de URL.");
  const pairs = text.split("&").filter(Boolean);
  if (pairs.length > 10) throw Error("Use até 10 parâmetros de URL.");
  const seen = new Set<string>();
  for (const p of pairs) {
    const [key, ...rest] = p.split("="), value = rest.join("=");
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(key ?? "") || !value || !/^[A-Za-z0-9_.~%-]{1,100}$/.test(value.replace(macro, "x")))
      throw Error("Use parâmetros no formato nome=valor, separados por &, sem espaços nem acentos.");
    if (baseKeys.includes(key.toLowerCase())) throw Error(`O parâmetro ${key} já é usado pela ConnectyHub para identificar a campanha e o anúncio.`);
    if (seen.has(key)) throw Error(`O parâmetro ${key} aparece duas vezes.`);
    seen.add(key);
  }
  return pairs.join("&");
}
export const withUrlTags = (extra: string) => extra ? `${BASE_URL_TAGS}&${extra}` : BASE_URL_TAGS;
/** The owner's part of a creative's url_tags (what comes besides the base parameters). */
export function extraUrlTags(full: unknown) {
  return (typeof full === "string" ? full : "").split("&").filter(p => p && !baseKeys.includes(p.split("=")[0].toLowerCase())).join("&");
}
