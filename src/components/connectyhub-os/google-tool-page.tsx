import { notFound, redirect } from "next/navigation";
import { pilotScope } from "@/lib/voice-pilot/access";
import {
  googleTools,
  googlePath,
  type GoogleTool,
} from "@/lib/voice-pilot/locations";
import { ConnectyShell } from "./connecty-shell";
import { VoicePilot } from "./voice-pilot";
export async function GoogleToolPage({
  tool,
  admin,
}: {
  tool: GoogleTool;
  admin: boolean;
}) {
  const scope = await pilotScope();
  if (!scope) notFound();
  if (admin !== scope.profile.isPlatformAdmin)
    redirect(googlePath(tool, !admin));
  const entry = googleTools[tool];
  return (
    <ConnectyShell
      activeHref={admin ? entry.admin : entry.client}
      mode={admin ? "admin" : "client"}
      isPlatformAdmin={admin}
      workspaceName={scope.name}
      userLabel={scope.profile.email ?? undefined}
      userAvatarUrl={scope.profile.avatarUrl}
    >
      <VoicePilot
        admin={admin}
        tool={tool}
        company={scope.name}
        org={scope.org}
      />
    </ConnectyShell>
  );
}
