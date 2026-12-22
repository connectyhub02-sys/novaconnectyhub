import { Building2, ExternalLink, LoaderCircle, Search } from 'lucide-react';
import {
  companyNotice,
  companySources,
  confirmationText,
  displayPhone,
  phoneSearchQuery,
  type PhoneCompanies,
} from '@/lib/intelligence/phone-companies';
import { validateCnpj } from '@/lib/intelligence/validators';
import styles from './consultations.module.css';

export type PhoneSearchState = { data?: PhoneCompanies; error?: string };

export function PhoneCompanyPanel({
  search,
  onSearch,
  standalone,
}: {
  standalone?: boolean;
  search: PhoneSearchState;
  onSearch?: (query: string) => void;
}) {
  const { data, error } = search;
  if (!data)
    return (
      <div className={styles.companyPanel} role="status">
        {error || (
          <>
            <LoaderCircle className="inline animate-spin" size={15} /> Conferindo telefones comerciais…
          </>
        )}
      </div>
    );
  const [year, month] = data.month.split('-');
  const current = data.formats[0];
  const query = phoneSearchQuery(data.formats, false);
  const alerts = phoneSearchQuery(data.formats, true);
  return (
    <section className={styles.companyPanel} aria-label="Empresas por telefone">
      <div className={styles.bar}>
        <h2>
          <Building2 size={18} /> Empresas por telefone
        </h2>
        <span>{standalone ? 'Cadastro público' : 'Sem custo adicional'}</span>
      </div>
      <p>
        {data.formats.map(displayPhone).join('  ·  ')} &nbsp;|&nbsp;{' '}
        <a href={companySources.receita} target="_blank" rel="noreferrer">
          Receita Federal · {month}/{year} <ExternalLink size={12} />
        </a>
      </p>
      {!data.companies.length && <strong>Nenhuma empresa ativa encontrada na base consultada.</strong>}
      {data.companies.length > 1 && (
        <strong>
          Número compartilhado por {data.limited ? 'mais de três' : data.companies.length} estabelecimentos.
          {data.limited && ' Exibindo os três primeiros.'}
        </strong>
      )}
      {data.companies.map((c) => (
        <article key={c.cnpj}>
          <strong>{c.name || 'CNPJ cadastrado'}</strong>
          <div>
            <a target="_blank" rel="noreferrer" href={companySources.cnpj + c.cnpj}>
              {String(validateCnpj(c.cnpj).details.formatted || c.cnpj)} <ExternalLink size={12} />
            </a>
            {c.location && ' · ' + c.location}
          </div>
          {c.activity && <p>{c.activity}</p>}
          <small>
            {c.phone === current ? 'Número exato' : 'Variação do nono dígito'} · {displayPhone(c.phone)} ·{' '}
            {confirmationText[c.confirmation]}
          </small>
        </article>
      ))}
      <small>{companyNotice}</small>
      <div className={styles.companyLinks}>
        <a
          href={'https://www.google.com/search?q=' + encodeURIComponent(query)}
          target="_blank"
          rel="noreferrer"
        >
          Anúncios e empresas <ExternalLink size={12} />
        </a>
        <a
          href={'https://www.google.com/search?q=' + encodeURIComponent(alerts)}
          target="_blank"
          rel="noreferrer"
        >
          Pesquisar denúncias <ExternalLink size={12} />
        </a>
        <a
          href={'https://www.tellows.com.br/num/' + (data.formats.find((n) => n.length === 11) || current)}
          target="_blank"
          rel="noreferrer"
        >
          Tellows <ExternalLink size={12} />
        </a>
      </div>
      {onSearch && (
        <button type="button" className={styles.back} onClick={() => onSearch(alerts)}>
          <Search size={15} /> Revisar preço da busca de denúncias no painel
        </button>
      )}
      <small>
        Os links externos enviam o telefone ao site escolhido ao abrir. A busca na web pelo painel exige
        confirmação separada.
      </small>
    </section>
  );
}
