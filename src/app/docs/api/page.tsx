import type { Metadata } from "next";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import { ApiDocsReference } from "@/components/connectyhub-os/api-docs-reference";
import { JsonLd } from "@/components/seo/json-ld";
import { buildConnectyhubDocsCatalog } from "@/lib/connectyhub-api/docs-catalog";
import { connectyhubOpenApiSpec } from "@/lib/connectyhub-api/openapi";
import { buildApiDocsStructuredData } from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  title: "APIs de WhatsApp, Meta, IA, Voz e Consultas | ConnectyHub",
  description:
    "Documentação pública das APIs de WhatsApp, Meta, IA, Voz e Consultas ConnectyHub. Endpoints, clonagem privada, autenticação, créditos e OpenAPI JSON.",
  keywords: [
    "API WhatsApp ConnectyHub",
    "API de IA ConnectyHub",
    "API oficial Meta",
    "Instagram Direct e Messenger",
    "MCP ConnectyHub",
    "API LLM",
    "documentacao API WhatsApp",
    "testar API WhatsApp",
    "webhook WhatsApp",
    "enviar mensagem WhatsApp API",
  ],
  alternates: { canonical: "/docs/api" },
  openGraph: {
    title: "APIs de WhatsApp, Meta, IA, Voz e Consultas | ConnectyHub",
    description:
      "Integre WhatsApp, Instagram, Facebook, IA, voz e consultas com exemplos, MCP e OpenAPI.",
    url: "/docs/api",
    siteName: "ConnectyHub",
    locale: "pt_BR",
    type: "website",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "APIs de WhatsApp, Meta, IA, Voz e Consultas | ConnectyHub",
    description:
      "Documentação pública das APIs de WhatsApp, Meta, IA, Voz e Consultas, com exemplos e downloads OpenAPI JSON.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const docsCatalog = buildConnectyhubDocsCatalog(connectyhubOpenApiSpec);

export default function ApiDocsPage() {
  return (
    <main className="min-h-screen bg-[#05070a] text-slate-100">
      <JsonLd
        id="connectyhub-api-docs-jsonld"
        data={buildApiDocsStructuredData({
          endpointCount: docsCatalog.stats.endpoints,
          groupCount: docsCatalog.stats.groups,
          schemaCount: docsCatalog.stats.schemas,
        })}
      />
      <PublicSiteHeader active="api" fixed />
      <ApiDocsReference catalog={docsCatalog} />
    </main>
  );
}
