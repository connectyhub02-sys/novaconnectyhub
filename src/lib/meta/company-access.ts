import "server-only";
import { requireClientCompanyAccess, type ClientCompany } from "@/lib/client-os/companies";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { listOperationUnits, selectedOperationUnit } from "@/lib/admin/operation-units";


export async function getMetaWorkspace(options: {allowRestricted?:boolean} = {}) {
  const workspace = await getCurrentWorkspace(options);
  if (!workspace?.profile.isPlatformAdmin) return workspace;
  const unit = await selectedOperationUnit();
  return { ...workspace, organization: { id: unit.id, name: unit.name, slug: unit.slug, status: unit.status, planCode: "internal", role: "owner" } };
}

// This exception is restricted to the platform's own Meta workspace. It does
// not grant administrators access to arbitrary customer assets.
export async function requireMetaCompanyAccess(input: Parameters<typeof requireClientCompanyAccess>[0]): Promise<ClientCompany> {
  try { return await requireClientCompanyAccess(input); }
  catch (clientAccessError) {
    const client = input.client ?? createServiceClient();
    const profile = await client.from("profiles").select("is_platform_admin").eq("id", input.userId).maybeSingle();
    if (profile.error || !profile.data?.is_platform_admin) throw clientAccessError;
    const unit = (await listOperationUnits()).find(u => u.id === input.companyId);
    if (!unit) throw clientAccessError;
    return { id: unit.id, name: unit.name, slug: unit.slug, status: unit.status, planCode: "internal", role: "owner", brandLogoUrl: null, brandLogoAlt: null, createdAt: unit.created_at };
  }
}
