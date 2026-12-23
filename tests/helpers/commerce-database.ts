type Row = Record<string, unknown>;

/** Minimal in-memory PostgREST boundary. No application decisions are mocked here. */
export function commerceDatabase(initial: Record<string, Row[]> = {}, failure?: { table: string; operation: string }) {
  const tables = structuredClone(initial);
  let sequence = 0;
  for (const table of ["leads", "agent_registry"]) tables[table]?.forEach(row => { row.updated_at ??= "version-0"; });
  const client = {
    from(table: string) {
      let operation = "select";
      let payload: Row | Row[] = {};
      const filters: Array<(row: Row) => boolean> = [];
      let sorting: { key: string; ascending: boolean } | null = null;
      let maximum = Infinity;
      let conflict: { onConflict?: string; ignoreDuplicates?: boolean } | null = null;
      let offset = 0;
      const query = {
        select: () => query,
        returns: () => query,
        order: (key: string, options?: { ascending?: boolean }) => { sorting = { key, ascending: options?.ascending !== false }; return query; },
        limit: (value: number) => { maximum = value; return query; },
        range: (from: number, to: number) => { offset = from; maximum = to - from + 1; return query; },
        eq(key: string, value: unknown) {
          filters.push(row => {
            const [path, child] = key.split("->>");
            const [field, ...nested] = path.split("->");
            const parent = nested.reduce<Row | undefined>((value, part) => value?.[part] as Row | undefined, row[field] as Row | undefined);
            const actual = child ? parent?.[child] : row[field];
            return typeof actual === "object" ? JSON.stringify(actual) === value : actual === value;
          });
          return query;
        },
        match(values: Row) { for (const [key, value] of Object.entries(values)) query.eq(key, value); return query; },
        in(key: string, values: unknown[]) { filters.push(row => values.includes(row[key])); return query; },
        neq(key: string, value: unknown) { filters.push(row => row[key] !== value); return query; },
        like(key: string, pattern: string) {
          const escape = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const expression = new RegExp(`^${pattern.split("%").map(escape).join(".*")}$`);
          filters.push(row => typeof row[key] === "string" && expression.test(row[key] as string));
          return query;
        },
        or(expression: string) { filters.push(row => splitFilters(expression).some(part => matchesFilter(row, part))); return query; },
        is(key: string, value: unknown) { filters.push(row => value === null ? readPath(row, key) == null : readPath(row, key) === value); return query; },
        gte(key: string, value: string) { filters.push(row => String(row[key] ?? "") >= value); return query; },
        gt(key: string, value: string) { filters.push(row => row[key] != null && String(row[key]) > value); return query; },
        lt(key: string, value: string) { filters.push(row => row[key] != null && String(row[key]) < value); return query; },
        lte(key: string, value: string) { filters.push(row => row[key] != null && String(row[key]) <= value); return query; },
        not(key: string, operator: string, value: unknown) {
          if (operator !== "is") throw new Error(`Unsupported operator: ${operator}`);
          filters.push(row => value === null ? readPath(row, key) != null : readPath(row, key) !== value);
          return query;
        },
        contains(key: string, value: unknown[] | Row) {
          filters.push(row => Array.isArray(value)
            ? value.every(item => Array.isArray(row[key]) && (row[key] as unknown[]).includes(item))
            : Object.entries(value).every(([field, expected]) => (row[key] as Row | undefined)?.[field] === expected));
          return query;
        },
        insert(value: Row | Row[]) { operation = "insert"; payload = value; return query; },
        upsert(value: Row, options?: { onConflict?: string; ignoreDuplicates?: boolean }) { operation = "upsert"; payload = value; conflict = options ?? null; return query; },
        update(value: Row) { operation = "update"; payload = value; return query; },
        async maybeSingle() { const result = execute(); return { ...result, data: result.data[0] ?? null }; },
        async single() { return query.maybeSingle(); },
        then(resolve: (value: ReturnType<typeof execute>) => unknown) { return Promise.resolve(execute()).then(resolve); },
      };
      function execute() {
        tables[table] ??= [];
        if (failure?.table === table && failure.operation === operation) {
          return { data: [] as Row[], error: { message: "Simulated database failure" } };
        }
        let selected = tables[table].filter(row => filters.every(filter => filter(row)));
        if (sorting) {
          const { key, ascending } = sorting;
          selected.sort((a, b) => String(a[key] ?? "").localeCompare(String(b[key] ?? "")) * (ascending ? 1 : -1));
        }
        selected = selected.slice(offset, offset + maximum);
        if (operation === "insert") {
          selected = (Array.isArray(payload) ? payload : [payload]).map(row => ({ id: `row-${++sequence}`, ...row }));
          if (selected.some(row => tables[table].some(existing => existing.id === row.id))) {
            return { data: [] as Row[], error: { code: "23505", message: "Duplicate primary key" } };
          }
          tables[table].push(...selected);
        }
        if (operation === "update") selected.forEach(row => {
          Object.assign(row, payload);
          if (table === "leads" || table === "agent_registry") row.updated_at = `version-${++sequence}`;
        });
        if (operation === "upsert") {
          const keys = conflict?.onConflict?.split(",").map(key => key.trim());
          selected = [];
          for (const value of Array.isArray(payload) ? payload : [payload]) {
            const previous = keys ? tables[table].find(row => keys.every(key => row[key] === value[key]))
              : tables[table].find(row => row.id === value.id);
            if (previous && conflict?.ignoreDuplicates) continue;
            if (previous) { Object.assign(previous, value); selected.push(previous); }
            else { const inserted = { id: `row-${++sequence}`, ...value }; tables[table].push(inserted); selected.push(inserted); }
          }
        }
        return { data: structuredClone(selected), error: null };
      }
      return query;
    },
  };
  return { client, tables };
}

/** PostgREST JSON paths such as metadata->birthday or payload->event->>chatid. */
function readPath(row: Row, key: string): unknown {
  const [field, ...parts] = key.split(/->>?/);
  return parts.reduce<unknown>((value, part) => (value && typeof value === "object" ? (value as Row)[part] : undefined), row[field]);
}

function splitFilters(value: string) {
  let depth = 0;
  let start = 0;
  const parts: string[] = [];
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (value[i] === "," && depth === 0) { parts.push(value.slice(start, i)); start = i + 1; }
  }
  parts.push(value.slice(start));
  return parts;
}

function matchesFilter(row: Row, expression: string): boolean {
  if (expression.startsWith("and(")) return splitFilters(expression.slice(4, -1)).every(part => matchesFilter(row, part));
  if (expression.startsWith("or(")) return splitFilters(expression.slice(3, -1)).some(part => matchesFilter(row, part));
  const [field, operator, ...rest] = expression.split(".");
  const value = rest.join(".");
  if (operator === "eq") return String(row[field]) === value;
  if (operator === "gt") return row[field] != null && String(row[field]) > value;
  if (operator === "is" && value === "null") return row[field] == null;
  throw new Error(`Unsupported filter: ${expression}`);
}
