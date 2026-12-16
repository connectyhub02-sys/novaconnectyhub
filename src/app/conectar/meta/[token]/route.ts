import { NextResponse, type NextRequest } from "next/server";
import { getCurrentWorkspace, SELECTED_COMPANY_COOKIE } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { listClientCompanies } from "@/lib/client-os/companies";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { onboardingState, onboardingTokenHash } from "@/lib/connectyhub-api/meta-api-policy";
import { onboardingDestination, readOnboardingSession } from "@/lib/connectyhub-api/meta-onboarding";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const page = (title: string, text: string, status: number) => new NextResponse(
  `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | ConnectyHub</title>`
  + `<body style="font-family:system-ui,sans-serif;max-width:560px;margin:15vh auto;padding:0 20px;color:#0f172a"><h1 style="font-size:22px">${title}</h1><p style="color:#475569;line-height:1.5">${text}</p>`
  + `<p><a style="color:#2563eb" href="/dashboard">Ir para o painel ConnectyHub</a></p></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } },
);

/**
 * Hosted connection link: the company signs in, the link selects its company and sends it to the
 * panel screen that connects Meta. The API sees the result in GET /onboarding-sessions/{id}.
 */
export async function GET(request: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return page("Link inválido", "Confira se o endereço foi copiado inteiro.", 404);
  if (request.headers.get("purpose") === "prefetch" || request.headers.get("sec-purpose")?.includes("prefetch")) return new NextResponse(null, { status: 204 });
  const base = getAppBaseUrl();
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace) {
    const login = new URL("/login", base);
    login.searchParams.set("next", `/conectar/meta/${token}`);
    return NextResponse.redirect(login);
  }
  const client = createServiceClient();
  const session = await readOnboardingSession(client, { tokenHash: onboardingTokenHash(token) }).catch(() => null);
  if (!session) return page("Link inválido", "Este link não existe. Peça um novo a quem enviou.", 404);
  const state = onboardingState(session);
  if (state === "expired" || state === "cancelled") return page("Link expirado", "Peça um novo link a quem enviou.", 410);
  const company = (await listClientCompanies(workspace.user.id, client).catch(() => [])).find((item) => item.id === session.organization_id);
  if (!company || !["owner", "admin"].includes(company.role)) {
    return page("Sem acesso a esta empresa", "Entre com a conta do proprietário ou de um administrador da empresa que recebeu este link.", 403);
  }
  if (!session.opened_at) await client.from("connectyhub_meta_onboarding_sessions").update({ status: state === "completed" ? "completed" : "opened", opened_at: new Date().toISOString() }).eq("id", session.id).is("opened_at", null);
  const response = NextResponse.redirect(new URL(onboardingDestination(session.kind), base));
  response.cookies.set(SELECTED_COMPANY_COOKIE, company.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
