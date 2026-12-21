/**
 * Custom formula columns of the Ads Manager ("Criar métrica personalizada"): + - * / and parentheses over the
 * table's own numbers. Parsed by hand, never evaluated as code; a division by zero shows "—".
 */
export const formulaVariables = {
  gasto: "Valor usado", impressoes: "Impressões", alcance: "Alcance", cliques: "Cliques (todos)", cliques_link: "Cliques no link", resultados: "Resultados",
  leads: "Leads", compras: "Compras", valor_compras: "Valor de compras", conversas: "Conversas iniciadas", thruplays: "ThruPlays",
} as const;
export type FormulaVariable = keyof typeof formulaVariables;
export type FormulaFormat = "number" | "money" | "percent";
export type FormulaColumn = { id: string; label: string; expr: string; format: FormulaFormat };
type Token = { kind: "num"; value: number } | { kind: "var"; name: FormulaVariable } | { kind: "op"; value: string };

function tokenize(expr: string): Token[] {
  const out: Token[] = [];
  const re = /\s*(?:(\d+(?:[.,]\d+)?)|([a-z_]+)|([-+*/()]))/gy;
  let m: RegExpExecArray | null, at = 0;
  const text = expr.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trimEnd();
  while (at < text.length && (re.lastIndex = at, m = re.exec(text))) {
    at = re.lastIndex;
    if (m[1]) out.push({ kind: "num", value: Number(m[1].replace(",", ".")) });
    else if (m[2]) { if (!Object.hasOwn(formulaVariables, m[2])) throw Error(`"${m[2]}" não é uma métrica da tabela.`); out.push({ kind: "var", name: m[2] as FormulaVariable }); }
    else out.push({ kind: "op", value: m[3] });
  }
  if (at < text.length) throw Error("Use só métricas, números, + - * / e parênteses.");
  return out;
}
type Node = { n: number } | { v: FormulaVariable } | { op: string; a: Node; b: Node } | { neg: Node };
/** Checks the formula and returns a function of the row's numbers; throws a message for the owner if it is wrong. */
export function compileFormula(expr: string) {
  if (expr.length > 200) throw Error("Fórmula longa demais.");
  const tokens = tokenize(expr);
  if (!tokens.length) throw Error("Escreva a fórmula.");
  let i = 0;
  const peek = () => tokens[i], isOp = (v: string) => { const t = peek(); return t?.kind === "op" && t.value === v; };
  const primary = (): Node => {
    const t = tokens[i++];
    if (!t) throw Error("A fórmula terminou no meio.");
    if (t.kind === "num") return { n: t.value };
    if (t.kind === "var") return { v: t.name };
    if (t.value === "-") return { neg: primary() };
    if (t.value === "(") { const e = sum(); if (!isOp(")")) throw Error("Falta fechar um parêntese."); i++; return e; }
    throw Error(`Sinal "${t.value}" fora do lugar.`);
  };
  const product = (): Node => { let a = primary(); while (isOp("*") || isOp("/")) { const op = (tokens[i++] as { value: string }).value; a = { op, a, b: primary() }; } return a; };
  const sum = (): Node => { let a = product(); while (isOp("+") || isOp("-")) { const op = (tokens[i++] as { value: string }).value; a = { op, a, b: product() }; } return a; };
  const tree = sum();
  if (i < tokens.length) throw Error("Sobrou algo no fim da fórmula.");
  const run = (node: Node, vars: Record<FormulaVariable, number>): number | null => {
    if ("n" in node) return node.n;
    if ("v" in node) return vars[node.v];
    if ("neg" in node) { const x = run(node.neg, vars); return x == null ? null : -x; }
    const a = run(node.a, vars), b = run(node.b, vars);
    if (a == null || b == null) return null;
    if (node.op === "/") return b === 0 ? null : a / b;
    return node.op === "+" ? a + b : node.op === "-" ? a - b : a * b;
  };
  return (vars: Record<FormulaVariable, number>) => { const v = run(tree, vars); return v == null || !Number.isFinite(v) ? null : v; };
}
/** Saved columns read back from the browser: only well-formed ones that still compile. */
export function readFormulaColumns(raw: unknown): FormulaColumn[] {
  return (Array.isArray(raw) ? raw : []).filter((c): c is FormulaColumn => Boolean(c) && typeof c.id === "string" && /^f:[a-z0-9]{1,12}$/.test(c.id) && typeof c.label === "string" && c.label.length <= 60
    && typeof c.expr === "string" && ["number", "money", "percent"].includes(c.format)).filter(c => { try { compileFormula(c.expr); return true; } catch { return false; } }).slice(0, 20);
}
