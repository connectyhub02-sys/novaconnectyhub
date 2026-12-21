import styles from './consultations.module.css';
import { title, renderValue } from '@/lib/intelligence/report-format';
export function ReportFields({
  data,
  level = 0,
  expanded = false,
}: {
  data: unknown;
  level?: number;
  expanded?: boolean;
}) {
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
          <details open={expanded || (level < 5 && i < 4)} key={k}>
            <summary>
              {Array.isArray(data) ? 'Registro ' + (Number(k) + 1) : title(k)}
              {Array.isArray(v) ? ' (' + v.length + ')' : ''}
            </summary>
            <ReportFields data={v} level={level + 1} expanded={expanded} />
          </details>
        ))}
    </div>
  );
}
