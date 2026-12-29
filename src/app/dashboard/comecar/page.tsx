import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CompanySetupWizard } from "@/components/connectyhub-os/company-setup-wizard";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Como atendo | ConnectyHub",
  description: "Configuração da empresa e do atendimento.",
};

export default async function CompanySetupPage({ searchParams }: { searchParams: Promise<{ revisar?: string }> }) {
  const [workspace, query] = await Promise.all([getCurrentWorkspace(), searchParams]);
  if (!workspace) redirect("/login?next=%2Fdashboard%2Fcomecar");
  if (!workspace.organization) redirect("/dashboard/empresa");
  return (
    <ConnectyShell
      activeHref="/dashboard/comecar"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={workspace.organization.name}
    >
      <CompanySetupWizard key={workspace.organization.id} review={query.revisar === "1"} />
    </ConnectyShell>
  );
}
