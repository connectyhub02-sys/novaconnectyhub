import "server-only";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { HEAD_OFFICE_SLUG } from "@/lib/admin/operation-units";
import { createServiceClient } from "@/lib/supabase/service";
export async function pilotScope() {
  const mode = process.env.CONNECTY_VOICE_PILOT;
  if (mode !== "all" && mode !== "internal") return null;
  const w = await getOperationWorkspace();
  if (!w?.organization) return null;
  const { organization: o, profile } = w;
  if (!["active", "trial"].includes(o.status)) return null;
  if (profile.isPlatformAdmin) {
    if (
      o.planCode !== "internal" ||
      o.status !== "active" ||
      (mode === "internal" && o.slug !== HEAD_OFFICE_SLUG)
    )
      return null;
  } else if (
    mode !== "all" ||
    o.planCode === "internal" ||
    o.slug === HEAD_OFFICE_SLUG
  )
    return null;
  return {
    db: createServiceClient(),
    org: o.id,
    name: o.name,
    user: w.user.id,
    profile: w.profile,
  };
}
export type Scope = NonNullable<Awaited<ReturnType<typeof pilotScope>>>;
export const pilotPath = (admin: boolean) =>
  admin ? "/admin/whatsapp/ligacoes" : "/dashboard/ligacoes";
