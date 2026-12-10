import { randomBytes } from "node:crypto";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { signupMeasurement, signupMeasurementFrame } from "@/lib/google/signup-measurement";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
export async function GET(request: Request) {
  const workspace = await getCurrentWorkspace({ allowRestricted: true, account: true });
  if (!workspace) return Response.json({ active: false }, { status: 401, headers });
  try {
    const config = await signupMeasurement(createServiceClient(), workspace.user.id);
    if (!config) return Response.json({ active: false }, { headers });
    if (new URL(request.url).searchParams.get("format") !== "frame") return Response.json({ active: true, eventId: config.eventId }, { headers });
    const nonce = randomBytes(18).toString("base64");
    return new Response(signupMeasurementFrame(config, nonce), { headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}' https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net; connect-src https://*.google.com https://*.google.com.br https://*.googleadservices.com https://*.doubleclick.net https://*.googletagmanager.com; img-src https://*.google.com https://*.google.com.br https://*.googleadservices.com https://*.doubleclick.net; frame-src https://www.google.com; frame-ancestors 'self'; base-uri 'none'` } });
  } catch { return Response.json({ active: false }, { headers }); }
}
