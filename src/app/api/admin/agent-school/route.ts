import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { saveFormation } from "@/lib/admin/agent-school";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const id = String(body?.id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Formação inválida." }, { status: 400 });
  try {
    const formation = await saveFormation(createServiceClient(), { id, status: body?.status, skills: body?.skills, knowledge: body?.knowledge, userId: access.userId });
    return NextResponse.json({ formation });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível salvar." }, { status: 400 });
  }
}
