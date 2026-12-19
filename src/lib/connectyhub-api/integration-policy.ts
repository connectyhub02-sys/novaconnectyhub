export const integrationScopes = {
  "google:analytics:read": "Google Analytics 4",
  "google:search:read": "Search Console",
  "google:ads:read": "Google Ads",
  "google:merchant:read": "Merchant Center",
  "google:tagmanager:read": "Tag Manager",
  "google:merchant:sync": "Merchant Center · sincronizar produtos e remoções",
  "google:tagmanager:publish": "Tag Manager · publicar a versão preparada",
  "bing:read": "Bing Webmaster Tools",
  "youtube:read": "YouTube · vídeos e métricas",
  "youtube:publish": "YouTube · enviar, revisar e aprovar publicação",
} as const;
export type IntegrationScope = keyof typeof integrationScopes;

export function selectedIntegrationScopes(input: unknown, readOnly: boolean): IntegrationScope[] {
  if (!Array.isArray(input) || !input.length || input.some(s =>
    typeof s !== "string" || !Object.hasOwn(integrationScopes, s) || (readOnly && !s.endsWith(":read"))
  )) throw Error("Selecione permissões válidas para esta chave.");
  const selected = new Set<IntegrationScope>(input);
  if (selected.has("google:merchant:sync")) selected.add("google:merchant:read");
  if (selected.has("google:tagmanager:publish")) selected.add("google:tagmanager:read");
  return [...selected];
}

export const integrationRoutes = {
  analytics: ["GET", "google:analytics:read", "Relatório da propriedade GA4 selecionada"],
  search: ["GET", "google:search:read", "Desempenho do site no Search Console"],
  ads: ["GET", "google:ads:read", "Campanhas do anunciante nos últimos 30 dias, até 100 por custo"],
  merchant: ["GET", "google:merchant:read", "Situação da loja, produtos e pendências"],
  tagmanager: ["GET", "google:tagmanager:read", "Contêiner selecionado e estado de publicação na ConnectyHub"],
  "merchant-sync": ["POST", "google:merchant:sync", "Sincronizar a fonte preparada, inclusive remoções de ofertas gerenciadas"],
  "tagmanager-publish": ["POST", "google:tagmanager:publish", "Publicar a versão preparada no painel sem instalar tags no site"],
  bing: ["GET", "bing:read", "Relatório do site verificado no Bing"],
  youtube: ["GET", "youtube:read", "Vídeos do canal com paginação"],
  "youtube-insights": ["GET", "youtube:read", "Métricas de um vídeo do canal, conforme disponibilidade"],
  "youtube-media": ["POST", "youtube:publish", "Enviar MP4 de até 100 MiB à biblioteca da empresa"],
  "youtube-draft": ["POST", "youtube:publish", "Criar rascunho para o YouTube"],
  "youtube-review": ["GET", "youtube:publish", "Conferir rascunho, revisão e canal antes de aprovar"],
  "youtube-approve": ["POST", "youtube:publish", "Aprovar agora ou agendar de 1 minuto a 28 dias"],
  "youtube-status": ["GET", "youtube:publish", "Consultar a entrega no YouTube"],
} as const satisfies Record<string, readonly ["GET" | "POST", IntegrationScope, string]>;
export type IntegrationRoute = keyof typeof integrationRoutes;

export function requiredIntegrationScopes(service: IntegrationRoute): IntegrationScope[] {
  return selectedIntegrationScopes([integrationRoutes[service][1]], false);
}
