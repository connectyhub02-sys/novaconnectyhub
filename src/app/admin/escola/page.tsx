import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { AgentSchoolConsole } from "@/components/connectyhub-os/agent-school-console";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { listFormations, schoolActivities, schoolRoles } from "@/lib/admin/agent-school";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = { title: "Escola de Agentes | Admin OS" };

export default async function AgentSchoolPage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  const formations = await listFormations(createServiceClient());
  return (
    <ConnectyShell activeHref="/admin/escola" isPlatformAdmin mode="admin" userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}>
      <AgentSchoolConsole roles={schoolRoles} activities={schoolActivities} initialFormations={formations} />
    </ConnectyShell>
  );
}
