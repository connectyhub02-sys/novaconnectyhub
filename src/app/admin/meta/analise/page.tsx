import { notFound } from "next/navigation";
import { MetaInstagramOverview } from "@/components/connectyhub-os/meta-instagram-overview";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { getMetaWorkspace } from "@/lib/meta/company-access";

export const metadata = { title: "Análise orgânica | ConnectyHub" };

export default async function AdminInstagramPage() {
  const workspace = await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <div className="@container mx-auto w-full min-w-0 max-w-6xl p-4 sm:p-6">
    <PageHeader eyebrow="Divulgação" title="Análise orgânica" description="Veja o alcance do Instagram e do Facebook e compare suas publicações." />
    <MetaInstagramOverview admin userId={workspace.user.id} organizationId={workspace.organization.id} />
  </div>;
}
