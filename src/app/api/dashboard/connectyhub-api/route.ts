import { runGatewayAction } from "@/lib/connectyhub-api/workspace-action";
import { NextResponse, type NextRequest } from "next/server";
import {ensureClientApiClient,formatGatewayError,getClientGatewayState} from "@/lib/connectyhub-api/gateway";
import { assertUserFeatureAccess } from "@/lib/billing/access-control";
import { createServiceClient } from "@/lib/supabase/service";
import { ensureStarterOrganization, getCurrentWorkspace, type CurrentOrganization } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type WorkspaceContext = {
  userId: string;
  email: string | null;
  organization: CurrentOrganization;
  canManage: boolean;
};

export async function GET() {
  const context = await requireWorkspaceContext();

  if (context instanceof NextResponse) {
    return context;
  }

  try {
    const client = createServiceClient();
    await assertUserFeatureAccess({
      userId: context.userId,
      organizationId: context.organization.id,
      featureCode: "connectyhub_api",
      client,
    });

    await ensureClientApiClient({
      organizationId: context.organization.id,
      organizationName: context.organization.name,
      organizationSlug: context.organization.slug,
      contactEmail: context.email,
      actorId: context.userId,
      client,
    });

    const state = await getClientGatewayState({
      organizationId: context.organization.id,
      client,
    });

    return NextResponse.json({ ok: true, state, canManage: context.canManage });
  } catch (error) {
    const formatted = formatGatewayError(error);
    return NextResponse.json(formatted.body, { status: formatted.status });
  }
}

export async function POST(request: NextRequest) {
  const context = await requireWorkspaceContext();

  if (context instanceof NextResponse) {
    return context;
  }

  if (!context.canManage) {
    return NextResponse.json(
      { ok: false, error: { code: "workspace_admin_required", message: "Apenas owner/admin do workspace pode alterar a API WhatsApp." } },
      { status: 403 },
    );
  }

  return runGatewayAction(request,context);
}

async function requireWorkspaceContext(): Promise<WorkspaceContext | NextResponse> {
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    return NextResponse.json({ ok: false, error: { code: "unauthenticated", message: "Faca login para acessar a API WhatsApp." } }, { status: 401 });
  }

  if (!workspace.profile.isPlatformAdmin) return NextResponse.json({error:"Acesso exclusivo da plataforma."},{status:403});
  const organization = workspace.organization ?? await ensureStarterOrganization();

  if (!organization) {
    return NextResponse.json(
      { ok: false, error: { code: "missing_workspace", message: "Cadastre uma empresa antes de ativar a API WhatsApp." } },
      { status: 422 },
    );
  }

  return {
    userId: workspace.user.id,
    email: workspace.profile.email,
    organization,
    canManage: workspace.profile.isPlatformAdmin || isOrganizationManager(organization.role),
  };
}

function isOrganizationManager(role: string) {
  return role === "owner" || role === "admin";
}
