import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StorefrontPreviewClient } from "@/components/storefront-pro/editor/preview-client";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { storefrontProDemoConfig, storefrontProDemoProducts } from "@/lib/storefront-pro/demo-config";
import { loadStorefrontProEditorData } from "@/lib/storefront-pro/live-server";
import { loadStorefrontProSettings } from "@/lib/storefront-pro/server";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

// Prévia usada dentro do editor da loja (iframe). Recebe a configuração do
// editor por mensagem e não grava nada. Com ?fonte=empresa usa os produtos
// reais da empresa logada; sem isso, os da demonstração.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Prévia da loja",
  robots: { index: false, follow: false },
};

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function StorefrontEditorPreviewPage({ searchParams }: Props) {
  const fromCompany = (await searchParams)?.fonte === "empresa";
  const workspace = fromCompany || process.env.NODE_ENV === "production" ? await getCurrentWorkspace() : null;
  if (process.env.NODE_ENV === "production" && !workspace) notFound();

  if (fromCompany) {
    if (!workspace?.organization) notFound();
    const client = createServiceClient();
    const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId: workspace.organization.id, client });
    const live = await loadStorefrontProEditorData({ organizationId: company.id, storeName: company.name });
    // Começa pelo layout salvo (miniatura da página Loja); o editor substitui pela versão em edição.
    const saved = await loadStorefrontProSettings({ client, organizationId: company.id, storeName: company.name, initialConfig: live.initialConfig }).catch(() => null);
    return (
      <StorefrontPreviewClient
        initialConfig={saved?.config ?? live.initialConfig}
        products={live.products}
        live={live.storeSlug ? { organizationId: company.id, storeSlug: live.storeSlug } : null}
      />
    );
  }
  return <StorefrontPreviewClient initialConfig={storefrontProDemoConfig} products={storefrontProDemoProducts} live={null} />;
}
