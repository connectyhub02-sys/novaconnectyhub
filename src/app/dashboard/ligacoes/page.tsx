import { notFound, redirect } from "next/navigation";
import { pilotScope } from "@/lib/voice-pilot/access";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { VoicePilot } from "@/components/connectyhub-os/voice-pilot";
export const dynamic = "force-dynamic";
export const metadata = { title: "Ligações | ConnectyHub" };
export default async function Calls() {
  const scope = await pilotScope();
  if (!scope) notFound();
  if (scope.profile.isPlatformAdmin) redirect("/admin/whatsapp/ligacoes");
  return (
    <ConnectyShell
      activeHref="/dashboard/ligacoes"
      isPlatformAdmin={false}
      mode="client"
      workspaceName={scope.name}
      userAvatarUrl={scope.profile.avatarUrl}
      userLabel={scope.profile.email ?? undefined}
    >
      <VoicePilot company={scope.name} org={scope.org} />
    </ConnectyShell>
  );
}
