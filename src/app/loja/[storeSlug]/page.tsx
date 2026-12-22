import { StoreUnavailable, storeUnavailableMetadata } from "@/components/checkout/store-unavailable";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicStorefront } from "@/components/checkout/public-storefront";
import { PublicStorefrontPro } from "@/components/storefront-pro/public-storefront-pro";
import { loadPublishedStorefrontPro } from "@/lib/storefront-pro/server";
import { liveConfigFromPageData } from "@/lib/storefront-pro/live-server";
import { createServiceClient } from "@/lib/supabase/service";
import { JsonLd } from "@/components/seo/json-ld";
import { PublicTrackingContextBridge } from "@/components/tracking/public-tracking-context-bridge";
import { StorePushOptIn } from "@/components/storefront-pro/store-push-opt-in";
import {
  loadPublicStorefrontOrganization,
  loadPublicStorefrontPageData,
  readPublicStorefrontBrowserTrackingContext,
  resolvePublicStorefrontBranding,
} from "@/lib/sales-catalog/public-storefront-loader";
import { buildStorefrontStructuredData } from "@/lib/seo/structured-data";
import { toAbsoluteUrl } from "@/lib/seo/site";
import { storefrontAdsenseMetadata } from "@/lib/google/adsense-platform";

export const dynamic = "force-dynamic";

type StorePageProps = {
  params: Promise<{ storeSlug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: StorePageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const organization = await loadPublicStorefrontOrganization(storeSlug);

  if (!organization) {
    return {
      title: "Loja | ConnectyHub",
      description: "Loja indisponivel.",
    };
  }

  if (!organization.storefrontAvailable) return storeUnavailableMetadata;
  const branding = resolvePublicStorefrontBranding(organization);
  const description = `Compre produtos da ${branding.displayName} com checkout seguro e atendimento no WhatsApp.`;
  const imageUrl = toAbsoluteUrl(branding.logoUrl);
  const canonical = `/loja/${encodeURIComponent(organization.slug ?? organization.id)}`;

  return {
    title: `${branding.displayName} | Loja`,
    description,
    alternates: { canonical },
    other: await storefrontAdsenseMetadata(organization.id),
    openGraph: {
      title: `${branding.displayName} | Loja`,
      description,
      url: canonical,
      siteName: "ConnectyHub",
      locale: "pt_BR",
      type: "website",
      images: imageUrl ? [{ url: imageUrl, alt: branding.logoAlt }] : ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${branding.displayName} | Loja`,
      description,
      images: imageUrl ? [imageUrl] : ["/opengraph-image"],
    },
    pinterest: {
      richPin: true,
    },
  };
}

export default async function StorePage({ params, searchParams }: StorePageProps) {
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
  const q = typeof (await searchParams)?.q === "string" ? String((await searchParams)?.q).trim() : "";
  const proHref = q ? `/busca/${encodeURIComponent(q)}` : null;

  return (
    <>
      <JsonLd
        id="connectyhub-storefront-jsonld"
        data={buildStorefrontStructuredData({
          storeSlug: data.storeSlug,
          displayName: data.branding.displayName,
          description:
            data.storefront.headerText
            ?? `Produtos selecionados pela ${data.branding.displayName}, com atendimento pelo WhatsApp e checkout seguro pela ConnectyHub.`,
          logoUrl: data.branding.logoUrl,
          pagePath: `/loja/${encodeURIComponent(data.storeSlug)}`,
          products: data.products.map((product) => ({
            id: product.id,
            title: product.title,
            description: product.description,
            category: product.category,
            priceCents: product.priceCents,
            foodComposition: product.foodComposition,
            coverUrl: product.coverUrl,
            stockLabel: product.stockLabel,
          })),
        })}
      />
      <script
        id="connecty-public-tracking-context"
        dangerouslySetInnerHTML={{
          __html: `window.__CONNECTYHUB_TRACKING_CONTEXT__=${safeJson(data.publicTrackingContext)};`,
        }}
      />
      <PublicTrackingContextBridge context={data.publicTrackingContext} />
      <StorePushOptIn storeSlug={data.storeSlug} storeName={data.branding.displayName} logoUrl={data.branding.logoUrl} />
      {proConfig ? (
        <PublicStorefrontPro tableHref={data.branding.tableHref} config={proConfig} products={data.products} storeSlug={data.storeSlug} tracking={data.tracking} initialHref={proHref} />
      ) : (
        <PublicStorefront initialSearch={typeof (await searchParams)?.q === "string" ? String((await searchParams)?.q) : ""}
          mode="home"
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
