import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { AdminClientsTabs } from "@/components/connectyhub-os/admin-clients-tabs";
import { AdminUsersConsole } from "@/components/connectyhub-os/admin-users-console";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getAdminUsersSnapshot } from "@/lib/admin/users";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { ArchivedCompaniesPanel } from "@/components/connectyhub-os/archived-companies-panel";
import { listArchivedCompanies } from "@/lib/admin/archived-companies";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  title: "Usuarios | Admin OS",
  description: "Gestao de usuarios registrados na plataforma ConnectyHub.",
};

export default async function AdminClientesPage() {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  const [snapshot, archived] = await Promise.all([getAdminUsersSnapshot(), listArchivedCompanies(createServiceClient()).catch(() => [])]);

  return (
    <ConnectyShell
      activeHref="/admin/clientes"
      isPlatformAdmin
      mode="admin"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}
    >
      <AdminClientsTabs active="contas" />
      <AdminUsersConsole initialSnapshot={snapshot} />
      <ArchivedCompaniesPanel companies={archived} />
    </ConnectyShell>
  );
}
