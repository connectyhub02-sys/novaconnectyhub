/**
 * Orkesio (formerly uazapi) serves the same server under two hosts:
 * `<sub>.orkesio.dev` (new) and `<sub>.uazapi.com` (old, still working).
 * Plain helpers, safe for tests and for both server and route code.
 */

export function normalizeProviderBaseUrl(value: string | null | undefined) {
  if (!value) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.origin.replace(/\/$/, "");
  } catch {
    return "";
  }
}

/** The twin host of the same subscription, or null for hosts outside the two brands. */
export function deriveTwinProviderBaseUrl(baseUrl: string) {
  const normalized = normalizeProviderBaseUrl(baseUrl);
  if (!normalized) return null;
  const url = new URL(normalized);
  const orkesio = url.hostname.match(/^([a-z0-9-]+)\.orkesio\.dev$/i);
  if (orkesio) return `${url.protocol}//${orkesio[1]}.uazapi.com`;
  const uazapi = url.hostname.match(/^([a-z0-9-]+)\.uazapi\.com$/i);
  if (uazapi) return `${url.protocol}//${uazapi[1]}.orkesio.dev`;
  return null;
}

export function providerBrandOf(baseUrl: string): "orkesio" | "uazapi" | "outro" {
  const host = (() => {
    try {
      return new URL(baseUrl).hostname;
    } catch {
      return "";
    }
  })();
  if (/\.orkesio\.dev$/i.test(host)) return "orkesio";
  if (/\.uazapi\.com$/i.test(host)) return "uazapi";
  return "outro";
}

type Probe = (baseUrl: string) => Promise<boolean>;

const HEALTH_TTL_MS = 5 * 60 * 1000;
const FAILED_TTL_MS = 60 * 1000;
const health = new Map<string, { ok: boolean; at: number }>();

export function resetProviderHealthCache() {
  health.clear();
}

async function isReachable(baseUrl: string, probe: Probe, now: number) {
  const cached = health.get(baseUrl);
  if (cached && now - cached.at < (cached.ok ? HEALTH_TTL_MS : FAILED_TTL_MS)) return cached.ok;
  const ok = await probe(baseUrl).catch(() => false);
  health.set(baseUrl, { ok, at: now });
  return ok;
}

/**
 * Picks the base URL every provider call uses. The primary wins while it answers;
 * when it stops answering (DNS, TLS, network) and the fallback answers, the fallback is used.
 * Health is cached, so at most one probe per host every few minutes.
 */
export async function chooseProviderBaseUrl(input: {
  primary: string;
  fallback: string | null;
  probe?: Probe;
  now?: number;
}) {
  const primary = normalizeProviderBaseUrl(input.primary);
  const fallback = normalizeProviderBaseUrl(input.fallback);
  if (!fallback || fallback === primary) return { baseUrl: primary, usingFallback: false };
  const probe = input.probe ?? probeProviderStatus;
  const now = input.now ?? Date.now();
  if (await isReachable(primary, probe, now)) return { baseUrl: primary, usingFallback: false };
  if (await isReachable(fallback, probe, now)) return { baseUrl: fallback, usingFallback: true };
  return { baseUrl: primary, usingFallback: false };
}

export async function probeProviderStatus(baseUrl: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(`${baseUrl}/status`, { cache: "no-store", signal: controller.signal });
    return response.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
