import styles from './consultations.module.css';
const labels: Record<string, string> = {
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
const title = (k: string) =>
  labels[k] ??
  k
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
function renderValue(v: unknown) {
  if (v == null || v === '') return 'Sem informação';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  return Object.hasOwn(values, String(v)) ? values[String(v)] : String(v);
}
export function ReportFields({ data, level = 0 }: { data: unknown; level?: number }) {
  if (data === null || data === undefined) return <p>Sem resultado.</p>;
  if (typeof data !== 'object') return <p>{renderValue(data)}</p>;
  const entries = Object.entries(data);
  if (!entries.length) return <p>Nenhum registro encontrado.</p>;
  const scalar = entries.filter(([, v]) => v === null || typeof v !== 'object');
  return (
    <div className={styles.report}>
      {!!scalar.length && (
        <dl>
          {scalar.map(([k, v]) => (
            <div key={k}>
              <dt>{Array.isArray(data) ? Number(k) + 1 : title(k)}</dt>
              <dd>{renderValue(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {entries
        .filter(([, v]) => v !== null && typeof v === 'object')
        .map(([k, v], i) => (
          <details open={level < 5 && i < 4} key={k}>
            <summary>
              {Array.isArray(data) ? 'Registro ' + (Number(k) + 1) : title(k)}
              {Array.isArray(v) ? ' (' + v.length + ')' : ''}
            </summary>
            <ReportFields data={v} level={level + 1} />
          </details>
        ))}
    </div>
  );
}
