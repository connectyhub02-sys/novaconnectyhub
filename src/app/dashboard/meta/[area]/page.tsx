import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { MetaInstagramOverview } from "@/components/connectyhub-os/meta-instagram-overview";
import { MetaSocialInbox } from "@/components/connectyhub-os/meta-social-inbox";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { metaWorkspaceItems } from "@/lib/meta/workspace-navigation";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  return { title: `${metaWorkspaceItems.find((item) => item.key === area)?.label ?? "Meta"} | ConnectyHub` };
}
export default async function MetaArea({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  await connection();
  const { area } = await params;
  if (area === "calendario") redirect("/dashboard/redes-sociais/calendario");
  if (area === "criativos") redirect("/dashboard/redes-sociais/biblioteca");
  if (area === "campanhas") redirect("/dashboard/chat-meta?tab=campaigns");
  if (area === "agentes") redirect("/dashboard/whatsapp");
  if (area === "modelos") redirect("/dashboard/chat-meta?tab=models");
  if (
    !["analise", "atendimento"].includes(
      area,
    )
  )
    notFound();
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=/dashboard/meta");
  if (!workspace.organization) redirect("/dashboard/empresa");
  const company = await requireClientCompanyAccess({
    userId: workspace.user.id,
    companyId: workspace.organization.id,
  });
  const title =
    metaWorkspaceItems.find((item) => item.key === area)?.label ?? "Meta";
  return (
    <ConnectyShell
      mode="client"
      activeHref={`/dashboard/meta/${area}`}
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={company.name}
    >
      <div className={area === "analise" ? "@container mx-auto w-full min-w-0 max-w-6xl p-4 sm:p-6" : undefined}>
      <PageHeader
        eyebrow={area === "analise" ? "Anúncios e resultados" : "Atendimento"}
        title={title}
        description={area === "analise" ? "Perfil e publicações do Instagram conectado. Métricas avançadas dependem das permissões da Meta." : undefined}
      />
      {area === "analise" && (
        <>
          <MetaInstagramOverview
            userId={workspace.user.id}
            organizationId={company.id}
          />
        </>
      )}
      {area === "atendimento" && <MetaSocialInbox />}
      </div>
    </ConnectyShell>
  );
}
