import {APIBRASIL_CONTRACTS} from '../apibrasil-contracts';
import {isActiveConsultationProvider} from '../provider-policy';
export interface ExternalProviderDescriptor {
  id: "brasilapi" | "viacep" | "bigdatacorp" | "serpapi" | "twilio_line" | "twilio_identity" | "zerobounce" | "serpro_cpf" | "apibrasil_fipe" | "apibrasil_cep" | "apibrasil_cnpj" | "apibrasil_match" | `apibrasil_${string}`;
  name: string;
  enabled: boolean;
  requiresContract: boolean;
  resaleAuthorized?: boolean;
  rateLimitNote: string;
  envKeys: string[];
}

const providerDefinitions: ExternalProviderDescriptor[] = [
 ...APIBRASIL_CONTRACTS.map(c=>({id:c.provider,name:'APIBrasil · '+c.label,enabled:false,requiresContract:false,rateLimitNote:'Conta PJ, saldo e homologação por serviço.',envKeys:['APIBRASIL_BEARER_TOKEN']})),
  ...(['apibrasil_fipe','apibrasil_cep','apibrasil_cnpj','apibrasil_match'] as const).map(id=>({id,name:'APIBrasil · '+id.replace('apibrasil_',''),enabled:false,requiresContract:false,rateLimitNote:'Conta, custos, saldo e homologação por serviço. Recarga no fornecedor.',envKeys:['APIBRASIL_BEARER_TOKEN']})),
  ...[
    {id:'twilio_line' as const,name:'Twilio · operadora',envKeys:['INTELLIGENCE_TWILIO_API_KEY','INTELLIGENCE_TWILIO_API_SECRET']},
    {id:'twilio_identity' as const,name:'Twilio · identidade',envKeys:['INTELLIGENCE_TWILIO_API_KEY','INTELLIGENCE_TWILIO_API_SECRET']},
    {id:'zerobounce' as const,name:'ZeroBounce',envKeys:['ZEROBOUNCE_API_KEY']},
    {id:'serpro_cpf' as const,name:'Serpro · CPF v3',envKeys:['SERPRO_CPF_CONSUMER_KEY','SERPRO_CPF_CONSUMER_SECRET']},
  ].map(p=>({...p,enabled:false,requiresContract:true,resaleAuthorized:false,rateLimitNote:'Depende de contratação, custos, limites e homologação. Sem recompra automática.'})),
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

export const EXTERNAL_PROVIDERS = providerDefinitions.filter(p=>isActiveConsultationProvider(p.id));
