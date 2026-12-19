import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { dismissOfficeAgent, hireOfficeAgent, listOfficeAgents } from "@/lib/admin/office-hiring";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  try { return NextResponse.json({ agents: await listOfficeAgents(createServiceClient()) }, { headers }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Indisponível." }, { status: 503, headers }); }
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const client = createServiceClient();
  if (body.action === "dismiss") {
    const ok = await dismissOfficeAgent(client, String(body.id ?? ""));
    return NextResponse.json(ok ? { dismissed: true } : { error: "Agente não encontrado." }, { status: ok ? 200 : 404, headers });
  }
  const result = await hireOfficeAgent(client, {
    sector: String(body.sector ?? ""), name: String(body.name ?? ""), role: typeof body.role === "string" ? body.role : undefined,
    skills: Array.isArray(body.skills) ? body.skills.map(String) : [], newSkill: typeof body.newSkill === "string" ? body.newSkill : undefined,
    receiptId: typeof body.receiptId === "string" ? body.receiptId : undefined,
    schoolRole: typeof body.schoolRole === "string" ? body.schoolRole : undefined,
  }, { userId: access.userId, origin: "admin" });
  return NextResponse.json(result, { status: "error" in result ? 422 : 200, headers });
}
