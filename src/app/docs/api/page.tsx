import { IntelligenceDocs } from "@/components/connectyhub-os/intelligence-docs";
import type { Metadata } from "next";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import { ApiDocsReference } from "@/components/connectyhub-os/api-docs-reference";
import { JsonLd } from "@/components/seo/json-ld";
import { buildConnectyhubDocsCatalog } from "@/lib/connectyhub-api/docs-catalog";
import { connectyhubOpenApiSpec } from "@/lib/connectyhub-api/openapi";
import { buildApiDocsStructuredData } from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  title: "API WhatsApp, API de AI e Estúdio de Voz e Áudio AI | ConnectyHub",
  description:
    "Documentação pública da API WhatsApp, API de AI e Estúdio de Voz e Áudio AI ConnectyHub. Endpoints, clonagem privada, autenticação, créditos e OpenAPI JSON.",
  keywords: [
    "API WhatsApp ConnectyHub",
    "API de AI ConnectyHub",
    "API LLM",
    "documentacao API WhatsApp",
    "testar API WhatsApp",
    "webhook WhatsApp",
    "enviar mensagem WhatsApp API",
  ],
  alternates: { canonical: "/docs/api" },
  openGraph: {
    title: "API WhatsApp, API de AI e Estúdio de Voz e Áudio AI | ConnectyHub",
    description:
      "Integre WhatsApp e geração de IA: referência pública, exemplos e OpenAPI JSON de cada API.",
    url: "/docs/api",
    siteName: "ConnectyHub",
    locale: "pt_BR",
    type: "website",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "API WhatsApp, API de AI e Estúdio de Voz e Áudio AI | ConnectyHub",
    description:
      "Documentação pública da API WhatsApp, API de AI e Estúdio de Voz e Áudio AI, com exemplos e downloads OpenAPI JSON.",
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
      <div className="mx-auto max-w-6xl px-4 py-12"><IntelligenceDocs/></div>
    </main>
  );
}
