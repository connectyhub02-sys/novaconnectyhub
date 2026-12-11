import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClientStoreCenter } from "@/components/connectyhub-os/client-store-center";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { loadPublicStorefrontOrganization } from "@/lib/sales-catalog/public-storefront-loader";
import { loadStorefrontProSettings } from "@/lib/storefront-pro/server";
import { describeStoreDelivery } from "@/lib/storefront-pro/delivery-wizard";
import { listOrganizationLocations } from "@/lib/company-locations/server";
import { mapSalesCatalogShippingSettings } from "@/lib/client-os/sales-catalog";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Loja | ConnectyHub",
  description: "Ative, abra e edite a loja online da sua empresa.",
};

export default async function DashboardStorePage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=%2Fdashboard%2Floja");
  if (!workspace.organization) redirect("/dashboard/empresa");

  const client = createServiceClient();
  const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId: workspace.organization.id, client });
  const [settings, organization, shipping, locations] = await Promise.all([
    loadStorefrontProSettings({ client, organizationId: company.id, storeName: company.name }).catch(() => null),
    loadPublicStorefrontOrganization(company.id).catch(() => null),
    client.from("intelligence_memory").select("id, organization_id, title, content, metadata, created_at, updated_at")
      .eq("scope", "organization").eq("organization_id", company.id).eq("memory_type", "sales_catalog_shipping_settings")
      .order("updated_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => (data ? mapSalesCatalogShippingSettings(data as never) : null), () => null),
    listOrganizationLocations(client, company.id).catch(() => []),
  ]);

  return (
    <ConnectyShell
      activeHref="/dashboard/loja"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={workspace.organization.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <ClientStoreCenter
        company={company}
        initialEnabled={settings?.storeEnabled ?? true}
        loadFailed={!settings}
        storePath={organization ? `/loja/${encodeURIComponent(organization.slug ?? organization.id)}` : null}
        contractAvailable={organization?.storefrontAvailable ?? true}
        delivery={describeStoreDelivery(shipping, locations)}
      />
    </ConnectyShell>
  );
}
