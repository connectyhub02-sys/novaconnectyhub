import type { PGlite } from '@electric-sql/pglite';

type Row = Record<string, unknown>;
const plain = (rows: Row[]) => rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])));
const encoded = (v: unknown) => v && typeof v === 'object' ? JSON.stringify(v) : v;

/** The part of the Supabase client the social sync uses, on a real in-memory Postgres. */
export function pgliteClient(db: PGlite) {
  const from = (name: string) => {
    const where: string[] = [], values: unknown[] = [];
    let action = 'select', columns = '*', rows: Row[] = [], conflict = '', ignore = false, order = '', limit = '', one = false, counted = false, head = false;
    const add = (v: unknown) => { values.push(v); return '$' + values.length; };
    const filter = () => where.length ? ' where ' + where.join(' and ') : '';
    const statement = () => {
      if (action === 'upsert') {
        const keys = Object.keys(rows[0]), changed = keys.filter(k => !conflict.split(',').includes(k)).map(k => k + '=excluded.' + k);
        const tuples = rows.map(r => '(' + keys.map(k => add(encoded(r[k]))).join(',') + ')').join(',');
        return `insert into ${name}(${keys.join(',')}) values ${tuples} on conflict(${conflict}) do ${ignore ? 'nothing' : 'update set ' + changed.join(',')} returning *`;
      }
      if (action === 'insert') return `insert into ${name}(${Object.keys(rows[0]).join(',')}) values ${rows.map(r => '(' + Object.values(r).map(v => add(encoded(v))).join(',') + ')').join(',')} returning *`;
      if (action === 'update') return `update ${name} set ${Object.entries(rows[0]).map(([k, v]) => k + '=' + add(encoded(v))).join(',')}${filter()} returning *`;
      if (action === 'delete') return `delete from ${name}${filter()} returning *`;
      return `select ${columns} from ${name}${filter()}${order}${limit}`;
    };
    const run = async () => {
      try {
        const total = counted ? (await db.query<{ n: number }>(`select count(*)::int n from ${name}${filter()}`, values)).rows[0].n : null;
        const found = plain((await db.query<Row>(statement(), values)).rows);
        return { data: head ? null : one ? found[0] ?? null : found, error: null, count: total };
      } catch (e) { return { data: null, error: { message: (e as Error).message }, count: null }; }
    };
    const compare = (sign: string) => (k: string, v: unknown) => { where.push(k + sign + add(v)); return q; };
    const q = {
      select: (c = '*', o?: { count?: string; head?: boolean }) => { if (action === 'select') columns = c; counted = Boolean(o?.count); head = Boolean(o?.head); return q; },
      upsert: (r: unknown, o: { onConflict: string; ignoreDuplicates?: boolean }) => { action = 'upsert'; rows = [r].flat() as Row[]; conflict = o.onConflict; ignore = Boolean(o.ignoreDuplicates); return q; },
      insert: (r: unknown) => { action = 'insert'; rows = [r].flat() as Row[]; return q; },
      update: (r: Row) => { action = 'update'; rows = [r]; return q; },
      delete: () => { action = 'delete'; return q; },
      eq: compare('='), lt: compare('<'), lte: compare('<='), gt: compare('>'), gte: compare('>='),
      in: (k: string, v: unknown[]) => { where.push(v.length ? k + ' in (' + v.map(add).join(',') + ')' : 'false'); return q; },
      is: (k: string) => { where.push(k + ' is null'); return q; },
      range: (a: number, b: number) => { limit = ` limit ${b - a + 1} offset ${a}`; return q; },
      not: (k: string) => { where.push(k + ' is not null'); return q; },
      or: (text: string) => {
        where.push('(' + text.split(',').map(part => { const [k, sign, ...v] = part.split('.'); return sign === 'is' ? k + ' is null' : k + '<' + add(v.join('.')); }).join(' or ') + ')');
        return q;
      },
      order: (k: string, o?: { ascending?: boolean }) => { order = ' order by ' + k + (o?.ascending === false ? ' desc' : ''); return q; },
      limit: (n: number) => { limit = ' limit ' + n; return q; },
      maybeSingle: () => { one = true; return run(); },
      then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => run().then(ok, no),
    };
    return q;
  };
  const rpc = async (fn: string, args: Row) => {
    try {
      const keys = Object.keys(args), found = plain((await db.query<Row>(`select * from ${fn}(${keys.map((k, i) => k + '=>$' + (i + 1)).join(',')})`, Object.values(args))).rows);
      return { data: found[0] && fn in found[0] ? found[0][fn] : found, error: null };
    } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
  };
  return { from, rpc };
}
