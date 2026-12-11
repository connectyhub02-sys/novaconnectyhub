import "server-only";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { resolveDashboardCompanyId } from "@/lib/client-os/dashboard-route-scope";
import { createServiceClient } from "@/lib/supabase/service";
import { readMetaReviewAccess } from "@/lib/auth/meta-review-access";
import { readLinkedinReviewAccess } from "@/lib/auth/linkedin-review-access";
import { assertPublishingWrite as assertBillableAccess } from "@/lib/billing/publishing-service-access";
import { socialNetworkVisible, type SocialShell } from "./policy";

export class SocialAccessError extends Error {
  constructor(message: string, public status = 403) { super(message); }
}
export async function socialAccess(shell: SocialShell, requestedCompanyId?: string | null, write = false, metaReadNetwork?: string) {
  const workspace = shell === "admin" ? await getMetaWorkspace({allowRestricted:true}) : await getCurrentWorkspace({allowRestricted:true});
  if (!workspace) throw new SocialAccessError("Entre na sua conta para continuar.", 401);
  if (shell === "admin" && !workspace.profile.isPlatformAdmin) throw new SocialAccessError("Acesso administrativo necessário.");
  if (metaReadNetwork && !socialNetworkVisible(metaReadNetwork, shell)) throw new SocialAccessError("X é exclusivo do painel administrativo da ConnectyHub.");
  const review = readMetaReviewAccess(workspace.user);
  const linkedinReview = readLinkedinReviewAccess(workspace.user);
  if (linkedinReview && (!linkedinReview.active || shell !== 'client' || (metaReadNetwork && metaReadNetwork !== 'linkedin'))) throw new SocialAccessError('Esta conta é exclusiva para avaliação LinkedIn.');
  if (review && (!review.active || shell !== 'client' || write || !['facebook','instagram'].includes(metaReadNetwork ?? ''))) throw new SocialAccessError("Esta conta é exclusiva para avaliação Meta.");
  const organizationId = resolveDashboardCompanyId({ workspace, requestedCompanyId });
  if (linkedinReview && organizationId !== linkedinReview.organizationId) throw new SocialAccessError('A avaliação está restrita à empresa autorizada.');
  if (review && organizationId !== review.organizationId) throw new SocialAccessError("A avaliação está restrita à empresa autorizada.");
  const client = createServiceClient();
  const company = await requireMetaCompanyAccess({publishing:true, client, userId: workspace.user.id, companyId: organizationId });
  const canManage = !review && ["owner", "admin"].includes(company.role);
  if (write) {
    if (!canManage) throw new SocialAccessError("Somente gestores podem alterar as conexões.");
    await assertBillableAccess({ client, organizationId });
  }
  return { workspace, client, company, organizationId, canManage, shell };
}
