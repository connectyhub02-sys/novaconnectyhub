import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { leadScoreboard } from "@/lib/meta/lead-journey";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Real results per campaign: spend from Meta against leads, qualified leads and sales of the lead file. */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    const days = Math.max(7, Math.min(90, Number(new URL(request.url).searchParams.get("days")) || 30));
    return NextResponse.json(await leadScoreboard(client, organizationId, days), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error && e.message.length < 400 ? e.message : "Placar indisponível." }, { status: e instanceof AnalyticsAccessError ? e.status : 400 });
  }
}
