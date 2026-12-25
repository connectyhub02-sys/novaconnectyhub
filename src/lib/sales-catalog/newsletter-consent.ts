/** Autorização de e-mail mostrada ao consumidor e gravada no contato. Mudou o texto, mude a versão. */
export const newsletterConsentVersion = "2026-12-24";

export type NewsletterPlacement = "footer" | "card";

export type NewsletterConsent = {
  channel: "email";
  purpose: "marketing";
  email: string;
  text: string;
  version: string;
  accepted_at: string;
  placement: NewsletterPlacement | null;
};

export const newsletterConsentText = "Ao se cadastrar, você aceita receber novidades e ofertas desta loja por e-mail.";

/** Só registra autorização quando a página mostrou o texto da versão atual. */
export function buildNewsletterConsent(input: {
  version: unknown;
  placement: unknown;
  email: string;
  now: string;
}): NewsletterConsent | null {
  if (input.version !== newsletterConsentVersion) return null;
  return {
    channel: "email",
    purpose: "marketing",
    email: input.email,
    text: newsletterConsentText,
    version: newsletterConsentVersion,
    accepted_at: input.now,
    placement: input.placement === "footer" || input.placement === "card" ? input.placement : null,
  };
}

/** Sem nova autorização, preserva a anterior apenas se for do mesmo e-mail. */
export function resolveNewsletterConsent(current: unknown, email: string, next: NewsletterConsent | null) {
  if (next) return next;
  const newsletter = asRecord(asRecord(current).storefront_newsletter);
  const previous = asRecord(newsletter.consent);
  return previous.email === email ? previous : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
