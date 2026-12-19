import type { Metadata } from "next";
import ConnectyHubHome from "@/components/marketing/connectyhub-home";
import { buildCanonicalUrl } from "@/lib/seo/site";
import { listStorefrontProducts } from "@/lib/platform-products-storefront";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  alternates: { canonical: buildCanonicalUrl("/") },
  // Verify the public homepage without loading advertising scripts.
  other: {
    "llms-txt": buildCanonicalUrl("/llms.txt"),
    "google-adsense-account": "ca-pub-3757213808235943",
  },
};

// The home is the ConnectyHub store: products for sale refresh every five minutes.
export const revalidate = 300;

export default async function HomePage() {
  const products = await listStorefrontProducts(createServiceClient(), 12).catch(() => []);
  return <ConnectyHubHome products={products} />;
}
