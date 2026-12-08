export interface ExternalProviderDescriptor {
  id: "brasilapi" | "bigdatacorp" | "serpapi";
  name: string;
  enabled: boolean;
  requiresContract: boolean;
  resaleAuthorized: boolean;
  rateLimitNote: string;
  envKeys: string[];
}

export const EXTERNAL_PROVIDERS: ExternalProviderDescriptor[] = [
  {
    id: "brasilapi",
    name: "BrasilAPI",
    enabled: false,
    requiresContract: false,
    resaleAuthorized: false,
    rateLimitNote: "Uso pontual; não usar para varredura massiva em lotes comerciais.",
    envKeys: ["INTELLIGENCE_EXTERNAL_CALLS_ENABLED"],
  },
  {
    id: "bigdatacorp",
    name: "BigDataCorp",
    enabled: false,
    requiresContract: true,
    resaleAuthorized: false,
    rateLimitNote: "Pendente de contrato e homologação por dataset.",
    envKeys: ["BIGDATACORP_ACCESS_TOKEN", "BIGDATACORP_TOKEN_ID"],
  },
  {
    id: "serpapi",
    name: "SerpApi",
    enabled: false,
    requiresContract: true,
    resaleAuthorized: false,
    rateLimitNote: "Franquia por buscas; validar uso derivado e teto mensal.",
    envKeys: ["SERPAPI_API_KEY"],
  },
];
