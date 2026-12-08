export interface ExternalProviderDescriptor {
  id: "brasilapi" | "viacep" | "bigdatacorp" | "serpapi";
  name: string;
  enabled: boolean;
  requiresContract: boolean;
  resaleAuthorized: boolean;
  rateLimitNote: string;
  envKeys: string[];
}

export const EXTERNAL_PROVIDERS: ExternalProviderDescriptor[] = [
  {id:"viacep",name:"ViaCEP",enabled:false,requiresContract:false,resaleAuthorized:false,rateLimitNote:"Consulta pontual por CEP, sem lotes ou varredura.",envKeys:["INTELLIGENCE_FREE_PROVIDERS_ENABLED"]},
  {
    id: "brasilapi",
    name: "BrasilAPI",
    enabled: false,
    requiresContract: false,
    resaleAuthorized: false,
    rateLimitNote: "Uso pontual; não usar para varredura massiva em lotes comerciais.",
    envKeys: ["INTELLIGENCE_FREE_PROVIDERS_ENABLED"],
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
