/**
 * Campaign structure options of Meta's Ads Manager that the panel, the API and Max share:
 * objective, optimization goal, budget mode, bidding, audience and placements. Pure code (no server-only).
 */
import { placementTargeting, type Placements } from "./placements";
import type { AdDestination } from "./ad-options";
import { CITY_RADIUS, MAX_ZIPS, SPECIAL_RADIUS, type GeoAudience } from "./geo-targets";

export type Objective = "OUTCOME_AWARENESS" | "OUTCOME_TRAFFIC" | "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES";
type Goal = { value: string; label: string; pixelEvent?: "PURCHASE" | "LEAD" | "COMPLETE_REGISTRATION" | "ADD_TO_CART" | "INITIATE_CHECKOUT" | "CONTENT_VIEW" };
export type ObjectiveChoice = { objective: Objective; label: string; hint: string; goals: Goal[] };

/** What each destination can be optimized for, in the order the panel shows. The first is the default. */
/** Video views ("Visualizações do vídeo"): Meta looks for who watches 15 seconds or to the end. Only video ads. */
export const VIDEO_VIEWS_GOAL = "THRUPLAY";
const videoViews: Goal = { value: VIDEO_VIEWS_GOAL, label: "Visualizações do vídeo (ThruPlay: 15 s ou até o fim; só anúncio em vídeo)" };
export const objectiveChoices: Record<AdDestination, ObjectiveChoice[]> = {
  WEBSITE: [
    { objective: "OUTCOME_TRAFFIC", label: "Tráfego", hint: "Mais pessoas visitando a página.", goals: [{ value: "LANDING_PAGE_VIEWS", label: "Visualizações da página (quem espera carregar)" }, { value: "LINK_CLICKS", label: "Cliques no link" }] },
    { objective: "OUTCOME_SALES", label: "Vendas", hint: "A Meta procura quem compra. Usa o Pixel.", goals: [{ value: "OFFSITE_CONVERSIONS", label: "Compras", pixelEvent: "PURCHASE" }, { value: "OFFSITE_CONVERSIONS", label: "Início da finalização da compra", pixelEvent: "INITIATE_CHECKOUT" }, { value: "OFFSITE_CONVERSIONS", label: "Adições ao carrinho", pixelEvent: "ADD_TO_CART" }, { value: "VALUE", label: "Maior valor em compras (quem gasta mais)", pixelEvent: "PURCHASE" }] },
    { objective: "OUTCOME_LEADS", label: "Cadastros no site", hint: "A Meta procura quem se cadastra na página. Usa o Pixel.", goals: [{ value: "OFFSITE_CONVERSIONS", label: "Cadastros", pixelEvent: "LEAD" }, { value: "OFFSITE_CONVERSIONS", label: "Cadastros completos", pixelEvent: "COMPLETE_REGISTRATION" }] },
    { objective: "OUTCOME_AWARENESS", label: "Reconhecimento", hint: "Aparecer para o máximo de pessoas.", goals: [{ value: "REACH", label: "Alcance (pessoas diferentes)" }, { value: "IMPRESSIONS", label: "Impressões (vezes exibido)" }, videoViews] },
  ],
  WHATSAPP: [
    { objective: "OUTCOME_ENGAGEMENT", label: "Conversas", hint: "Mais pessoas puxando conversa no WhatsApp.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
    { objective: "OUTCOME_SALES", label: "Vendas por conversa", hint: "A Meta procura quem conversa e compra.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
    { objective: "OUTCOME_LEADS", label: "Cadastros por conversa", hint: "A Meta procura quem conversa e vira contato.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
  ],
  LEAD_FORM: [
    { objective: "OUTCOME_LEADS", label: "Cadastros", hint: "O formulário abre dentro do Facebook ou do Instagram.", goals: [{ value: "LEAD_GENERATION", label: "Mais cadastros" }, { value: "QUALITY_LEAD", label: "Cadastros de mais qualidade" }] },
  ],
  MESSENGER: [
    { objective: "OUTCOME_ENGAGEMENT", label: "Conversas", hint: "Mais pessoas mandando mensagem para a Página no Messenger.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
    { objective: "OUTCOME_SALES", label: "Vendas por conversa", hint: "A Meta procura quem conversa e compra.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
  ],
  INSTAGRAM_DIRECT: [
    { objective: "OUTCOME_ENGAGEMENT", label: "Conversas", hint: "Mais pessoas chamando no Direct do Instagram.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
    { objective: "OUTCOME_SALES", label: "Vendas por conversa", hint: "A Meta procura quem conversa e compra.", goals: [{ value: "CONVERSATIONS", label: "Conversas iniciadas" }] },
  ],
  PHONE_CALL: [
    { objective: "OUTCOME_ENGAGEMENT", label: "Ligações", hint: "O botão liga direto para o seu telefone.", goals: [{ value: "QUALITY_CALL", label: "Ligações (a Meta procura quem liga)" }] },
    { objective: "OUTCOME_LEADS", label: "Contatos por ligação", hint: "A Meta procura quem liga e vira contato.", goals: [{ value: "QUALITY_CALL", label: "Ligações" }] },
  ],
  INSTANT_EXPERIENCE: [
    { objective: "OUTCOME_TRAFFIC", label: "Tráfego", hint: "Mais pessoas abrindo a experiência instantânea.", goals: [{ value: "LINK_CLICKS", label: "Cliques no link" }] },
    { objective: "OUTCOME_AWARENESS", label: "Reconhecimento", hint: "Aparecer para o máximo de pessoas.", goals: [{ value: "REACH", label: "Alcance (pessoas diferentes)" }, videoViews] },
  ],
};
export function defaultObjective(destination: AdDestination): Objective { return objectiveChoices[destination][0].objective; }
export function findGoal(destination: AdDestination, objective: string, goal?: string, pixelEvent?: string) {
  const choice = objectiveChoices[destination].find(c => c.objective === objective);
  if (!choice) return null;
  return choice.goals.find(g => g.value === (goal ?? choice.goals[0].value) && (!g.pixelEvent || !pixelEvent || g.pixelEvent === pixelEvent)) ?? (goal ? null : choice.goals[0]);
}

export const bidStrategies = [
  { value: "LOWEST_COST_WITHOUT_CAP", label: "Mais resultados pelo menor custo (recomendado)" },
  { value: "COST_CAP", label: "Custo-alvo por resultado" },
  { value: "LOWEST_COST_WITH_BID_CAP", label: "Lance máximo" },
] as const;

/** Bidding of ad sets that look for the highest purchase value: Meta accepts no cost or bid cap there, only a minimum return. */
export const valueBidStrategies = [
  { value: "LOWEST_COST_WITHOUT_CAP", label: "Maior valor com a verba (recomendado)" },
  { value: "LOWEST_COST_WITH_MIN_ROAS", label: "Retorno mínimo sobre o gasto (ROAS)" },
] as const;

export { placementOptions, type Platform, type Placements } from "./placements";

export type Interest = { id: string; name: string };
export type AudienceInput = {
  ageMin?: number; ageMax?: number; genders?: number[]; interests?: Interest[];
  customAudiences?: string[]; excludedAudiences?: string[]; advantageAudience?: boolean; placements?: Placements;
  /** Addresses with a radius (pins on the map). */
  places?: { latitude: number; longitude: number; radiusKm: number; name?: string }[];
  zips?: string[];
  /** Cities with their own radius (17 to 80 km; null = only the city), whole states, neighborhoods and districts. */
  cities?: GeoAudience["cities"]; regions?: string[]; neighborhoods?: string[]; subcities?: string[];
  /** Places left out of the audience, in the same shape. */
  excluded?: GeoAudience["excluded"];
};

const fail = (message: string): never => { throw Error(message); };
const id = (v: unknown) => typeof v === "string" && /^\d{1,30}$/.test(v) ? v : fail("Identificador inválido no público.");

const pinOf = (p: unknown, special: boolean) => {
  const r = p as Record<string, unknown>, lat = Number(r.latitude), lng = Number(r.longitude), km = Number(r.radiusKm);
  if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) fail("Endereço com coordenadas inválidas.");
  if (!(km >= (special ? SPECIAL_RADIUS : 1) && km <= 80)) fail(special ? "Nesta categoria o raio mínimo é 25 km." : "Use raio de 1 a 80 km.");
  return { latitude: lat, longitude: lng, radius: Math.round(km), distance_unit: "kilometer" };
};
/** Meta keeps only the first 5 digits of a Brazilian CEP. */
const zipKeys = (raw: unknown[]) => {
  if (raw.length > 5000 || raw.some(z => typeof z !== "string" || !/^\d{5}-?\d{3}$|^\d{5}$/.test(z))) fail("CEP inválido. Use 8 números ou os 5 primeiros.");
  const areas = [...new Set((raw as string[]).map(z => z.replace("-", "").slice(0, 5)))];
  if (areas.length > MAX_ZIPS) fail(`Use até ${MAX_ZIPS} áreas de CEP.`);
  return areas.map(z => ({ key: `BR:${z}` }));
};
/** Cities, states, neighborhoods, CEPs and pins in Meta's shape. */
function geoFields(raw: unknown, special: boolean) {
  const a = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>, out: Record<string, unknown> = {};
  const list = (v: unknown) => Array.isArray(v) ? v : [];
  const codes = (v: unknown, max: number) => { const keys = [...new Set(list(v).map(id))]; if (keys.length > max) fail("Lugares demais no mesmo público."); return keys.map(key => ({ key })); };
  if (special && (list(a.zips).length || list(a.neighborhoods).length || list(a.subcities).length)) fail("Nesta categoria a Meta não permite segmentar por CEP nem bairro.");
  if (list(a.cities).length) {
    if (list(a.cities).length > 250) fail("Use até 250 cidades.");
    out.cities = list(a.cities).map(c => {
      const r = c as Record<string, unknown>, km = r.radiusKm === null || r.radiusKm === undefined ? (special ? SPECIAL_RADIUS : null) : Number(r.radiusKm);
      if (km !== null && !(km >= (special ? SPECIAL_RADIUS : CITY_RADIUS.min) && km <= CITY_RADIUS.max)) fail(`Raio da cidade: de ${special ? SPECIAL_RADIUS : CITY_RADIUS.min} a ${CITY_RADIUS.max} km.`);
      return { key: id(r.key), ...(km === null ? {} : { radius: Math.round(km), distance_unit: "kilometer" }) };
    });
  }
  if (list(a.regions).length) out.regions = codes(a.regions, 27);
  if (list(a.neighborhoods).length) out.neighborhoods = codes(a.neighborhoods, 200);
  if (list(a.subcities).length) out.subcities = codes(a.subcities, 200);
  if (list(a.zips).length) out.zips = zipKeys(list(a.zips));
  if (list(a.places).length) { if (list(a.places).length > 50) fail("Use até 50 endereços."); out.custom_locations = list(a.places).map(p => pinOf(p, special)); }
  return out;
}

/**
 * Meta targeting from the panel's choices. Special categories (housing, jobs, credit) keep the broad
 * audience Meta requires: no age, gender or interest limits.
 */
export function buildTargeting(geo: Record<string, unknown>, raw: unknown, special: boolean): Record<string, unknown> {
  const a = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const t: Record<string, unknown> = { geo_locations: { ...geo } };
  const geoTarget = t.geo_locations as Record<string, unknown>;
  const chosen = geoFields(a, special);
  if (Object.keys(chosen).length) {
    delete geoTarget.countries;
    // CEPs next to the old city_keys field keep replacing those cities; cities sent in the audience are added to them.
    if (chosen.zips && !chosen.cities) delete geoTarget.cities;
    if (chosen.cities && geoTarget.cities) chosen.cities = [...geoTarget.cities as unknown[], ...chosen.cities as unknown[]];
    Object.assign(geoTarget, chosen);
  }
  const excluded = geoFields(a.excluded, false);
  if (Object.keys(excluded).length) { if (special) fail("Nesta categoria a Meta não permite excluir lugares."); t.excluded_geo_locations = excluded; }
  if (!special) {
    const min = a.ageMin === undefined ? 18 : Number(a.ageMin), max = a.ageMax === undefined ? 65 : Number(a.ageMax);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 18 || max > 65 || min > max) fail("Idade de 18 a 65 anos.");
    t.age_min = min; t.age_max = max;
    if (a.genders !== undefined) {
      const g = Array.isArray(a.genders) ? [...new Set(a.genders.map(Number))] : [];
      if (g.some(x => x !== 1 && x !== 2)) fail("Gênero inválido.");
      if (g.length === 1) t.genders = g;
    }
    if (Array.isArray(a.interests) && a.interests.length) {
      if (a.interests.length > 25) fail("Use até 25 interesses.");
      t.flexible_spec = [{ interests: a.interests.map(i => ({ id: id((i as Interest).id), name: String((i as Interest).name ?? "").slice(0, 120) })) }];
    }
  } else if (a.ageMin !== undefined || a.genders !== undefined || (Array.isArray(a.interests) && a.interests.length)) {
    fail("Anúncios de imóveis, emprego ou crédito não podem limitar idade, gênero ou interesses.");
  }
  const audiences = (v: unknown) => Array.isArray(v) ? v.slice(0, 50).map(x => ({ id: id(x) })) : [];
  if (audiences(a.customAudiences).length) t.custom_audiences = audiences(a.customAudiences);
  if (audiences(a.excludedAudiences).length) t.excluded_custom_audiences = audiences(a.excludedAudiences);
  Object.assign(t, placementTargeting(a.placements as Placements | undefined, fail));
  t.targeting_automation = { advantage_audience: a.advantageAudience === true && !special ? 1 : 0 };
  return t;
}

/** Start and end of delivery; a start in the future makes the published campaign wait (scheduling). */
export function parseSchedule(startRaw: unknown, endRaw: unknown, lifetime: boolean, now = Date.now()) {
  const start = startRaw === undefined || startRaw === "" ? null : Date.parse(String(startRaw));
  if (start !== null && (!Number.isFinite(start) || start < now - 5 * 60000 || start > now + 180 * 86400000)) fail("Escolha o início entre agora e 180 dias.");
  const from = start ?? now;
  const end = endRaw === undefined || endRaw === "" ? null : Date.parse(String(endRaw));
  if (end === null && lifetime) fail("Verba total precisa de data de término.");
  if (end !== null && (!Number.isFinite(end) || end < from + 3600000 || end > from + 90 * 86400000)) fail("Escolha o término entre uma hora e 90 dias depois do início.");
  return { start, end, days: end === null ? null : Math.max(1, Math.ceil((end - from) / 86400000)) };
}

/** Text the person and Max confirm before scheduling ("às 00:00 de segunda-feira, 21/12/2026 (horário de Brasília)"). */
export function describeStart(iso: string, timeZone = "America/Sao_Paulo") {
  const date = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone, ...o }).format(date);
  const zone = timeZone === "America/Sao_Paulo" ? "horário de Brasília" : timeZone;
  return `às ${part({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} de ${part({ weekday: "long" })}, ${part({ day: "2-digit", month: "2-digit", year: "numeric" })} (${zone})`;
}

/**
 * Ad scheduling ("Programação de anúncios"): days and whole hours when the ad set delivers. Meta accepts it only
 * with a lifetime budget (pacing_type day_parting), in the viewer's time zone. Days: 0 = Sunday … 6 = Saturday.
 */
export type DayPart = { days: number[]; startHour: number; endHour: number };
export function parseDayparts(raw: unknown) {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw) || raw.length > 14) fail("Use até 14 faixas de horário.");
  const parts = (raw as unknown[]).map(item => {
    const r = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const days = Array.isArray(r.days) ? [...new Set(r.days.map(Number))].sort() : [];
    const start = Number(r.startHour), end = Number(r.endHour);
    if (!days.length || days.some(d => !Number.isInteger(d) || d < 0 || d > 6)) fail("Escolha os dias da semana de cada faixa.");
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > 24 || end - start < 1) fail("Cada faixa vai de uma hora cheia a outra, com pelo menos 1 hora.");
    return { start_minute: start * 60, end_minute: end * 60, days };
  });
  return parts;
}
