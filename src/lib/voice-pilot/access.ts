import "server-only";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { HEAD_OFFICE_SLUG } from "@/lib/admin/operation-units";
import { createServiceClient } from "@/lib/supabase/service";
export async function pilotScope() {
  if (process.env.CONNECTY_VOICE_PILOT !== "internal") return null;
  const w = await getOperationWorkspace();
  if (
    !w?.profile.isPlatformAdmin ||
    w.organization?.slug !== HEAD_OFFICE_SLUG ||
    w.organization.planCode !== "internal" ||
    w.organization.status !== "active"
  )
    return null;
  return {
    db: createServiceClient(),
    org: w.organization.id,
    user: w.user.id,
    profile: w.profile,
  };
}
export type Scope = NonNullable<Awaited<ReturnType<typeof pilotScope>>>;
export const pilotPath = "/admin/whatsapp/ligacoes";
