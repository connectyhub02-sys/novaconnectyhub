type Row = Record<string, unknown>;
/** A small database in memory: the filters these modules use, over plain arrays, plus a private file store. */
export function memoryClient(tables: Record<string, Row[]>) {
  const stored = new Map<string, Buffer>();
  const from = (name: string) => {
    const rows = tables[name] ??= [], tests: ((r: Row) => boolean)[] = [];
    let act: (() => Row[]) | null = null, top = Infinity;
    const match = () => rows.filter(r => tests.every(t => t(r))).slice(0, top);
    const run = () => { const data = act ? act() : match(); act = null; return data; };
    const q: Row = {
      select: () => q, order: () => q, or: () => q, limit: (n: number) => { top = n; return q; },
      eq: (k: string, v: unknown) => { tests.push(r => r[k] === v); return q; }, neq: (k: string, v: unknown) => { tests.push(r => r[k] !== v); return q; },
      is: (k: string, v: unknown) => { tests.push(r => (r[k] ?? null) === v); return q; }, not: (k: string) => { tests.push(r => (r[k] ?? null) !== null); return q; },
      in: (k: string, v: unknown[]) => { tests.push(r => v.includes(r[k])); return q; },
      gt: (k: string, v: string) => { tests.push(r => String(r[k]) > v); return q; }, gte: (k: string, v: string) => { tests.push(r => String(r[k]) >= v); return q; },
      lt: (k: string, v: string) => { tests.push(r => String(r[k]) < v); return q; }, lte: (k: string, v: string) => { tests.push(r => String(r[k]) <= v); return q; },
      insert: (r: Row) => { act = () => { const row = { id: crypto.randomUUID(), ...r }; rows.push(row); return [row]; }; return q; },
      upsert: (r: Row, o?: { ignoreDuplicates?: boolean }) => { act = () => { const old = rows.find(x => x.id === r.id); if (old) { if (!o?.ignoreDuplicates) Object.assign(old, r); } else rows.push({ ...r }); return []; }; return q; },
      update: (p: Row) => { act = () => { const hit = match(); hit.forEach(r => Object.assign(r, p)); return hit; }; return q; },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }), single: async () => { const [data] = run(); return { data: data ?? null, error: data ? null : { message: "nada" } }; },
      then: (ok: (v: unknown) => void) => { const data = run(); ok({ data, count: data.length, error: null }); },
    };
    return q;
  };
  const storage = { from: () => ({
    upload: async (k: string, b: Buffer) => { stored.set(k, Buffer.from(b)); return { error: null }; },
    download: async (k: string) => ({ data: stored.has(k) ? new Blob([new Uint8Array(stored.get(k)!)]) : null, error: null }),
    remove: async (ks: string[]) => { ks.forEach(k => stored.delete(k)); return { error: null }; },
  }) };
  return { client: { from, storage } as never, tables, stored };
}
