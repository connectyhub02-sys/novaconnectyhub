import type { PGlite } from "@electric-sql/pglite";

type Row = Record<string, unknown>;
/** The few PostgREST calls the agenda uses, against the real SQL. */
export function agendaClient(db: PGlite) {
  const run = async (sql: string, values: unknown[]) => {
    try { return { data: (await db.query<{ r: Row }>(sql, values)).rows.map(row => row.r), error: null }; }
    catch (error) { return { data: null, error: { message: error instanceof Error ? error.message : String(error) } }; }
  };
  const column = (name: string) => { const [field, key] = name.split("->>"); return key ? `t.${field}->>'${key}'` : `t.${field}`; };
  const fields = (list: string) => {
    const parts: string[] = []; let depth = 0, part = "";
    for (const char of list) { if (char === "(") depth++; if (char === ")") depth--; if (char === "," && !depth) { parts.push(part); part = ""; } else part += char; }
    return [...parts, part].map(text => text.trim()).filter(Boolean).map(text => {
      const joined = text.match(/^(\w+):leads\((.+)\)$/);
      if (joined) return `(select to_jsonb(j) from (select ${joined[2]} from leads l where l.id=t.lead_id) j) as "${joined[1]}"`;
      const [alias, source] = text.split(":");
      return text === "*" ? "t.*" : source ? `t.${source} as "${alias}"` : `t.${text}`;
    }).join(",");
  };
  const from = (table: string) => {
    let verb = "select", wanted = "*", payload: Row[] = [], order: string[] = [], tail = "", conflict = "", returning = false, one = false;
    const where: string[] = [], values: unknown[] = [];
    const put = (value: unknown) => { values.push(value !== null && typeof value === "object" && !Array.isArray(value) ? JSON.stringify(value) : value); return `$${values.length}`; };
    const op = (sign: string) => (name: string, value: unknown) => { where.push(`${column(name)} ${sign} ${put(value)}`); return q; };
    const execute = async () => {
      const filter = where.length ? ` where ${where.join(" and ")}` : "";
      let sql: string;
      if (verb === "select") sql = `select to_jsonb(x) r from (select ${fields(wanted)} from ${table} t${filter}${order.length ? ` order by ${order.join(",")}` : ""}${tail}) x`;
      else if (verb === "update") {
        const sets = Object.entries(payload[0]).map(([key, value]) => `${key}=${put(value)}`).join(",");
        sql = `with x as (update ${table} t set ${sets}${filter} returning t.*) select to_jsonb(x) r from x`;
      } else if (verb === "delete") sql = `with x as (delete from ${table} t${filter} returning t.*) select to_jsonb(x) r from x`;
      else {
        const keys = Object.keys(payload[0]);
        sql = `with x as (insert into ${table}(${keys.join(",")}) values ${payload.map(row => `(${keys.map(key => put(row[key])).join(",")})`).join(",")}${conflict} returning *) select to_jsonb(x) r from x`;
      }
      const result = await run(sql, values);
      if (result.error) return result;
      if (one) return { data: result.data![0] ?? null, error: null };
      return verb === "select" || returning ? result : { data: null, error: null };
    };
    const q = {
      select(list = "*") { if (verb === "select") wanted = list; else returning = true; return q; },
      insert(rows: Row | Row[]) { verb = "insert"; payload = [rows].flat(); return q; },
      upsert(rows: Row | Row[], options: { onConflict: string }) { verb = "insert"; payload = [rows].flat(); conflict = ` on conflict(${options.onConflict}) do nothing`; return q; },
      update(row: Row) { verb = "update"; payload = [row]; return q; },
      delete() { verb = "delete"; return q; },
      eq: op("="), neq: op("<>"), gt: op(">"), gte: op(">="), lt: op("<"), lte: op("<="),
      in(name: string, list: unknown[]) { where.push(`${column(name)}::text = any(${put(list.map(String))}::text[])`); return q; },
      is(name: string) { where.push(`${column(name)} is null`); return q; },
      order(name: string, options?: { ascending?: boolean }) { order = [...order, `t.${name}${options?.ascending === false ? " desc" : ""}`]; return q; },
      limit(n: number) { tail = ` limit ${n}`; return q; },
      range(a: number, b: number) { tail = ` offset ${a} limit ${b - a + 1}`; return q; },
      maybeSingle() { one = true; return execute(); }, single() { one = true; return execute(); },
      then(done: (value: unknown) => unknown, failed?: (reason: unknown) => unknown) { return execute().then(done, failed); },
    };
    return q;
  };
  const rpc = async (name: string, args: Row) => {
    const keys = Object.keys(args);
    const result = await run(`select to_jsonb(${name}(${keys.map((key, i) => `${key}=>$${i + 1}`).join(",")})) r`, keys.map(key => args[key]));
    return result.error ? result : { data: result.data![0], error: null };
  };
  return { from, rpc };
}
