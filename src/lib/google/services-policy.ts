export const googleServiceScopes = {
  merchant: ["content"],
  adsense: ["adsense.readonly"],
  tagmanager: ["tagmanager.readonly", "tagmanager.edit.containers", "tagmanager.edit.containerversions", "tagmanager.publish"],
} as const;
export type GoogleService = keyof typeof googleServiceScopes;
export function isGoogleService(value: unknown): value is GoogleService {
  return typeof value === "string" && Object.hasOwn(googleServiceScopes, value);
}
export function serviceScopes(service: GoogleService) {
  return googleServiceScopes[service].map(s => `https://www.googleapis.com/auth/${s}`);
}
/** New sensitive scopes stay off public OAuth until Google's review is recorded. */
export function serviceAvailable(service: GoogleService, platform: boolean, env: Record<string, string | undefined> = process.env) {
  return platform || service === "adsense" || env[`GOOGLE_${service.toUpperCase()}_OAUTH_VERIFIED`] === "true";
}
export function scopeGranted(scopes: string[], scope: string) {
  const normalized = scopes.map(s => s.replace("https://www.googleapis.com/auth/", ""));
  return normalized.includes(scope) || (scope === "adsense.readonly" && normalized.includes("adsense")) || (scope === "tagmanager.readonly" && normalized.includes("tagmanager.edit.containers"));
}
export function googleAccountPath(service: GoogleService, value: unknown) {
  if (typeof value !== "string" || !(service === "adsense" ? /^accounts\/pub-\d+$/ : /^accounts\/\d+$/).test(value)) throw new Error("Selecione uma conta válida deste serviço.");
  return value;
}
export function childPath(value: unknown, parent: string, collection: string) {
  if (typeof value !== "string" || !new RegExp(`^${parent}/${collection}/[a-zA-Z0-9_-]+$`).test(value)) throw new Error("Este recurso não pertence à conta selecionada.");
  return value;
}
export function sameWebsite(left: string, right: string) {
  try {
    const a = new URL(left), b = new URL(right);
    return a.protocol === "https:" && b.protocol === "https:" && a.host === b.host && a.pathname.replace(/\/$/, "") === b.pathname.replace(/\/$/, "");
  } catch { return false; }
}
