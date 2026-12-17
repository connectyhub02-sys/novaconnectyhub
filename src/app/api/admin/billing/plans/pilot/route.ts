import { loadBillingOrderBumpProductOptions } from "@/lib/billing/plan-checkout";
import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET() {
  const auth = await requirePlatformAdmin();
  if (auth instanceof NextResponse) return auth;
  const client = createServiceClient();
  const [{ data, error }, options] = await Promise.all([
    client.rpc("measure_plan_pilot"),
    loadBillingOrderBumpProductOptions(client).catch(() => null),
  ]);
  const packs = options?.flatMap(p => p.available && p.billingCycle === "one_time" && p.creditAmount && p.creditAmount > 0
    ? [{ credits: p.creditAmount, amount: p.priceBrl }] : []) ?? null;
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ error: "Medição indisponível. Confira a instalação do piloto." }, { status: 503 });
  }
  return NextResponse.json({ rows: data, packs }, { headers: { "Cache-Control": "private, no-store" } });
}
