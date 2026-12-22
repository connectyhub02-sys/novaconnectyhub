import { StoreUnavailable, storeUnavailableMetadata } from "@/components/checkout/store-unavailable";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicStorefront } from "@/components/checkout/public-storefront";
import { PublicStorefrontPro } from "@/components/storefront-pro/public-storefront-pro";
import { loadPublishedStorefrontPro } from "@/lib/storefront-pro/server";
import { liveConfigFromPageData } from "@/lib/storefront-pro/live-server";
import { createServiceClient } from "@/lib/supabase/service";
import { PublicTrackingContextBridge } from "@/components/tracking/public-tracking-context-bridge";
import { StorePushOptIn } from "@/components/storefront-pro/store-push-opt-in";
import {
  loadPublicStorefrontOrganization,
  loadPublicStorefrontPageData,
  readPublicStorefrontBrowserTrackingContext,
  resolvePublicStorefrontBranding,
} from "@/lib/sales-catalog/public-storefront-loader";

export const dynamic = "force-dynamic";

type StoreCartPageProps = {
  params: Promise<{ storeSlug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: StoreCartPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const organization = await loadPublicStorefrontOrganization(storeSlug);

  if (!organization) {
    return {
      title: "Carrinho | ConnectyHub",
      description: "Carrinho indisponivel.",
    };
  }

  if (!organization.storefrontAvailable) return storeUnavailableMetadata;
  const branding = resolvePublicStorefrontBranding(organization);

  return {
    title: `Carrinho | ${branding.displayName}`,
    description: `Finalize sua compra na loja ${branding.displayName}.`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function StoreCartPage({ params, searchParams }: StoreCartPageProps) {
  const { storeSlug } = await params;
  const data = await loadPublicStorefrontPageData({
    storeSlug,
    query: (await searchParams) ?? {},
    browserTracking: await readPublicStorefrontBrowserTrackingContext(),
  });

  if (!data) {
    notFound();
  }

  if ("unavailable" in data) return <StoreUnavailable />;

  // Vitrine Pro é o padrão; o visual anterior só aparece se a empresa escolheu voltar a ele no editor.
  const { config: proConfig, storeEnabled } = await loadPublishedStorefrontPro({ client: createServiceClient(), organizationId: data.organizationId, storeName: data.branding.displayName, initialConfig: liveConfigFromPageData(data) });
  if (!storeEnabled) return <StoreUnavailable />;
  const proHref = "/checkout";

  return (
    <>
      <script
        id="connecty-public-tracking-context"
        dangerouslySetInnerHTML={{
          __html: `window.__CONNECTYHUB_TRACKING_CONTEXT__=${safeJson(data.publicTrackingContext)};`,
        }}
      />
      <PublicTrackingContextBridge context={data.publicTrackingContext} />
      <StorePushOptIn storeSlug={data.storeSlug} storeName={data.branding.displayName} logoUrl={data.branding.logoUrl} inviteEnabled={false} />
      {proConfig ? (
        <PublicStorefrontPro tableHref={data.branding.tableHref} config={proConfig} products={data.products} storeSlug={data.storeSlug} tracking={data.tracking} initialHref={proHref} />
      ) : (
        <PublicStorefront initialSearch={typeof (await searchParams)?.q === "string" ? String((await searchParams)?.q) : ""}
          mode="shop"
          initialCartOpen
          storeSlug={data.storeSlug}
          branding={data.branding}
          storefront={data.storefront}
          products={data.products}
          tracking={data.tracking}
        />
      )}
    </>
  );
}

function safeJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
