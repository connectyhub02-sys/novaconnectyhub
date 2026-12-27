import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { CreativeStudioTabs } from "@/components/connectyhub-os/creative-studio-tabs";
import { CreativeWorkbench } from "@/components/connectyhub-os/creative-workbench";

export const dynamic = "force-dynamic";
export const metadata = { title: "Estúdio de criativos | Administração" };

export default async function AdminCreativePage() {
  if (await requirePlatformAdmin() instanceof Response) notFound();
  const workspace = await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <CreativeStudioTabs companyId={workspace.organization.id} publicationsHref="/admin/redes-sociais/publicacoes"><CreativeWorkbench key={workspace.organization.id} brand="ConnectyHub" companyId={workspace.organization.id} shell="admin" /></CreativeStudioTabs>;
}
