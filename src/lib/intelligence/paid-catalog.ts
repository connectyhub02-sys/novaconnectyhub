import type { IntelligenceServiceDefinition } from './catalog';

// References for configuration, not supplier quotations or published offers.
export const PAID_CONSULTATION_SERVICES: IntelligenceServiceDefinition[] = [
  {
    code: 'br.phone.carrier', name: 'Telefone · operadora e tipo de linha', category: 'pessoas_contatos',
    description: 'Consulta externa da operadora e do tipo de linha: celular, fixo ou VoIP. Não revela titular, endereço particular, WhatsApp ou prova de linha ativa.',
    provider: 'twilio_line', requiredFields: ['phone'], unitLabel: 'telefone', baseCredits: 25, basePriceBrl: .25,
    supplierDocs: 'https://www.twilio.com/docs/lookup/v2-api/line-type-intelligence',
    supplierPriceNote: 'Referência pública: US$ 0,008 por consulta. Confirmar contrato, câmbio e impostos antes de configurar custo em reais.',
    requiresAuthorization: true, discountEligible: true, chargeOnNotFound: true,
    status: 'requires_enablement', evidenceLevel: 'source_verified', cacheTtlSeconds: 0,
    requiresPaidActivation: true, endpointPath: '/api/v1/intelligence/execute',
  },
  {
    code: 'br.phone.identity_match', name: 'Telefone · conferência dos dados do titular', category: 'pessoas_contatos',
    description: 'Compara telefone, nome e endereço fornecidos pelo próprio lead com a fonte. Retorna níveis de correspondência; não descobre nem revela nome, CPF ou endereço a partir do telefone. CPF opcional; sua comparação depende da aprovação KYC da conta Twilio.',
    provider: 'twilio_identity', requiredFields: ['phone', 'firstName', 'lastName', 'addressLine1'], optionalFields: ['cpf'],
    unitLabel: 'conferência', baseCredits: 199, basePriceBrl: 1.99,
    supplierDocs: 'https://www.twilio.com/docs/lookup/v2-api/identity-match',
    supplierPriceNote: 'Preço e cobertura devem ser confirmados com a Twilio para o Brasil e para o contrato da plataforma.',
    requiresAuthorization: true, discountEligible: true, chargeOnNotFound: true,
    status: 'requires_enablement', evidenceLevel: 'source_verified', cacheTtlSeconds: 0,
    requiresPaidActivation: true, endpointPath: '/api/v1/intelligence/execute',
  },
  {
    code: 'email.deliverability', name: 'E-mail · verificação de entrega', category: 'pessoas_contatos',
    description: 'Consulta externa de validade da caixa, domínio, MX, endereço descartável e domínio que aceita qualquer destinatário. Pode retornar inconclusivo; não garante entrega futura.',
    provider: 'zerobounce', requiredFields: ['email'], unitLabel: 'e-mail', baseCredits: 49, basePriceBrl: .49,
    supplierDocs: 'https://www.zerobounce.net/docs/email-validation-api-quickstart/v2-validate-emails',
    supplierPriceNote: 'Custo varia conforme o pacote de verificações contratado. Resultado unknown não consome crédito do fornecedor.',
    requiresAuthorization: true, discountEligible: true, chargeOnNotFound: false,
    status: 'requires_enablement', evidenceLevel: 'source_verified', cacheTtlSeconds: 0,
    requiresPaidActivation: true, endpointPath: '/api/v1/intelligence/execute',
  },
  {
    code: 'br.cpf.registration', name: 'CPF · situação cadastral e conferência de nome', category: 'pessoas_contatos',
    description: 'Consulta Serpro com CPF e nascimento fornecidos pelo titular; confere o nome informado e retorna situação cadastral. Não retorna renda, score, patrimônio, telefone ou endereço. Não é a validação matemática local.',
    provider: 'serpro_cpf', requiredFields: ['cpf', 'birthDate', 'fullName'], unitLabel: 'CPF', baseCredits: 99, basePriceBrl: .99,
    supplierDocs: 'https://apicenter.estaleiro.serpro.gov.br/documentacao/consulta-cpf/pt/consulta_cpf/',
    supplierPriceNote: 'Sob contratação Serpro. Respostas 200, 206 e 404 são faturadas pelo fornecedor. Confirmar custo e condições de uso integrado.',
    requiresAuthorization: true, discountEligible: true, chargeOnNotFound: true,
    status: 'requires_enablement', evidenceLevel: 'source_verified', cacheTtlSeconds: 0,
    requiresPaidActivation: true, endpointPath: '/api/v1/intelligence/execute',
  },
];

export const PAID_PROVIDER_NAMES: Record<string, string> = {
  twilio_line: 'Twilio · operadora e tipo de linha', twilio_identity: 'Twilio · conferência de titular',
  zerobounce: 'ZeroBounce · e-mail', serpro_cpf: 'Serpro · CPF',
};
