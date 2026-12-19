import { NextResponse, type NextRequest } from "next/server";
import { getCompanyActivity, readBusinessActivity, setCompanyActivity } from "@/lib/client-os/business-activity";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const editors = new Set(["owner", "admin"]);

// Business activity of the company the panel is working on. The whole team is trained for it.
export async function GET() {
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace) return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });
  const company = workspace.organization;
  if (workspace.profile.isPlatformAdmin || !company) return NextResponse.json({ companyId: null, activity: null, canEdit: false });
  const client = createServiceClient();
  const canEdit = editors.has(company.role);
  let activity = await getCompanyActivity(client, company.id);
  // Chosen at signup before the company existed.
  const pending = readBusinessActivity(workspace.user.user_metadata?.business_activity);
  if (!activity && pending && canEdit && company.id === workspace.accountOrganization?.id) {
    await setCompanyActivity(client, company.id, pending, true);
    activity = pending;
  }
  return NextResponse.json({ companyId: company.id, companyName: company.name, activity, canEdit });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Origem recusada." }, { status: 403 });
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace) return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });
  const company = workspace.organization;
  if (!company || workspace.profile.isPlatformAdmin) return NextResponse.json({ error: "Escolha uma empresa." }, { status: 400 });
  if (!editors.has(company.role)) return NextResponse.json({ error: "Só o dono ou um administrador da empresa muda o ramo." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { activity?: unknown } | null;
  const activity = readBusinessActivity(body?.activity);
  if (!activity) return NextResponse.json({ error: "Escolha um ramo de atuação da lista." }, { status: 400 });
  await setCompanyActivity(createServiceClient(), company.id, activity);
  return NextResponse.json({ companyId: company.id, activity });
}
