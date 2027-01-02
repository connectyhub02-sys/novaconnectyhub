import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** The one-time code is only spent here, on the click: opening the link or its preview uses nothing. */
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "new-password", maxPayloadBytes: 2000, rateLimit: { limit: 8, windowMs: 600000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  const body = await request.json().catch(() => null) as { code?: unknown; password?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "", password = typeof body?.password === "string" ? body.password : "";
  if (password.length < 8 || password.length > 128) return json({ error: "Use uma senha com 8 letras ou números, no mínimo." }, 422);
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(code)) return json({ error: "Este link não é válido. Peça um novo no WhatsApp." }, 400);
  const env = getSupabasePublicEnv();
  if (!env.configured) return json({ error: "Acesso indisponível agora." }, 503);
  const auth = createClient(env.url, env.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } }).auth;
  const checked = await auth.verifyOtp({ type: "recovery", token_hash: code });
  if (checked.error || !checked.data.user) return json({ error: "Este link venceu ou já foi usado. Peça um novo no WhatsApp." }, 410);
  let changed: { error: { code?: string } | null } = await auth.updateUser({ password });
  // An account with an authenticator cannot change the password from a link alone. The link proved the person;
  // entering the panel still asks for the app code.
  if (changed.error?.code === "insufficient_aal") changed = await createServiceClient().auth.admin.updateUserById(checked.data.user.id, { password });
  if (changed.error) { await auth.signOut({ scope: "local" }); return json({ error: "Não consegui salvar essa senha. Ela precisa ser diferente da anterior. Peça um novo link e tente outra." }, 422); }
  // Whoever was inside with the old password leaves.
  await auth.signOut({ scope: "global" });
  await createServiceClient().from("support_actions").insert({ profile_id: checked.data.user.id, action: "senha_trocada", result: "Nova senha criada pelo link" });
  return json({ ok: true });
}
