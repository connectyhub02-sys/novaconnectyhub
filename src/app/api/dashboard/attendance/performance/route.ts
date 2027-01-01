import { NextResponse, type NextRequest } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { attendancePerformance } from "@/lib/client-os/attendance-performance";
import { isPerformancePeriod } from "@/lib/social/performance-model";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const days = Number(request.nextUrl.searchParams.get("days") ?? 30);
  if (!isPerformancePeriod(days)) return NextResponse.json({ error: "Período inválido." }, { status: 400, headers });
  try {
    const workspace = await getOperationWorkspace();
    if (!workspace) return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401, headers });
    if (!workspace.organization) return NextResponse.json({ error: "Cadastre uma empresa primeiro." }, { status: 422, headers });
    return NextResponse.json(await attendancePerformance(createServiceClient(), workspace.organization.id, days), { headers });
  } catch (error) {
    console.error("[AttendancePerformance]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Não foi possível abrir o desempenho agora." }, { status: 503, headers });
  }
}
