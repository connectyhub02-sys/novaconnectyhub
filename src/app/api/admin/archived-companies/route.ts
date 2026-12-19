import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { restoreArchivedCompany } from "@/lib/admin/archived-companies";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as { companyId?: string } | null;
  const id = String(body?.companyId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Empresa inválida." }, { status: 400 });
  const ok = await restoreArchivedCompany(createServiceClient(), id);
  return NextResponse.json(ok ? { restored: true } : { error: "Empresa não encontrada entre as excluídas." }, { status: ok ? 200 : 404 });
}
