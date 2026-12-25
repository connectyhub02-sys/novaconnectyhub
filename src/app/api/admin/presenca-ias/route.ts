import { NextResponse } from "next/server";
import { buildAnswer, engines, parseReport, saoPauloDay, type Engine } from "@/lib/ai-presence/model";
import { checkPages, saveAnswers } from "@/lib/ai-presence/store";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "ai-presence", maxPayloadBytes: 260000, rateLimit: { limit: 30, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return json({ error: "Acesso restrito ao administrador." }, 403);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const client = createServiceClient(), actor = workspace.user.id;
  try {
    if (body?.action === "report") {
      if (typeof body.engine !== "string" || !Object.hasOwn(engines, body.engine) || typeof body.text !== "string") return json({ error: "Escolha a IA e cole a resposta." }, 400);
      const day = saoPauloDay();
      const rows = parseReport(body.text).map(a => buildAnswer(a, { engine: body.engine as Engine, day, anonymous: true, origin: "manual" })).filter(r => r !== null);
      if (!rows.length) return json({ error: "Não encontrei as perguntas nesse texto. Copie as perguntas pelo botão, envie à IA e cole a resposta inteira." }, 400);
      return json({ saved: await saveAnswers(client, rows, actor), mentioned: rows.filter(r => r.mentioned).length });
    }
    if (body?.action === "pages") return json(await checkPages(client));
    if (body?.action === "improvement") {
      const title = typeof body.title === "string" ? body.title.trim() : "", detail = typeof body.detail === "string" ? body.detail.trim() : "";
      if (title.length < 3 || title.length > 160 || detail.length > 1000) return json({ error: "Escreva a melhoria em até 160 letras." }, 400);
      const { error } = await client.from("ai_presence_improvements").insert({ title, detail, created_by: actor });
      return error ? json({ error: "Não foi possível guardar a melhoria." }, 500) : json({ ok: true });
    }
    if (body?.action === "status") {
      if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/.test(body.id) || !["todo", "doing", "done"].includes(String(body.status))) return json({ error: "Melhoria inválida." }, 400);
      const { data, error } = await client.from("ai_presence_improvements")
        .update({ status: body.status, done_on: body.status === "done" ? saoPauloDay() : null, updated_at: new Date().toISOString() }).eq("id", body.id).select("id").maybeSingle();
      return error || !data ? json({ error: "Não foi possível mudar a melhoria." }, 500) : json({ ok: true });
    }
    return json({ error: "Pedido inválido." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return json({ error: /^(Não foi|O Google|Conecte|Reconecte|Selecione)/.test(message) ? message : "Não foi possível concluir agora." }, 502);
  }
}
