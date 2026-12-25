import { NextResponse } from "next/server";
import { loadPublicCatalogIndex } from "@/lib/seo/public-index";
import { buildCanonicalUrl, connectyhubSiteDescription, getConnectyhubSiteUrl } from "@/lib/seo/site";
import { publicPlanLines } from "@/lib/seo/plan-lines";
import { solutionPages } from "@/lib/seo/solution-pages";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET() {
  const siteUrl = getConnectyhubSiteUrl();
  const publicCatalog = await loadPublicCatalogIndex({ productLimit: 300 });
  const plans = await publicPlanLines();
  const lines = [
    "# ConnectyHub full public index",
    "",
    connectyhubSiteDescription,
    "",
    "## Canonical resources",
    `- Site: ${siteUrl}`,
    `- Sitemap: ${buildCanonicalUrl("/sitemap.xml")}`,
    `- Robots: ${buildCanonicalUrl("/robots.txt")}`,
    `- Custom software development: ${buildCanonicalUrl("/solucoes-personalizadas")} — Platforms, applications and systems designed with the business. Schedule a meeting; no public project prices.`,
    "",
    "## Solutions",
    ...solutionPages.flatMap((page) => [
      `### ${page.title}`,
      `URL: ${buildCanonicalUrl(`/solucoes/${page.slug}`)}`,
      `Description: ${page.description}`,
      `Direct answer: ${page.intentAnswer}`,
      ...page.sections.map((section) => `${section.title}: ${section.body}`),
      ...page.faqs.map((faq) => `Q: ${faq.question} A: ${faq.answer}`),
      `Keywords: ${page.keywords.join(", ")}`,
      "",
    ]),
    ...(plans.length ? ["## Plans (BRL)", ...plans.map((plan) => `- ${plan}`), ""] : []),
    "## Public stores",
    ...publicCatalog.stores.map((store) => `- ${store.name}: ${store.url} | Products: ${store.productsUrl} | Count: ${store.productCount}`),
    "",
    "## Public products",
    ...publicCatalog.products.map((product) => (
      `- ${product.title}: ${product.url} | Store: ${product.organizationName} | Category: ${product.category ?? "Produto"} | Price: ${product.price ?? "sob consulta"} ${product.currency}`
    )),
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
