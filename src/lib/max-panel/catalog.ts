import contracts from "./contracts.json";
import { guides } from "./guides";
import { decide, isClosedRoute } from "./policy";
import { panelPages } from "@/lib/panel-map/model";

type Method = { params?: string[]; fields?: string[]; actions?: Record<string, string[]>; form?: { files: string[]; fields: string[]; json?: boolean } };
export const panelContracts = contracts as unknown as Record<string, Record<string, Method>>;
const words = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2);
const levels = { read: "leitura", free: "faz na hora", confirm: "pede confirmação", blocked: "só na tela" } as const;

function describe(route: string) {
  return Object.fromEntries(Object.entries(panelContracts[route]).map(([method, m]) => {
    if (method === "GET") return [method, { ...(m.params ? { params: m.params } : {}), ...(m.actions ? { view: Object.keys(m.actions) } : {}) }];
    const actions = Object.fromEntries(Object.entries(m.actions ?? {}).map(([name, fields]) => [name, `${levels[decide(route, method, name)]}${fields.length ? ": " + fields.join(", ").replace("*", "e outros") : ""}`]));
    return [method, { ...(m.form ? { files: m.form.files, form: m.form.fields } : {}), ...(m.fields ? { fields: m.fields } : {}), ...(m.actions ? { actions } : { level: levels[decide(route, method, "")] }) }];
  }));
}
/** Which screens use each route, so that Max finds "estoque" or "notas" without a manual. */
function labels() {
  const out: Record<string, string[]> = {};
  for (const [path, page] of Object.entries(panelPages())) for (const route of page.apiReferences) if (!page.removed)
    out[route] = [...new Set([...(out[route] ?? []), `${page.title || path}${page.aliases ? " " + String(page.aliases) : ""}`])];
  return out;
}
export function panelActions(query = "") {
  const exact = query.trim().split("?")[0];
  if (panelContracts[exact]) {
    if (isClosedRoute(exact)) return { route: exact, notice: "Esta parte só na tela: senhas, chaves, cartões e acessos ficam com o dono." };
    return { route: exact, methods: describe(exact), guide: guides.find(g => g.routes.includes(exact))?.text };
  }
  const asked = words(query);
  if (!asked.length) return { areas: guides.map(g => ({ name: g.name, routes: g.routes })), notice: "Busque pelo assunto ou mande uma rota. Toda tela do painel tem as suas ações aqui." };
  const guide = guides.map(g => ({ g, score: asked.filter(w => words(`${g.name} ${g.words}`).some(x => x.startsWith(w) || w.startsWith(x))).length }))
    .filter(x => x.score).sort((a, b) => b.score - a.score)[0]?.g;
  const screens = labels();
  const found = Object.keys(panelContracts).filter(r => !isClosedRoute(r)).map(route => {
    const own = words(route), seen = words((screens[route] ?? []).join(" ")), acts = words(Object.values(panelContracts[route]).flatMap(m => Object.keys(m.actions ?? {})).join(" "));
    const has = (list: string[], w: string) => list.some(x => x.startsWith(w) || (x.length > 3 && w.startsWith(x)));
    return { route, score: (guide?.routes.includes(route) ? 4 : 0) + asked.reduce((n, w) => n + (has(own, w) ? 3 : 0) + (has(seen, w) ? 2 : 0) + (has(acts, w) ? 1 : 0), 0) };
  }).filter(x => x.score).sort((a, b) => b.score - a.score);
  return {
    ...(guide ? { area: guide.name, guide: guide.text } : {}),
    routes: found.slice(0, guide ? 4 : 6).map(({ route }) => ({ route, screens: screens[route]?.slice(0, 3), methods: describe(route) })),
    more: found.slice(guide ? 4 : 6, 24).map(x => x.route),
    ...(found.length || guide ? {} : { notice: "Não achei. Tente outra palavra ou o nome da tela." }),
  };
}
