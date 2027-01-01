import { NextResponse, type NextRequest } from "next/server";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { matchesMetaOAuthCookie } from "@/lib/meta/oauth-state";
import { createServiceClient } from "@/lib/supabase/service";
import { claimTikTokAttempt, finishTikTokAds, tiktokAdsAvailable, tiktokAdsCookie } from "@/lib/tiktok-ads/connection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** TikTok for Business returns here after the owner authorizes the ad accounts. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, state = q.get("state") ?? "", code = q.get("auth_code") ?? "", cookie = tiktokAdsCookie(); let shell: "client" | "admin" = "client", status = "error", company = "";
  const sameBrowser = matchesMetaOAuthCookie(state, request.cookies.get(cookie.name)?.value), workspace = sameBrowser ? await getMetaWorkspace().catch(() => null) : null;
  try {
    if (!sameBrowser || !workspace) throw Error("invalid");
    const client = createServiceClient(), attempt = await claimTikTokAttempt(client, state, workspace.user.id); ({ shell } = attempt); company = attempt.organizationId;
    if (!code || code.length > 500) status = "cancelled";
    else {
      const access = await requireMetaCompanyAccess({ client, userId: workspace.user.id, companyId: attempt.organizationId }); if (!["owner", "admin"].includes(access.role) || !tiktokAdsAvailable(attempt.organizationId)) throw Error("forbidden");
      status = (await finishTikTokAds(client, attempt.organizationId, workspace.user.id, code)).accounts ? "connected" : "no_accounts";
    }
  } catch { /* the page explains without repeating what TikTok sent */ }
  const url = new URL(shell === "admin" ? "/admin/trafego/tiktok-ads" : "/dashboard/trafego/tiktok-ads", getAppBaseUrl()); url.searchParams.set("tiktok", status); if (company && shell === "client") url.searchParams.set("companyId", company);
  const response = NextResponse.redirect(url); response.cookies.set(cookie.name, "", { ...cookie, maxAge: 0 }); response.headers.set("Cache-Control", "private, no-store"); response.headers.set("Referrer-Policy", "no-referrer"); return response;
}
