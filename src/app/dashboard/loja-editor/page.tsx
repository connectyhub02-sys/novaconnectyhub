import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PanelStorefrontEditor } from "@/components/storefront-pro/editor/panel-editor";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { loadStorefrontProEditorData } from "@/lib/storefront-pro/live-server";
import { defaultStorefrontProConfig, loadStorefrontProSettings } from "@/lib/storefront-pro/server";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editor da loja | ConnectyHub",
  description: "Personalize o layout da sua loja: menus, banners, carrosséis, páginas, rodapé e cores.",
};

export default async function StorefrontEditorPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=%2Fdashboard%2Floja-editor");
  if (!workspace.organization) redirect("/dashboard/empresa");

  const client = createServiceClient();
  const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId: workspace.organization.id, client });
  const live = await loadStorefrontProEditorData({ organizationId: company.id, storeName: company.name });
  const settings = await loadStorefrontProSettings({ client, organizationId: company.id, storeName: company.name, initialConfig: live.initialConfig });

  return (
    <PanelStorefrontEditor
      initialConfig={settings.config}
      defaultConfig={live.initialConfig ?? defaultStorefrontProConfig(company.name)}
      initialRevision={settings.revision}
      initialPublished={settings.published}
      products={live.products}
      storeUrl={live.storeSlug ? `/loja/${encodeURIComponent(live.storeSlug)}` : null}
    />
  );
}
