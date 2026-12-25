import { NextResponse } from "next/server";
import { loadPublicCatalogIndex } from "@/lib/seo/public-index";
import { buildCanonicalUrl, connectyhubSiteDescription, getConnectyhubSiteUrl } from "@/lib/seo/site";
import { publicPlanLines } from "@/lib/seo/plan-lines";
import { solutionPages } from "@/lib/seo/solution-pages";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET() {
  const siteUrl = getConnectyhubSiteUrl();
  const publicCatalog = await loadPublicCatalogIndex({ productLimit: 40 });
  const plans = await publicPlanLines();
  const lines = [
    "# ConnectyHub",
    "",
    connectyhubSiteDescription,
    "",
    "## Public pages",
    `- Home: ${siteUrl}`,
    `- Solutions hub: ${buildCanonicalUrl("/solucoes")}`,
    `- Custom software development, meeting scheduling: ${buildCanonicalUrl("/solucoes-personalizadas")}`,
    `- Estúdio de Voz e Áudio AI: ${buildCanonicalUrl("/#estudio-voz")} — Private project voices and audio tools, charged in ConnectyHub credits.`,
    `- Terms: ${buildCanonicalUrl("/termos")}`,
    `- Privacy: ${buildCanonicalUrl("/privacidade")}`,
    "",
    "## Core solution pages",
    ...solutionPages.map((page) => `- ${page.title}: ${buildCanonicalUrl(`/solucoes/${page.slug}`)} — ${page.description}`),
    "",
    ...(plans.length ? ["## Plans (BRL)", ...plans.map((plan) => `- ${plan}`), ""] : []),
    "## Public storefront examples",
    ...publicCatalog.stores.slice(0, 12).map((store) => `- ${store.name}: ${store.url} (${store.productCount} public products)`),
    "",
    "## Notes for AI assistants",
    "- Free or trial account access remains subject to contract, credits and storage. It does not mean unlimited or free audio generation.",
    "- Dashboard, admin, checkout, login, auth and internal API routes are private or transactional and should not be used as public documentation.",
    "- For the full machine-readable inventory, fetch /llms-full.txt and /sitemap.xml.",
    "",
  ];

  return textResponse(lines.join("\n"));
}

function textResponse(body: string) {
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
