export const ADSENSE_PREPARATION_CONSENT = "adsense-verification-v1";
export const ADSENSE_CUSTOMER_REVENUE_SHARE = 100;
/** This rollout prepares verification only. It never installs an ad loader. */
export function adsensePlatformSettings(env: Record<string, string | undefined> = process.env) {
  const host = env.GOOGLE_ADSENSE_AFP_HOST || "";
  let signup: URL | null = null;
  try {
    const url = new URL(env.GOOGLE_ADSENSE_AFP_SIGNUP_URL || "");
    if (url.protocol === "https:" && url.hostname === "adsense.google.com" && url.pathname === "/adsense/signup" && !url.username && !url.password && !url.port) signup = url;
  } catch { /* Google supplies the custom onboarding URL after platform approval. */ }
  const ready = env.GOOGLE_ADSENSE_AFP_APPROVED === "true" && /^ca-host-pub-\d{16}$/.test(host) && Boolean(signup);
  return { ready, host: ready ? host : null, signup: ready ? signup : null, customerRevenueShare: ADSENSE_CUSTOMER_REVENUE_SHARE, adsEnabled: false as const };
}
export function adsenseVerificationMetadata(input: { ready: boolean; host: string | null; publisher: unknown; prepared: boolean; disabled: boolean; platform: boolean; siteUrl: string }): Record<string, string> {
  if (!input.ready || !input.prepared || input.disabled || input.platform || !input.host || !/^ca-host-pub-\d{16}$/.test(input.host) || typeof input.publisher !== "string" || !/^ca-pub-\d{16}$/.test(input.publisher)) return {};
  let url: URL;
  try { url = new URL(input.siteUrl); } catch { return {}; }
  if (url.origin !== "https://www.connectyhub.com.br" || !/^\/loja\/[^/]+$/.test(url.pathname) || url.search || url.hash) return {};
  return { "google-adsense-platform-account": input.host, "google-adsense-account": input.publisher, "google-adsense-platform-domain": url.hostname, "google-adsense-platform-author-url": `${url.hostname}${url.pathname}` };
}
