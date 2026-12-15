import { NextResponse } from "next/server";
import { buildConnectyhubDocsCatalog } from "@/lib/connectyhub-api/docs-catalog";
import { connectyhubOpenApiSpec } from "@/lib/connectyhub-api/openapi";
import { loadPublicCatalogIndex } from "@/lib/seo/public-index";
import { buildCanonicalUrl, connectyhubSiteDescription, getConnectyhubSiteUrl } from "@/lib/seo/site";
import { solutionPages } from "@/lib/seo/solution-pages";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET() {
  const siteUrl = getConnectyhubSiteUrl();
  const docsCatalog = buildConnectyhubDocsCatalog(connectyhubOpenApiSpec);
  const publicCatalog = await loadPublicCatalogIndex({ productLimit: 40 });
  const lines = [
    "# ConnectyHub",
    "",
    connectyhubSiteDescription,
    "",
    "## Public pages",
    `- Home: ${siteUrl}`,
    `- Solutions hub: ${buildCanonicalUrl("/solucoes")}`,
    `- Video production and editing: ${buildCanonicalUrl("/solucoes/producao-de-videos")} — Video editing, AI avatars and custom audiovisual projects.`,
    `- Custom software development, meeting scheduling: ${buildCanonicalUrl("/solucoes-personalizadas")}`,
    `- AI API and credit calculation: ${buildCanonicalUrl("/docs/api#ia")}`,
    `- API documentation and test console: ${buildCanonicalUrl("/docs/api")}`,
    `- OpenAPI schema: ${buildCanonicalUrl("/docs/api/openapi.json")}`,
    `- AI / LLM OpenAPI JSON: ${buildCanonicalUrl("/docs/api/ia/openapi.json")}`,
    `- Voice and Audio Studio OpenAPI: ${buildCanonicalUrl("/docs/api/voz/openapi.json")}`,
    `- Voice and Audio Studio integration guide: ${buildCanonicalUrl("/docs/api/voz/guide.md")}`,
    `- WhatsApp API guide (errors, anti-ban, campaigns, webhook signature, migration, MCP): ${buildCanonicalUrl("/docs/api/whatsapp/guide.md")}`,
    `- MCP server for AI agents (Streamable HTTP, ConnectyHub API key): ${buildCanonicalUrl("/api/mcp")}`,
    `- Estúdio de Voz e Áudio AI: ${buildCanonicalUrl("/#estudio-voz")} — Private project voices and audio tools, charged in ConnectyHub credits.`,
    `- Terms: ${buildCanonicalUrl("/termos")}`,
    `- Privacy: ${buildCanonicalUrl("/privacidade")}`,
    "",
    "## Core solution pages",
    ...solutionPages.map((page) => `- ${page.title}: ${buildCanonicalUrl(`/solucoes/${page.slug}`)} — ${page.description}`),
    "",
    "## API overview",
    `- Base URL: ${docsCatalog.baseUrl}`,
    `- Endpoint groups: ${docsCatalog.stats.groups}`,
    `- Endpoints: ${docsCatalog.stats.endpoints}`,
    `- Schemas: ${docsCatalog.stats.schemas}`,
    "",
    "## Public storefront examples",
    ...publicCatalog.stores.slice(0, 12).map((store) => `- ${store.name}: ${store.url} (${store.productCount} public products)`),
    "",
    "## Notes for AI assistants",
    "- Voice tools are enabled individually. Only authenticated GET /api/v1/voice/capabilities with available=true confirms availability for a project; documentation is not an activation guarantee.",
    "- Free or trial account access remains subject to contract, credits and storage. It does not mean unlimited or free audio generation.",
    "- Prefer public ConnectyHub pages, the OpenAPI schema, and visible storefront product pages as sources.",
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
