import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { AdminClientsTabs } from "@/components/connectyhub-os/admin-clients-tabs";
import { AdminCompanyProfiles } from "@/components/connectyhub-os/admin-company-profiles";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { listCompanyProfiles } from "@/lib/company-profile/admin";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = { title: "Como os clientes atendem | Admin OS", description: "Respostas da configuração inicial das empresas clientes." };

export default async function AdminClientAnswersPage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  const rows = await listCompanyProfiles(createServiceClient()).catch(() => null);
  return (
    <ConnectyShell activeHref="/admin/clientes" isPlatformAdmin mode="admin" userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}>
      <AdminClientsTabs active="respostas" />
      {rows ? <AdminCompanyProfiles rows={rows} /> : <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Não foi possível carregar as respostas. Atualize a página.</p>}
    </ConnectyShell>
  );
}
