import "server-only";

import { NextResponse } from "next/server";
import { needsSecondStep } from "@/lib/auth/second-step";
import { isSupabaseAuthConfigured } from "./env";
import { actingAdmin, actingUser } from "./acting-admin";
import { createClient } from "./server";
import { createServiceClient } from "./service";

export async function requirePlatformAdmin() {
  if (!isSupabaseAuthConfigured()) {
    return NextResponse.json({ error: "Supabase Auth nao configurado." }, { status: 503 });
  }

  if (actingAdmin()) {
    const acting = await actingUser();
    return acting
      ? { supabase: createServiceClient(), userId: acting.id }
      : NextResponse.json({ error: "Apenas administradores da plataforma podem executar esta acao." }, { status: 403 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  if (await needsSecondStep(supabase, user)) {
    return NextResponse.json({ error: "Confirme o código do aplicativo autenticador.", code: "second_step_required" }, { status: 403 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", user.id)
    .maybeSingle<{ is_platform_admin: boolean | null }>();

  if (!profile?.is_platform_admin) {
    return NextResponse.json({ error: "Apenas administradores da plataforma podem executar esta acao." }, { status: 403 });
  }

  return { supabase, userId: user.id };
}
