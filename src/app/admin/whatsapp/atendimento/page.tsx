import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { pilotScope } from "@/lib/voice-pilot/access";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { AdminWhatsappAtendimentoConsole } from "@/components/connectyhub-os/admin-whatsapp-atendimento-console";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getAdminLeadCrmWorkspace } from "@/lib/client-os/leads-crm";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  title: "WhatsApp Interno | ConnectyHub",
  description: "Agentes WhatsApp da propria operacao ConnectyHub vinculados aos setores internos.",
};

export default async function AdminWhatsappAtendimentoPage() {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  const client = createServiceClient();
  const leadWorkspace = await getAdminLeadCrmWorkspace({
    client,
    limit: 400,
    scope: "platform_internal",
  });

  return (
    <ConnectyShell
      activeHref="/admin/whatsapp/atendimento"
      isPlatformAdmin
      mode="admin"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}
    >
      {process.env.CONNECTY_VOICE_PILOT === "internal" && await pilotScope() && (
        <Link href="/admin/whatsapp/ligacoes" className="inline-flex mb-2 rounded-lg border px-3 py-1.5 text-sm text-blue-700">Ligações e Google · Piloto interno</Link>
      )}
      <AdminWhatsappAtendimentoConsole leadWorkspace={leadWorkspace} />
    </ConnectyShell>
  );
}
