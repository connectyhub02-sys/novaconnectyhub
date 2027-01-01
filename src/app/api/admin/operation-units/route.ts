import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { listOperationUnits, OPERATION_UNIT_COOKIE, selectedOperationUnit } from "@/lib/admin/operation-units";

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
  // The Google Agenda demonstration exists only for Google's review; it never makes the company choice appear in the menu.
  return NextResponse.json({ currentId: current.id, companies: units.filter(u => u.id === current.id || !u.slug.includes("google-agenda-demo")).map(option) }, { headers });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as { companyId?: string } | null;
  try {
    const id = String(body?.companyId ?? "");
    if (!(await listOperationUnits()).some(u => u.id === id)) return NextResponse.json({ error: "Empresa fora da ConnectyHub." }, { status: 404, headers });
    await choose(id);
    return NextResponse.json({ currentId: id }, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível concluir." }, { status: 400, headers });
  }
}
