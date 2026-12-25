import { NextResponse } from "next/server";
import { parseMaxAgendaOrder, readMaxAgenda } from "@/lib/max-agenda";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return json({ error: "Acesso restrito ao administrador." }, 403);
  try { return json(await readMaxAgenda(createServiceClient())); } catch { return json({ error: "Não foi possível ler os compromissos do Max." }, 502); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "max-agenda", maxPayloadBytes: 4000, rateLimit: { limit: 30, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return json({ error: "Acesso restrito ao administrador." }, 403);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const order = parseMaxAgendaOrder(body ?? {});
  if (typeof order === "string") return json({ error: order }, 400);
  try {
    const client = createServiceClient(), { device } = await readMaxAgenda(client);
    if (!device) return json({ error: "Nenhum Max vinculado." }, 409);
    const { data, error } = await client.from("max_agenda_orders").insert({ ...order, device: device.id, created_by: workspace.user.id }).select("id").single();
    return error ? json({ error: "Não foi possível guardar o pedido." }, 500) : json({ id: data.id });
  } catch { return json({ error: "Não foi possível guardar o pedido." }, 502); }
}
