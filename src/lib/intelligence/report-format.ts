const labels: Record<string, string> = {
  proprietarios: 'Cadastros associados à linha',
  vinculos: 'Outros vínculos informados',
  empresas_relacionadas: 'Empresas relacionadas',
  situacao_receita: 'Situação na Receita Federal',
  situacao_receita_data: 'Data da situação cadastral',
  conteudo: 'Dados cadastrais',
  content: 'Consulta à Receita Federal',
  enderecos: 'Endereços',
  emails: 'E-mails',
  numero: 'Número',
  total_emails: 'Total de e-mails',
  total_enderecos: 'Total de endereços',
  data_nascimento: 'Data de nascimento',
  nome_mae: 'Nome da mãe',
  mae: 'Mãe',
  obito: 'Óbito',
  whatsapp: 'WhatsApp',
  dt_entrada_sociedade: 'Entrada na sociedade',
  qualificacao_socio: 'Qualificação do sócio',
  situacao_cadastral: 'Situação cadastral',
  endereco_completo: 'Endereço completo',
  date: 'Data',
  hour: 'Hora',
  message: 'Mensagem',
  revision: 'Revisão',
  code: 'Código',
  valid: 'Formato válido',
  normalized: 'Valor normalizado',
  kind: 'Tipo',
  details: 'Detalhes',
  isMobile: 'Celular',
  country: 'País',
  city: 'Município',
  neighborhood: 'Bairro',
  results: 'Resultados',
  historico: 'Histórico de portabilidade',
  razao_social: 'Razão social',
  phone: 'Telefone',
  company: 'Empresa',
  municipality: 'Município',
  confidence: 'Confiança',
  versions: 'Versões',
  identityCorrespondence: 'Correspondência de dados',
  phoneOwnership: 'Titularidade da linha',
  otherPeopleReturned: 'Outras pessoas retornadas',
  warnings: 'Observações',
  allValid: 'Todos os campos válidos',
  cep: 'CEP',
  cnpj: 'CNPJ',
  cpf: 'CPF',
  uf: 'UF',
  ddd: 'DDD',
  codigoFipe: 'Código FIPE',
  searchResults: 'Resultados da busca',
};
const values: Record<string, string> = {
  matched: 'Dados correspondentes',
  inconclusive: 'Inconclusivo',
  not_verified: 'Não verificada',
  unknown: 'Sem informação',
  phone: 'Telefone',
  BR: 'Brasil',
};
export const title = (k: string) =>
  (Object.hasOwn(labels, k) ? labels[k] : undefined) ??
  k
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
export function renderValue(v: unknown) {
  if (v == null || v === '') return 'Sem informação';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  return Object.hasOwn(values, String(v)) ? values[String(v)] : String(v);
}
