import { validatePhone } from './validators';

export const COMPANY_PHONE_SERVICE = 'local.phone.companies';

export const isCompanyPhoneReport = (code: string) =>
  code === 'br.phone.profile' || code === 'br.phone.records';

export function phoneFormats(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > 32 || !/^\+?[\d ().-]+$/.test(raw.trim())) return [];
  const digits = raw.replace(/\D/g, '');
  if (raw.trim().startsWith('+') && !/^55\d{10,11}$/.test(digits)) return [];
  if (digits.startsWith('00') && !/^0055\d{10,11}$/.test(digits)) return [];
  const number = validatePhone(raw);
  if (!number.valid) return [];
  const national = number.normalized.slice(3);
  const area = national.slice(0, 2);
  const subscriber = national.slice(2);
  if (!/^(?:[2-9]\d{7}|9\d{8})$/.test(subscriber) || /^(\d)\1+$/.test(subscriber)) return [];
  // Legacy mobiles started at 6–9. Never turn a fixed line into a cellular match.
  if (/^9[6-9]\d{7}$/.test(subscriber)) return [national, area + subscriber.slice(1)];
  if (/^[6-9]\d{7}$/.test(subscriber)) return [national, area + '9' + subscriber];
  return [national];
}

export const displayPhone = (digits: string) =>
  '(' + digits.slice(0, 2) + ') ' + digits.slice(2, -4) + '-' + digits.slice(-4);

export function phoneSearchQuery(formats: string[], reputation: boolean) {
  const terms = formats.flatMap((n) => [
    displayPhone(n),
    n,
    '+55 ' + n.slice(0, 2) + ' ' + displayPhone(n).slice(5),
  ]);
  return (
    '(' +
    terms.map((t) => '"' + t + '"').join(' OR ') +
    ') ' +
    (reputation ? '(golpe OR spam OR fraude OR denúncia)' : '(CNPJ OR empresa OR loja)')
  );
}

export type PhoneBusiness = {
  cnpj: string;
  phone: string;
  name?: string;
  location?: string;
  activity?: string;
  confirmation: 'matched' | 'unavailable' | 'changed';
};

export type PhoneCompanies = {
  month: string;
  formats: string[];
  companies: PhoneBusiness[];
  limited: boolean;
  checkedAt: string;
};

export const companyNotice =
  'Um telefone comercial pode ser compartilhado ou ter mudado de usuário. A associação não comprova titularidade.';

// Save a small business-only projection. A phone change invalidates the association.
export function leadCompanies(record: unknown, leadPhone: unknown) {
  const formats = phoneFormats(leadPhone);
  const data = record as Partial<PhoneCompanies> | null;
  if (
    !formats.length ||
    !data?.month ||
    !/^20\d\d-\d\d$/.test(data.month) ||
    typeof data.checkedAt !== 'string' ||
    !Number.isFinite(Date.parse(data.checkedAt)) ||
    !Array.isArray(data.companies)
  )
    return null;
  const companies = data.companies.slice(0, 3).flatMap((c) => {
    if (
      !c ||
      typeof c.cnpj !== 'string' ||
      !/^[A-Z0-9]{12}\d{2}$/.test(c.cnpj) ||
      !formats.includes(c.phone) ||
      !['matched', 'unavailable'].includes(c.confirmation)
    )
      return [];
    const text = (value: unknown) =>
      c.confirmation === 'matched' && typeof value === 'string' ? value.slice(0, 160) : undefined;
    return [
      {
        cnpj: c.cnpj,
        phone: c.phone,
        confirmation: c.confirmation,
        name: text(c.name),
        location: text(c.location),
        activity: text(c.activity),
      },
    ];
  });
  return companies.length
    ? { month: data.month, checkedAt: data.checkedAt, limited: data.limited === true, companies }
    : null;
}
export const companySources = {
  receita: 'https://dados.gov.br/dados/conjuntos-dados/cadastro-nacional-da-pessoa-juridica---cnpj',
  cnpj: 'https://brasilapi.com.br/api/cnpj/v1/',
};

export function companySummary(data: PhoneCompanies) {
  return {
    competência: data.month,
    fonte: companySources.receita,
    verificação: new Date(data.checkedAt).toLocaleString('pt-BR'),
    formatos: data.formats.map(displayPhone).join(' / '),
    observação: companyNotice,
    ...(data.limited && { limite: 'Número compartilhado. Exibindo até três CNPJs.' }),
    empresas: data.companies.map((c) => ({
      cnpj: c.cnpj,
      nome: c.name ?? null,
      município: c.location ?? null,
      atividade: c.activity ?? null,
      telefone_cadastrado: displayPhone(c.phone),
      conferência: confirmationText[c.confirmation],
      fonte: companySources.cnpj + c.cnpj,
    })),
  };
}

export const confirmationText = {
  matched: 'Telefone confere no cadastro consultado',
  unavailable: 'Conferência externa indisponível',
  changed: 'Cadastro atual divergente',
};
