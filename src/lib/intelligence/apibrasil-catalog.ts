import { APIBRASIL_CONTRACTS } from './apibrasil-contracts';
import type { IntelligenceServiceDefinition } from './catalog';
import { APIBRASIL_REVIEWED, apiBrasilPrice } from './apibrasil-portfolio';
const definitions = [
  ...APIBRASIL_CONTRACTS.map((c) => ({
    code: c.code,
    category: c.category,
    description: c.description,
    requiredFields: c.fields.map((f) => f.name),
    requiresAuthorization: c.fields.some((f) => ['cpf', 'phone', 'placa', 'chassi'].includes(f.kind)),
    evidenceLevel: 'source_verified' as const,
  })),
  {
    code: 'br.vehicle.fipe',
    category: 'veiculos',
    description:
      'Valor FIPE e versões compatíveis com a placa. Não identifica proprietário nem comprova patrimônio.',
    requiredFields: ['placa'],
    requiresAuthorization: false,
    evidenceLevel: 'estimated',
  },
  {
    code: 'br.address.ibge',
    category: 'enderecos',
    description: 'Endereço e código IBGE por CEP. Não identifica moradores nem comprova residência.',
    requiredFields: ['cep'],
    requiresAuthorization: false,
    evidenceLevel: 'source_verified',
  },
  {
    code: 'br.company.apibrasil',
    category: 'empresas',
    description:
      'Cadastro público de pessoa jurídica por CNPJ. Capital social não equivale a renda, caixa ou capacidade de compra.',
    requiredFields: ['cnpj'],
    requiresAuthorization: false,
    evidenceLevel: 'source_verified',
  },
  {
    code: 'br.identity.match',
    category: 'pessoas_contatos',
    description:
      'Compara nome, CPF e telefone informados pelo titular. Retorna somente correspondências, sem revelar outros cadastros ou confirmar posse atual da linha. Exige autorização.',
    requiredFields: ['fullName', 'cpf', 'phone'],
    requiresAuthorization: true,
    evidenceLevel: 'source_verified',
  },
] as const;
export const APIBRASIL_SERVICES: IntelligenceServiceDefinition[] = Object.entries(APIBRASIL_REVIEWED).map(
  ([id, p]) => {
    const d = definitions.find((s) => s.code === p.code)!;
    const price = apiBrasilPrice(p.cost)!;
    return {
      ...d,
      inputFields: APIBRASIL_CONTRACTS.find((c) => c.code === p.code)?.fields,
      requiredFields: [...d.requiredFields],
      name: p.label + ' · APIBrasil',
      provider: p.provider,
      unitLabel: 'consulta',
      baseCredits: price.credits,
      basePriceBrl: price.nominalBrl,
      discountEligible: true,
      status: 'requires_enablement',
      requiresPaidActivation: true,
      chargeOnNotFound: true,
      cacheTtlSeconds: 0,
      endpointPath: '/api/v1/intelligence/execute',
      supplierDocs: 'https://doc.apibrasil.io/apis/creditos/' + id,
      supplierPriceNote:
        'Custo público de referência em 21/12/2026: R$ ' +
        p.cost.toFixed(2) +
        '. Conta, credencial, saldo e homologação precisam ser conferidos. Consulta efetivamente processada é cobrada mesmo sem correspondência.',
    };
  },
);
