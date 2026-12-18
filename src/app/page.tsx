import type { Metadata } from "next";
import ConnectyHubHome from "@/components/marketing/connectyhub-home";
import { buildCanonicalUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
  alternates: { canonical: buildCanonicalUrl("/") },
  // Verify the public homepage without loading advertising scripts.
  other: {
    "llms-txt": buildCanonicalUrl("/llms.txt"),
    "google-adsense-account": "ca-pub-3757213808235943",
  },
};
export default function HomePage() { return <ConnectyHubHome />; }
