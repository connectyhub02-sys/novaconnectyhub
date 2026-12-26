import { NextResponse } from "next/server";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { listSupportCases, updateSupportCase } from "@/lib/support/cases";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const text = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir.");

export async function GET(request: Request) {
  if (!(await getCurrentWorkspace())?.profile.isPlatformAdmin) return json({ error: "Acesso restrito ao administrador." }, 403);
  try { return json(await listSupportCases(createServiceClient(), new URL(request.url).searchParams.get("filter") ?? "open")); } catch (e) { return json({ error: text(e) }, 502); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "support-cases", maxPayloadBytes: 8000, rateLimit: { limit: 60, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!(await getCurrentWorkspace())?.profile.isPlatformAdmin) return json({ error: "Acesso restrito ao administrador." }, 403);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (body?.action !== "update") return json({ error: "Pedido inválido." }, 400);
  try { return json(await updateSupportCase(createServiceClient(), body)); } catch (e) { return json({ error: text(e) }, 400); }
}
