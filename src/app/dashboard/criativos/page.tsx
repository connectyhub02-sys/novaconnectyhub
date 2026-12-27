import Link from "next/link";
import { redirect } from "next/navigation";
import { CreativeStudioTabs } from "@/components/connectyhub-os/creative-studio-tabs";
import { CreativeWorkbench } from "@/components/connectyhub-os/creative-workbench";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { getOrganizationBillingAccess } from "@/lib/billing/trial";
import { canDesign } from "@/lib/client-os/team";

export const dynamic = "force-dynamic";
export const metadata = { title: "Estúdio de criativos | ConnectyHub" };

export default async function CreativePage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=/dashboard/criativos");
  const org = workspace.organization;
  if (!org) redirect("/dashboard/empresa");
  const access = await getOrganizationBillingAccess({ organizationId: org.id });
  if (!canDesign(access.planCode, access.state, access.featureOverrides)) {
    return <section className="mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-semibold">Estúdio de criativos</h1>
      <p>O editor está indisponível para esta empresa. Confira a assinatura e a liberação do estúdio. A montagem manual não consome créditos de IA.</p>
      <div className="flex flex-wrap gap-2"><Link className="rounded-lg bg-blue-700 px-4 py-2 text-white" href="/dashboard/planos">Ver planos</Link>
        <Link className="rounded-lg border border-slate-200 px-4 py-2" href="/dashboard/redes-sociais/publicacoes">Ir a Publicações</Link></div>
    </section>;
  }
  return <CreativeStudioTabs companyId={org.id} publicationsHref="/dashboard/redes-sociais/publicacoes"><CreativeWorkbench key={org.id} brand={org.name} companyId={org.id} /></CreativeStudioTabs>;
}
