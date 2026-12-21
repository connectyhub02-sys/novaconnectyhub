export const consultationFieldLabels: Record<string, string> = {
  placa: 'Placa do veículo',
  firstName: 'Primeiro nome informado pelo titular',
  lastName: 'Restante do nome',
  addressLine1: 'Endereço informado (rua, número, complemento e bairro)',
  fullName: 'Nome completo informado pelo titular',
  birthDate: 'Nascimento (AAAA-MM-DD)',
  cpf: 'CPF',
  cnpj: 'CNPJ',
  cep: 'CEP',
  phone: 'Telefone',
  email: 'E-mail',
  document: 'CPF ou CNPJ',
  query: 'O que deseja pesquisar?',
};
const messages: Record<string, string> = {
  INTELLIGENCE_AUTHORIZATION_REQUIRED: 'Confira a finalidade e a autorização da consulta.',
  INTELLIGENCE_RESULT_EXPIRED: 'O prazo de acesso a este resultado terminou.',
  INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT:
    'Não foi possível realizar a consulta por uma indisponibilidade da plataforma. Seu saldo foi preservado. Entre em contato com os administradores da ConnectyHub.',
  INTELLIGENCE_PROVIDER_ACCESS_DENIED:
    'A fonte recusou o acesso a este serviço. Seu saldo foi preservado. Entre em contato com o suporte.',
  INTELLIGENCE_SUPPLIER_REPRICE_REQUIRED:
    'O novo custo exige uma tarifa maior. Salve o fornecedor desabilitado, atualize a tarifa em Planos e só então habilite novamente.',
  INTELLIGENCE_SERVICE_NOT_INCLUDED:
    'Este serviço não está incluído nos seus pacotes de consulta. Escolha um pacote que o inclua para usar com seu saldo.',
  INTELLIGENCE_TERMS_CHANGED:
    'O pacote foi atualizado. Recarregue a página e confira preço, saldo e serviços antes de contratar.',
  INTELLIGENCE_BALANCE_INSUFFICIENT: 'Seu saldo de consultas é insuficiente. Adicione saldo para continuar.',
  INTELLIGENCE_PRODUCT_REQUIRED: 'Compre seu primeiro pacote para liberar as consultas reais.',
  INTELLIGENCE_SERVICE_UNAVAILABLE: 'Este serviço não está disponível no momento. Não houve cobrança.',
  INTELLIGENCE_PROVIDER_UNAVAILABLE:
    'A fonte está indisponível no momento. Não houve cobrança. Tente mais tarde.',
  INTELLIGENCE_SUPPLIER_QUOTA_EXHAUSTED:
    'A franquia da fonte está temporariamente esgotada. Não houve cobrança.',
  INTELLIGENCE_REQUEST_PENDING:
    'A conclusão desta consulta está em conferência. Consulte o histórico; não faça outro pedido para os mesmos dados.',
  INTELLIGENCE_FIELDS_REQUIRED: 'Preencha os campos obrigatórios do serviço.',
  INTELLIGENCE_INPUT_INVALID: 'Confira o formato dos dados informados.',
  INTELLIGENCE_SUPPLIER_RATE_LIMIT:
    'O limite temporário da fonte foi atingido. Aguarde antes de tentar novamente.',
  INTELLIGENCE_RATE_LIMIT: 'Muitas solicitações em pouco tempo. Aguarde um minuto.',
  INTELLIGENCE_PRICE_CHANGED: 'O orçamento mudou. Confira o custo novamente antes de confirmar.',
  INTELLIGENCE_INVALID_SELECTION: 'Confira o valor e o mínimo da recarga.',
  INTELLIGENCE_OFFER_NOT_ACTIVE: 'A contratação deste pacote ainda não está disponível.',
  INTELLIGENCE_DAILY_LIMIT: 'O limite diário de consumo foi atingido.',
  INTELLIGENCE_PROVIDER_BATCH_DENIED: 'Este serviço está disponível somente em consultas individuais.',
};
export function consultationErrorMessage(code: string) {
  return (
    messages[code] ??
    (code.startsWith('INTELLIGENCE_')
      ? 'Não foi possível concluir esta operação. Atualize o painel ou procure o suporte.'
      : code)
  );
}
