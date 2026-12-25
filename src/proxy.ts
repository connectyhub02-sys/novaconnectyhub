import type { NextFetchEvent, NextRequest } from "next/server";
import { aiCrawler } from "@/lib/ai-presence/model";
import { updateSession } from "@/lib/supabase/proxy";

const uncounted = /^\/(api|admin|dashboard|auth|_next)(\/|$)/;

export async function proxy(request: NextRequest, event?: NextFetchEvent) {
  // Search and AI robots reading the public site are counted after the reply; people never pay for this.
  const robot = request.method === "GET" && !uncounted.test(request.nextUrl.pathname) ? aiCrawler(request.headers.get("user-agent")) : null;
  if (robot) {
    const path = request.nextUrl.pathname;
    event?.waitUntil(import("@/lib/ai-presence/crawls").then(m => m.recordCrawl(robot, path)).catch(() => undefined));
  }
  if (!request.nextUrl.pathname.startsWith("/contratar/videos/pagamento/") && !request.nextUrl.pathname.startsWith("/checkout/") && !request.nextUrl.pathname.startsWith("/dashboard/planos/checkout/") && !request.nextUrl.pathname.startsWith("/dashboard/meus-produtos/checkout/")) return updateSession(request);

  // The request header lets Next apply this nonce to its hydration scripts.
  // Keep the same request through session refresh so cookie updates are preserved.
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const development = process.env.NODE_ENV !== "production";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' https: data: blob:",
    "font-src 'self' https: data:",
    `connect-src 'self' https:${development ? " ws:" : ""}`,
    "media-src 'self' https: blob:",
    "frame-src https:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", policy);
  const response = await updateSession(request);
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm)$).*)",
  ],
};
