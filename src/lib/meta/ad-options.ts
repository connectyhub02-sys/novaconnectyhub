/** Options shared by the panel's campaign flows and the server that creates the ads (no server-only code here). */
export type AdDestination = "WEBSITE" | "WHATSAPP" | "LEAD_FORM" | "MESSENGER" | "INSTAGRAM_DIRECT" | "PHONE_CALL";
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
