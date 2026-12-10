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

    return NextResponse.json({ consultationCredits, publishingService: await hasPublishingService(createServiceClient(),organization.id), billingAccess: { ...billingAccess, estimatedReplies } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Nao foi possivel carregar creditos." },
      { status: 500 },
    );
  }
}
