import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createOperationUnit, listOperationUnits, OPERATION_UNIT_COOKIE, selectedOperationUnit } from "@/lib/admin/operation-units";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const option = (u: { id: string; name: string; metadata: Record<string, unknown> | null; head: boolean }) =>
  ({ id: u.id, name: u.name, logoUrl: (u.metadata?.brand_logo_url as string | undefined) ?? null, head: u.head });

async function choose(id: string) {
  (await cookies()).set(OPERATION_UNIT_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function GET() {
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const [units, current] = await Promise.all([listOperationUnits(), selectedOperationUnit()]);
  return NextResponse.json({ currentId: current.id, companies: units.map(option) }, { headers });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as { action?: string; companyId?: string; name?: string } | null;
  try {
    if (body?.action === "create") {
      const unit = await createOperationUnit(String(body.name ?? ""));
      await choose(unit.id);
      return NextResponse.json({ company: option(unit) }, { status: 201, headers });
    }
    const id = String(body?.companyId ?? "");
    if (!(await listOperationUnits()).some(u => u.id === id)) return NextResponse.json({ error: "Empresa fora da ConnectyHub." }, { status: 404, headers });
    await choose(id);
    return NextResponse.json({ currentId: id }, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível concluir." }, { status: 400, headers });
  }
}
