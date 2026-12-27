import "server-only";
import { randomUUID } from "node:crypto";
import { lookupIpLocation } from "@/lib/tracking/ip-geo";

type Headers = { get(name: string): string | null };
const decoded = (headers: Headers, names: string[]) => { for (const name of names) { const value = headers.get(name); if (value) try { return decodeURIComponent(value); } catch { return value; } } return null; };

export function parseUserAgent(agent: string) {
  const value = agent.toLowerCase();
  return {
    deviceType: /tablet|ipad/.test(value) ? "tablet" : /mobile|android|iphone|ipod/.test(value) ? "mobile" : "desktop",
    browser: value.includes("edg/") ? "edge" : value.includes("chrome/") ? "chrome" : value.includes("firefox/") ? "firefox" : value.includes("safari/") ? "safari" : "unknown",
    os: value.includes("android") ? "android" : /iphone|ipad|ios/.test(value) ? "ios" : value.includes("windows") ? "windows" : value.includes("mac os") ? "macos" : value.includes("linux") ? "linux" : "unknown",
  };
}
/** The basics of who asked: IP, approximate place and device. The place comes from a database on our own server. */
export function readRequestVisitor(headers: Headers) {
  const agent = headers.get("user-agent") ?? "", { deviceType, browser, os } = parseUserAgent(agent);
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("cf-connecting-ip") || headers.get("x-real-ip");
  const city = decoded(headers, ["x-vercel-ip-city", "cf-ipcity"]), region = decoded(headers, ["x-vercel-ip-country-region", "cf-region"]), country = decoded(headers, ["x-vercel-ip-country", "cf-ipcountry"]);
  const place = city || region || country ? null : lookupIpLocation(ip);
  return { ip_address: ip, user_agent: agent, city: city ?? place?.city ?? null, region: region ?? place?.region ?? null, country: country ?? place?.country ?? null, device_type: deviceType, browser, os };
}

/** The browser's mark, the same one the site uses, so a click and a later visit are one person. Nothing is set for who refused. */
export function readVisitorCookies(headers: Headers, host: string) {
  const jar = headers.get("cookie") ?? "", read = (name: string) => new RegExp(`(?:^|;\\s*)${name}=([\\w-]{8,120})(?:;|$)`).exec(jar)?.[1] ?? null;
  const refused = /(?:^|;\s*)connecty_tracking_disabled=/.test(jar), visitor = read("connecty_visitor_id") ?? randomUUID(), session = read("connecty_session_id") ?? `ses_${randomUUID()}`;
  const domain = /(^|\.)connectyhub\.com\.br$/i.test(host.split(":")[0]) ? "; Domain=.connectyhub.com.br" : "";
  const cookie = (name: string, value: string, days: number) => `${name}=${value}; Path=/; Max-Age=${days * 86400}; SameSite=Lax; Secure${domain}`;
  return { refused, visitor, session, cookies: refused ? [] : [cookie("connecty_visitor_id", visitor, 365), cookie("connecty_session_id", session, 1)] };
}
