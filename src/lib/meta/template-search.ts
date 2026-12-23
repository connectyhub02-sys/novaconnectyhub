import { describeTemplate, type CampaignTemplate } from "./campaign-templates";

export const plainText = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Words people type for the same thing. Any word of a line finds the templates that carry another one of it. */
const synonyms = [
  ["whatsapp", "whats", "zap", "wpp", "conversa", "mensagem", "chamar"],
  ["formulario", "form", "cadastro", "lead", "contato", "captacao"],
  ["loja", "venda", "vender", "compra", "comprar", "ecommerce"],
  ["promocao", "promocoes", "oferta", "desconto", "cupom", "liquidacao"],
  ["video", "reels", "filmar", "gravar", "gravado"],
  ["carrossel", "carrosel", "carousel", "cartao", "cartoes"],
  ["imagem", "foto", "post"],
  ["remarketing", "retargeting", "lembrete", "reconquistar"],
  ["lookalike", "semelhante", "parecida", "parecido"],
  ["demonstracao", "demonstracoes", "demo", "apresentacao", "teste", "testar", "testa", "experimentar"],
  ["gratis", "gratuito", "gratuita"],
  ["orcamento", "proposta", "cotacao"],
  ["agendar", "marcar", "agenda", "horario", "reserva", "reservar"],
  ["local", "regiao", "bairro", "perto", "vizinho"],
  ["cliente", "fregues", "comprador"],
  ["reconhecimento", "conhecido", "marca", "alcance"],
  ["trafego", "visita", "visitas", "clique"],
];
/** Words that carry no search meaning here ("campanhas em CBO" looks for CBO). */
const ignored = new Set("a o as os e em de da do das dos com para por no na nos nas um uma que quero ver tem campanha campanhas modelo modelos anuncio anuncios".split(" "));
const singular = (w: string) => w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w;

type Indexed = { title: string; summary: string; all: string };
const cache = new WeakMap<CampaignTemplate, Indexed>();
function indexOf(t: CampaignTemplate): Indexed {
  const known = cache.get(t); if (known) return known;
  const d = describeTemplate(t), cbo = t.budgetMode === "CAMPAIGN";
  const place = t.destination === "WHATSAPP" ? "whatsapp conversa mensagem" : t.destination === "LEAD_FORM" ? "formulario cadastro lead" : "loja pagina site";
  const kind = { OUTCOME_SALES: "vendas conversao", OUTCOME_TRAFFIC: "trafego visitas", OUTCOME_AWARENESS: "reconhecimento alcance", OUTCOME_LEADS: "cadastros leads", OUTCOME_ENGAGEMENT: "engajamento conversas" }[t.objective] ?? "";
  const material = t.format === "video" ? "video reels" : t.format === "carousel" ? "carrossel cartoes" : "imagem foto";
  const flags = [cbo ? "cbo advantage verba na campanha" : "abo verba no publico conjunto", t.offer && "promocao oferta", t.again && "remarketing ja conhecem voce", /semelhante/i.test(t.audienceHint ?? "") && "lookalike semelhante", t.scope === "country" ? "brasil nacional" : "local regiao perto"].filter(Boolean).join(" ");
  const made = { title: plainText(t.name), summary: plainText([t.why, t.headline, t.bestFor, place, kind, material, flags].filter(Boolean).join(" ")), all: "" };
  made.all = plainText([made.title, made.summary, t.message, t.description, t.area, t.audienceHint, d.goal, d.special, ...(t.how ?? []), ...(t.custom ?? []).flatMap(c => [c.label, ...c.options]),
    `${t.budget} reais por dia`, `${t.days} dias`, t.radiusKm && t.scope === "local" ? `${t.radiusKm} km` : ""].filter(Boolean).join(" "));
  cache.set(t, made); return made;
}
/** True when some word of the text starts with the term; short ones ("cbo", "25") must match the whole word unless still being typed. */
const starts = (text: string, term: string) => (" " + text.replace(/[^a-z0-9]+/g, " ")).includes(" " + term);

function score(t: CampaignTemplate, term: string): number {
  const ix = indexOf(t), direct = singular(term);
  const at = (w: string) => starts(ix.title, w) ? 8 : starts(ix.summary, w) ? 4 : starts(ix.all, w) ? 2 : 0;
  const own = at(direct);
  if (own || direct.length < 3) return own;
  const same = synonyms.filter(g => g.some(w => singular(w) === direct || (direct.length >= 5 && w.startsWith(direct)))).flat();
  return same.some(w => at(singular(w)) >= 4) ? 1 : 0;
}

/**
 * Searches everything a template carries (name, description, ad text, steps, questions, structure, place, budget), best
 * matches first. With several words, templates that have all of them win; if none has, the closest ones come back.
 */
export function searchTemplates<T extends CampaignTemplate>(list: T[], query: string): { items: T[]; partial: boolean } {
  const typed = plainText(query).split(/[^a-z0-9]+/).filter(Boolean), useful = typed.filter(w => !ignored.has(w)), terms = useful.length ? useful : [];
  if (!terms.length) return { items: list, partial: false };
  const rated = list.map((t, i) => { const s = terms.map(w => score(t, w)); return { t, i, hits: s.filter(Boolean).length, total: s.reduce((a, b) => a + b, 0) }; });
  const full = rated.filter(r => r.hits === terms.length), pool = full.length ? full : rated.filter(r => r.hits > 0);
  return { items: pool.sort((a, b) => b.hits - a.hits || b.total - a.total || a.i - b.i).map(r => r.t), partial: !full.length && pool.length > 0 };
}
