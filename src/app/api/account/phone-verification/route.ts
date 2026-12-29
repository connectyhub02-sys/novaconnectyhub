import { NextResponse, type NextRequest } from "next/server";
import { readWhatsappRelease, startWhatsappRelease } from "@/lib/account/whatsapp-release";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Prepares the message the person sends from their own WhatsApp to confirm the number. */
export async function POST(request: NextRequest) {
  const workspace = await getCurrentWorkspace({ allowRestricted: true, account: true });
  if (!workspace) return NextResponse.json({ error: "Entre na sua conta para continuar." }, { status: 401 });
  const body = await request.json().catch(() => null) as { phone?: unknown } | null;
  try {
    return NextResponse.json(await startWhatsappRelease(createServiceClient(), {
      userId: workspace.user.id, phone: typeof body?.phone === "string" ? body.phone : "",
    }));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível preparar a liberação." }, { status: 422 });
  }
}

/** The waiting screen follows the message until the account is released. */
export async function GET(request: NextRequest) {
  const workspace = await getCurrentWorkspace({ allowRestricted: true, account: true });
  if (!workspace) return NextResponse.json({ error: "Entre na sua conta para continuar." }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  return NextResponse.json(await readWhatsappRelease(createServiceClient(), { userId: workspace.user.id, id }));
}
