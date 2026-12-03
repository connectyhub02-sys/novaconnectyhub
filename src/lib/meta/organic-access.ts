import "server-only";
import { getMetaWorkspace, requireMetaCompanyAccess } from "./company-access";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { resolveDashboardCompanyId } from "@/lib/client-os/dashboard-route-scope";
import {assertBillableAccess} from "@/lib/billing/trial";
import { assertPublishingWrite } from "@/lib/billing/publishing-service-access";
import { assertOrganicPublishingAccess } from "./organic-publishing-access";
import { metaFeatureLaunchPaused } from "./launch-status";
import { readMetaReviewAccess } from "@/lib/auth/meta-review-access";

export class OrganicAccessError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function metaOrganicAccess(request: Request, options: { pauseCampaignOnly?: boolean; publishing?:boolean } = {}) {
  const requested = new URL(request.url).searchParams.get("companyId");
  let workspace = requested ? await getCurrentWorkspace({allowRestricted:options.publishing===true}) : await getMetaWorkspace({allowRestricted:options.publishing===true});
  if (!workspace) throw new OrganicAccessError("Sessão obrigatória.", 401);
  if (requested && workspace.profile.isPlatformAdmin && requested !== workspace.organization?.id) {
    const internal = await getMetaWorkspace({allowRestricted:options.publishing===true});
    if (internal?.organization?.id === requested) workspace = internal;
  }
  const organizationId = requested ? resolveDashboardCompanyId({ workspace, requestedCompanyId: requested }) : workspace.organization?.id;
  if (!organizationId) throw new OrganicAccessError("Selecione a empresa.", 422);
  const client = createServiceClient();
  const company = await requireMetaCompanyAccess({publishing:options.publishing===true, client, userId: workspace.user.id, companyId: organizationId });
  if (options.pauseCampaignOnly) return {client,organizationId,company,workspace,selectedAccountOnly:Boolean(readMetaReviewAccess(workspace.user))};
  if (metaFeatureLaunchPaused) throw new OrganicAccessError("Publicações Meta temporariamente indisponível.", 403);
  const {entitlement} = await assertOrganicPublishingAccess(client,organizationId);
  if (!entitlement.allowed) throw new OrganicAccessError(entitlement.description, 403);
  if(options.publishing)await assertPublishingWrite({client,organizationId});else await assertBillableAccess({client,organizationId});
  return { client, organizationId, company, workspace, selectedAccountOnly: Boolean(readMetaReviewAccess(workspace.user)) };
}
