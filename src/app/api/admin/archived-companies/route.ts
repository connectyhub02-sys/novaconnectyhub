import { after, NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { restoreArchivedCompany } from "@/lib/admin/archived-companies";
import { removeErasedFilesAndRecord } from "@/lib/admin/company-files";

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

/** Erases for good a company its client had already deleted. */
export async function DELETE(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as { companyId?: string; confirmation?: string } | null;
  const id = String(body?.companyId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Empresa inválida." }, { status: 400 });
  if (body?.confirmation !== "EXCLUIR") return NextResponse.json({ error: "Confirme a exclusão definitiva." }, { status: 422 });
  const client = createServiceClient();
  const { data, error } = await client.rpc("admin_purge_archived_company", { p_actor: access.userId, p_company: id });
  if (error) return NextResponse.json({ error: error.code === "P0001" ? error.message : "Não foi possível excluir agora. Nada foi apagado." }, { status: error.code === "P0001" ? 422 : 500 });
  after(() => removeErasedFilesAndRecord(client, access.userId, { companies: [id], leads: (data as { leads?: string[] } | null)?.leads ?? [] }));
  return NextResponse.json({ deleted: true });
}
