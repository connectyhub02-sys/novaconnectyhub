import { NextResponse, type NextRequest } from "next/server";
import { listClientCompanies } from "@/lib/client-os/companies";
import { getCurrentWorkspace, SELECTED_COMPANY_COOKIE } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Seletor de empresa do menu: lista as empresas da conta e grava a escolhida.
// O painel inteiro (exceto plano, faturas e créditos, que são da conta) passa a trabalhar nela.

export async function GET() {
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace) return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });
  if (workspace.profile.isPlatformAdmin) return NextResponse.json({ currentId: workspace.organization?.id ?? null, companies: [] });
  try {
    const companies = await listClientCompanies(workspace.user.id, createServiceClient());
    return NextResponse.json({
      currentId: workspace.organization?.id ?? null,
      accountId: workspace.accountOrganization?.id ?? null,
      companies: companies.map((company) => ({ id: company.id, name: company.name, logoUrl: company.brandLogoUrl })),
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar as empresas." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace) return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { companyId?: unknown };
  const companyId = typeof body.companyId === "string" ? body.companyId : "";
  const companies = await listClientCompanies(workspace.user.id, createServiceClient()).catch(() => null);
  if (!companies) return NextResponse.json({ error: "Não foi possível carregar as empresas." }, { status: 500 });
  const company = companies.find((row) => row.id === companyId);
  if (!company) return NextResponse.json({ error: "Escolha uma empresa da sua conta." }, { status: 404 });
  const response = NextResponse.json({ ok: true, companyId: company.id, name: company.name });
  response.cookies.set(SELECTED_COMPANY_COOKIE, company.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
