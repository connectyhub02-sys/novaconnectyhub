import type { MetadataRoute } from "next";

import { buildCanonicalUrl } from "@/lib/seo/site";
import { solutionPages } from "@/lib/seo/solution-pages";

type SitemapEntry = MetadataRoute.Sitemap[number];

export const runtime = "nodejs";
export const revalidate = 3600;

// Content revision dates, not the time the sitemap is requested or rebuilt.
const contentUpdatedAt: Record<string, string> = {
  "/": "2026-11-29T00:00:00-03:00",
  "/cadastro": "2026-11-29T00:00:00-03:00",
  "/solucoes": "2026-11-29T00:00:00-03:00",
  "/termos": "2026-11-29T00:00:00-03:00",
  "/exclusao-de-dados": "2026-11-29T00:00:00-03:00",
  "/solucoes/agente-ia-whatsapp": "2026-11-29T00:00:00-03:00",
  "/solucoes-personalizadas": "2026-09-08T00:00:00-03:00",
  "/docs/api": "2026-12-08T00:00:00-03:00",
  "/consultas-e-pesquisa": "2026-12-08T00:00:00-03:00",
};

const staticRoutes: Array<{
  path: string;
  changeFrequency: SitemapEntry["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/solucoes/producao-de-videos", changeFrequency: "monthly", priority: 0.9 },
  { path: "/solucoes", changeFrequency: "weekly", priority: 0.9 },
  { path: "/solucoes-personalizadas", changeFrequency: "monthly", priority: 0.9 },
  { path: "/consultas-e-pesquisa", changeFrequency: "monthly", priority: 0.9 },
  { path: "/docs/api/consultas", changeFrequency: "monthly", priority: 0.8 },
  { path: "/consultas-e-pesquisa/termos", changeFrequency: "yearly", priority: 0.3 },
  { path: "/docs/api", changeFrequency: "weekly", priority: 0.9 },
  { path: "/cadastro", changeFrequency: "monthly", priority: 0.8 },
  { path: "/privacidade", changeFrequency: "yearly", priority: 0.3 },
  { path: "/termos", changeFrequency: "yearly", priority: 0.3 },
  { path: "/exclusao-de-dados", changeFrequency: "yearly", priority: 0.25 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {

  const entries: SitemapEntry[] = [
    ...staticRoutes.map((route) => ({
      url: buildCanonicalUrl(route.path),
      ...(contentUpdatedAt[route.path] ? { lastModified: new Date(contentUpdatedAt[route.path]) } : {}),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...solutionPages.map((page) => ({
      url: buildCanonicalUrl(`/solucoes/${page.slug}`),
      ...(contentUpdatedAt[`/solucoes/${page.slug}`] ? { lastModified: new Date(contentUpdatedAt[`/solucoes/${page.slug}`]) } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.82,
    })),
  ];

  return dedupeSitemapEntries(entries);
}

function dedupeSitemapEntries(entries: SitemapEntry[]) {
  const byUrl = new Map<string, SitemapEntry>();

  for (const entry of entries) {
    if (!byUrl.has(entry.url)) {
      byUrl.set(entry.url, entry);
    }
  }

  return Array.from(byUrl.values());
}
