import {COMPANY_PHONE_SERVICE} from './phone-companies';
import type {ConsultationInputField} from './apibrasil-contracts';
import {isActiveConsultationProvider} from './provider-policy';
import {APIBRASIL_SERVICES} from './apibrasil-catalog';
import { PAID_CONSULTATION_SERVICES } from './paid-catalog';
export type IntelligenceServiceStatus =
  | "available"
  | "requires_enablement"
  | "in_integration"
  | "unavailable";

export type IntelligenceEvidenceLevel =
  | "declared"
  | "format_validated"
  | "source_verified"
  | "estimated"
  | "unavailable";

export type IntelligenceCategory =
  | "validacao_local"
  | "enderecos"
  | "empresas"
  | "pessoas_contatos"
  | "pesquisa_web"
  | "credito_risco"
  | "veiculos";

export interface IntelligenceServiceDefinition {
  code: string;
  name: string;
  category: IntelligenceCategory;
  description: string;
  unitLabel: string;
  baseCredits: number;
  basePriceBrl: number;
  discountEligible: boolean;
  status: IntelligenceServiceStatus;
  provider: "local" | "brasilapi" | "viacep" | "bigdatacorp" | "serpapi" | "twilio_line" | "twilio_identity" | "zerobounce" | "serpro_cpf" | "apibrasil_fipe" | "apibrasil_cep" | "apibrasil_cnpj" | "apibrasil_match" | `apibrasil_${string}`;
  requiresPaidActivation?: boolean;
  supplierDocs?: string;
  supplierPriceNote?: string;
  optionalFields?: string[];
  inputFields?: ConsultationInputField[];
  evidenceLevel: IntelligenceEvidenceLevel;
  requiresAuthorization: boolean;
  chargeOnNotFound: boolean;
  cacheTtlSeconds: number;
  requiredFields: string[];
  endpointPath: string;
}

export interface IntelligencePlanDefinition {
  code: "intelligence_avulso" | "intelligence_essencial" | "intelligence_profissional" | "intelligence_escala";
  tier: "avulso" | "essencial" | "profissional" | "escala";
  name: string;
  billingCycle: "one_time" | "recurring";
  priceBrl: number;
  credits: number;
  discountPercent: number;
  highlight?: string;
}

export const INTELLIGENCE_PRICE_VERSION = "v1-2026-12-08";

export const INTELLIGENCE_PLANS: IntelligencePlanDefinition[] = [
  {
    code: "intelligence_avulso",
    tier: "avulso",
    name: "Avulso",
    billingCycle: "one_time",
    priceBrl: 29,
    credits: 2900,
    discountPercent: 0,
  },
  {
    code: "intelligence_essencial",
    tier: "essencial",
    name: "Essencial",
    billingCycle: "recurring",
    priceBrl: 99,
    credits: 9900,
    discountPercent: 0,
  },
  {
    code: "intelligence_profissional",
    tier: "profissional",
    name: "Profissional",
    billingCycle: "recurring",
    priceBrl: 299,
    credits: 29900,
    discountPercent: 5,
    highlight: "5% de desconto em serviços elegíveis",
  },
  {
    code: "intelligence_escala",
    tier: "escala",
    name: "Escala",
    billingCycle: "recurring",
    priceBrl: 999,
    credits: 99900,
    discountPercent: 10,
    highlight: "10% de desconto em serviços elegíveis",
  },
];

const HISTORICAL_SERVICE_DEFINITIONS: IntelligenceServiceDefinition[] = [
  ...PAID_CONSULTATION_SERVICES,
  ...APIBRASIL_SERVICES,
  {
    code: COMPANY_PHONE_SERVICE, name: "Empresas por telefone", category: "empresas",
    description: "Cruza telefones comerciais com CNPJs ativos, com e sem o nono dígito. Até três possíveis vínculos. Só cobra quando encontra CNPJ. Não comprova titularidade.",
    unitLabel: "consulta com resultado", baseCredits: 97, basePriceBrl: 0.97, discountEligible: false,
    status: "available", provider: "local", evidenceLevel: "estimated", requiresAuthorization: true,
    chargeOnNotFound: false, cacheTtlSeconds: 0, requiredFields: ["phone", "purpose"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "br.address.lookup", name: "Endereço por CEP", category: "enderecos",
    description: "Consulta de endereço por CEP em fonte pública gratuita. Não comprova residência. Sem lotes.",
    unitLabel: "endereço", baseCredits: 5, basePriceBrl: 0.05, discountEligible: true,
    status: "requires_enablement", provider: "viacep", evidenceLevel: "source_verified",
    requiresAuthorization: false, chargeOnNotFound: false, cacheTtlSeconds: 86400,
    requiredFields: ["cep"], endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "local.cpf.validate",
    name: "Validação local de CPF",
    category: "validacao_local",
    description: "Verifica formato e dígitos verificadores do CPF localmente. Não confirma titularidade ou situação na Receita.",
    unitLabel: "documento",
    baseCredits: 2,
    basePriceBrl: 0.02,
    discountEligible: false,
    status: "available",
    provider: "local",
    evidenceLevel: "format_validated",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 0,
    requiredFields: ["cpf"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "local.cnpj.validate",
    name: "Validação local de CNPJ (numérico e alfanumérico)",
    category: "validacao_local",
    description: "Verifica formato e dígitos verificadores de CNPJ numérico ou alfanumérico localmente.",
    unitLabel: "documento",
    baseCredits: 2,
    basePriceBrl: 0.02,
    discountEligible: false,
    status: "available",
    provider: "local",
    evidenceLevel: "format_validated",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 0,
    requiredFields: ["cnpj"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "local.phone.validate",
    name: "Validação e normalização local de telefone",
    category: "validacao_local",
    description: "Normaliza DDI/DDD e formato E.164 brasileiro localmente. Não confirma posse ou linha ativa.",
    unitLabel: "telefone",
    baseCredits: 2,
    basePriceBrl: 0.02,
    discountEligible: false,
    status: "available",
    provider: "local",
    evidenceLevel: "format_validated",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 0,
    requiredFields: ["phone"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "local.email.validate",
    name: "Validação local de e-mail",
    category: "validacao_local",
    description: "Normaliza endereço e verifica sintaxe e domínio localmente.",
    unitLabel: "e-mail",
    baseCredits: 2,
    basePriceBrl: 0.02,
    discountEligible: false,
    status: "available",
    provider: "local",
    evidenceLevel: "format_validated",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 0,
    requiredFields: ["email"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "local.cep.validate",
    name: "Validação local de CEP",
    category: "validacao_local",
    description: "Normaliza CEP de 8 dígitos e identifica faixa postal básica.",
    unitLabel: "CEP",
    baseCredits: 2,
    basePriceBrl: 0.02,
    discountEligible: false,
    status: "available",
    provider: "local",
    evidenceLevel: "format_validated",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 0,
    requiredFields: ["cep"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "local.row.sanitize",
    name: "Higienização local de linha",
    category: "validacao_local",
    description: "Normaliza e valida telefone, CPF/CNPJ, e-mail e CEP em conjunto.",
    unitLabel: "linha",
    baseCredits: 5,
    basePriceBrl: 0.05,
    discountEligible: false,
    status: "available",
    provider: "local",
    evidenceLevel: "format_validated",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 0,
    requiredFields: ["phone", "email", "document", "cep"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "br.company.lookup",
    name: "Cadastro básico de empresa (CNPJ)",
    category: "empresas",
    description: "Consulta razão social, situação cadastral, atividade e endereço da empresa. Não comprova renda ou capacidade de compra.",
    unitLabel: "empresa",
    baseCredits: 25,
    basePriceBrl: 0.25,
    discountEligible: true,
    status: "requires_enablement",
    provider: "brasilapi",
    evidenceLevel: "source_verified",
    requiresAuthorization: false,
    chargeOnNotFound: false,
    cacheTtlSeconds: 86400,
    requiredFields: ["cnpj"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "br.person.lookup",
    name: "Cadastro básico de pessoa (autorizado)",
    category: "pessoas_contatos",
    description: "Consulta cadastral básica por CPF mediante finalidade e autorização registradas. Pendente de contrato BigDataCorp.",
    unitLabel: "pessoa",
    baseCredits: 29,
    basePriceBrl: 0.29,
    discountEligible: true,
    status: "in_integration",
    provider: "bigdatacorp",
    evidenceLevel: "source_verified",
    requiresAuthorization: true,
    chargeOnNotFound: true,
    cacheTtlSeconds: 86400,
    requiredFields: ["cpf", "purpose"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "br.contact.phone_or_email",
    name: "Dataset de telefone ou e-mail",
    category: "pessoas_contatos",
    description: "Enriquecimento de um dataset de contato (telefone OU e-mail). Pendente de contrato BigDataCorp.",
    unitLabel: "dataset",
    baseCredits: 39,
    basePriceBrl: 0.39,
    discountEligible: true,
    status: "in_integration",
    provider: "bigdatacorp",
    evidenceLevel: "source_verified",
    requiresAuthorization: true,
    chargeOnNotFound: true,
    cacheTtlSeconds: 86400,
    requiredFields: ["cpf", "purpose"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "br.person.financial_indicators",
    name: "Indicadores financeiros estimados",
    category: "credito_risco",
    description: "Indicadores estimados para apoio comercial; não comprova patrimônio ou saldo bancário. Pendente de contrato.",
    unitLabel: "pessoa",
    baseCredits: 49,
    basePriceBrl: 0.49,
    discountEligible: true,
    status: "in_integration",
    provider: "bigdatacorp",
    evidenceLevel: "estimated",
    requiresAuthorization: true,
    chargeOnNotFound: true,
    cacheTtlSeconds: 86400,
    requiredFields: ["cpf", "purpose"],
    endpointPath: "/api/v1/intelligence/execute",
  },
  {
    code: "web.search",
    name: "Busca web (1 mecanismo / 1 página)",
    category: "pesquisa_web",
    description: "Pesquisa web estruturada com títulos, resumos e links. Uma página de resultados por consulta, sujeita à franquia da fonte.",
    unitLabel: "busca",
    baseCredits: 79,
    basePriceBrl: 0.79,
    discountEligible: true,
    status: "requires_enablement",
    provider: "serpapi",
    evidenceLevel: "source_verified",
    requiresAuthorization: false,
    chargeOnNotFound: true,
    cacheTtlSeconds: 3600,
    requiredFields: ["query"],
    endpointPath: "/api/v1/intelligence/execute",
  },
];

export const INTELLIGENCE_SERVICES = HISTORICAL_SERVICE_DEFINITIONS.filter(s=>isActiveConsultationProvider(s.provider));
// Reconciliation only: never use this lookup to authorize new queries.
export function getHistoricalIntelligenceService(code:string){return HISTORICAL_SERVICE_DEFINITIONS.find(s=>s.code===code);}

export function getIntelligenceService(code: string): IntelligenceServiceDefinition | undefined {
  return INTELLIGENCE_SERVICES.find((service) => service.code === code);
}

export function calculateIntelligenceQuote(
  service: IntelligenceServiceDefinition,
  quantity: number,
  discountPercent = 0,
): {
  unitCredits: number;
  totalCredits: number;
  totalBrl: number;
  discountPercentApplied: number;
} {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000 || !Number.isFinite(discountPercent)) throw new Error("INTELLIGENCE_QUANTITY_INVALID");
  const qty = quantity;
  const effectiveDiscount = service.discountEligible ? Math.max(0, Math.min(100, discountPercent)) : 0;
  const factor = (100 - effectiveDiscount) / 100;
  const unitCredits = Number((service.baseCredits * factor).toFixed(6));
  const totalCredits = Number((unitCredits * qty).toFixed(6));
  const totalBrl = Number((totalCredits * 0.01).toFixed(6));
  return {
    unitCredits,
    totalCredits,
    totalBrl,
    discountPercentApplied: effectiveDiscount,
  };
}
