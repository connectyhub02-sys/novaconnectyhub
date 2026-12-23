import { notFound } from "next/navigation";
import { connection } from "next/server";
import { pilotScope } from "@/lib/voice-pilot/access";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { VoicePilot } from "@/components/connectyhub-os/voice-pilot";
export default async function InternalCalls() {
  await connection();
  const scope = await pilotScope();
  if (!scope?.profile.isPlatformAdmin) notFound();
  return (
    <ConnectyShell
      activeHref="/admin/whatsapp/ligacoes"
      isPlatformAdmin
      mode="admin"
      userAvatarUrl={scope.profile.avatarUrl}
      userLabel={scope.profile.email ?? "ConnectyHub"}
    >
      <VoicePilot admin company={scope.name} org={scope.org} />
    </ConnectyShell>
  );
}
