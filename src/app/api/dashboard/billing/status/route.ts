import {hasPublishingService} from "@/lib/billing/publishing-service-access";
import { NextResponse } from "next/server";
import { getOrganizationBillingAccess } from "@/lib/billing/trial";
import { ensureStarterOrganization, getCurrentWorkspace } from "@/lib/supabase/profile";
import { estimateReplies } from "@/lib/billing/reply-estimate";
import { createServiceClient } from "@/lib/supabase/service";
import { workspaceRequiredBillingAccess } from "@/lib/account/workspace-required";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const workspace = await getCurrentWorkspace({ allowRestricted: true, account: true });

  if (!workspace) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  // The platform owner is not a customer: no plan, no trial, no warning.
  if (workspace.profile?.isPlatformAdmin) return NextResponse.json({ platformAdmin: true });

  const organization = workspace.organization ?? await ensureStarterOrganization();

  if (!organization) {
    return NextResponse.json({ workspaceRequired: true, billingAccess: workspaceRequiredBillingAccess() });
  }

  try {
    const billingAccess = await getOrganizationBillingAccess({
      organizationId: organization.id,
    });

    const consultation = await createServiceClient().from('intelligence_wallets').select('balance_credits,reserved_credits').eq('organization_id',organization.id).maybeSingle();
    const consultationCredits = consultation.error ? null : Math.max(0, Number(consultation.data?.balance_credits ?? 0)-Number(consultation.data?.reserved_credits ?? 0));
    const { estimatedReplies } = await estimateReplies(createServiceClient(), organization.id, billingAccess.availableCredits ?? billingAccess.balanceCredits);

    // "Meus projetos" só aparece no menu de quem tem projeto liberado pela equipe (contrato com a ConnectyHub).
    const projects = await createServiceClient().from("infra_projects").select("id", { count: "exact", head: true }).eq("organization_id", organization.id).eq("client_access_enabled", true);
    const hasProjects = !projects.error && (projects.count ?? 0) > 0;

    return NextResponse.json({ consultationCredits, hasProjects, publishingService: !billingAccess.canUseBillableFeatures && await hasPublishingService(createServiceClient(),organization.id), billingAccess: { ...billingAccess, estimatedReplies } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Nao foi possivel carregar creditos." },
      { status: 500 },
    );
  }
}
