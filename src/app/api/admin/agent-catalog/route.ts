import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { listCatalog, saveOffer, savePackage } from "@/lib/admin/agent-catalog";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  try { return NextResponse.json(await listCatalog(createServiceClient()), { headers }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Indisponível." }, { status: 503, headers }); }
}

export async function PATCH(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const access = await requirePlatformAdmin();
  if (access instanceof Response) return access;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  try {
    const client = createServiceClient();
    if (body.kind === "package") return NextResponse.json({ package: await savePackage(client, body, access.userId) }, { headers });
    return NextResponse.json({ offer: await saveOffer(client, body, access.userId) }, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível salvar." }, { status: 400, headers });
  }
}
