/** A Google Ads campaign as the owner sees it, its checks and the exact operations sent to Google (pure code). */
import { cleanGeoItems, type GeoItem } from "@/lib/meta/geo-targets";
import { interestFits } from "./interests";
import { cleanSuffix, suffixProblem } from "./tracking-model";

export type CampaignKind = "SEARCH" | "PERFORMANCE_MAX" | "DEMAND_GEN" | "DISPLAY" | "SHOPPING";
export type MatchType = "BROAD" | "PHRASE" | "EXACT";
export type Keyword = { text: string; match: MatchType };
export type AdGroupPlan = { name: string; keywords: Keyword[]; headlines: string[]; descriptions: string[]; path1: string; path2: string };
export type Sitelink = { text: string; line1: string; line2: string; url: string };
export type Schedule = { days: number[]; start: number; end: number };
export type Bidding = "CLICKS" | "CONVERSIONS" | "VALUE";
export type PriceUnit = "" | "PER_HOUR" | "PER_DAY" | "PER_WEEK" | "PER_MONTH" | "PER_YEAR" | "PER_NIGHT";
export type PriceItem = { header: string; description: string; value: number; unit: PriceUnit; url: string };
export type Promotion = { target: string; kind: "percent" | "money"; amount: number; upTo: boolean; code: string; minimum: number | null; until: string | null; url: string };
export type LeadField = "FULL_NAME" | "PHONE_NUMBER" | "EMAIL" | "CITY";
export type CampaignPlan = {
  kind: CampaignKind; name: string; url: string; daily: number; days: number | null; /** First day, when it is not today. */ startDate: string | null; /** Codes at the end of the links. */ urlSuffix: string; bidding: Bidding; maxCpc: number | null; targetCpa: number | null; targetRoas: number | null; /** Shared (portfolio) bidding strategy of the account, instead of a goal only for this campaign. */ strategyId: string;
  country: boolean; geo: GeoItem[]; schedule: Schedule[]; negatives: string[]; aiMax: boolean;
  groups: AdGroupPlan[];
  sitelinks: Sitelink[]; callouts: string[]; services: string[]; phone: string; whatsapp: { phone: string; message: string } | null;
  leadForm: { headline: string; description: string; fields: LeadField[]; privacyUrl: string } | null;
  /** Shown under a search ad. */ prices: PriceItem[]; pricesFrom: boolean; promotion: Promotion | null;
  /** Google's ready-made audiences; in Search they only observe unless `audienceOnly`. */ interests: string[]; audienceOnly: boolean; /** Made by the owner from searched words and sites. */ customAudiences: string[];
  businessName: string; longHeadlines: string[]; images: string[]; logos: string[]; videos: string[]; searchThemes: string[]; audiences: string[]; ages: string[]; merchantId: string;
};
export const kindInfo: Record<CampaignKind, { label: string; short: string; where: string; when: string; minDaily: number }> = {
  SEARCH: { label: "Pesquisa", short: "Pesquisa", where: "Resultados do Google", when: "Aparece para quem está procurando agora. É o melhor começo.", minDaily: 5 },
  PERFORMANCE_MAX: { label: "Performance Max", short: "PMax", where: "Pesquisa, YouTube, Maps, Gmail e sites", when: "O Google escolhe onde mostrar. Rende mais com conversões medidas.", minDaily: 10 },
  DEMAND_GEN: { label: "Geração de demanda", short: "YouTube", where: "YouTube, Shorts, Discover e Gmail", when: "Mostra imagem ou vídeo para quem ainda não procurou.", minDaily: 26 },
  DISPLAY: { label: "Rede de Display", short: "Display", where: "Sites e aplicativos parceiros", when: "Bom para lembrar quem já visitou você.", minDaily: 5 },
  SHOPPING: { label: "Shopping", short: "Shopping", where: "Vitrine de produtos do Google", when: "Mostra foto e preço dos produtos da loja.", minDaily: 5 },
};
/** Where Google accepts a shared strategy: target cost per conversion or target return. */
export const sharedStrategyType = (kind: string, bidding: string) => bidding === "CONVERSIONS" && (kind === "SEARCH" || kind === "DISPLAY") ? "TARGET_CPA" as const : bidding === "VALUE" && (kind === "SEARCH" || kind === "SHOPPING") ? "TARGET_ROAS" as const : null;
export const matchLabels: Record<MatchType, { label: string; hint: string }> = {
  PHRASE: { label: "Frase", hint: "Buscas com o mesmo sentido da frase" }, EXACT: { label: "Exata", hint: "Só buscas com o mesmo significado" }, BROAD: { label: "Ampla", hint: "Buscas relacionadas, alcance maior" },
};
export const LIMITS = { headline: 30, description: 90, longHeadline: 90, path: 15, sitelink: 25, sitelinkLine: 35, callout: 25, service: 25, businessName: 25, keyword: 80, headlines: 15, descriptions: 4, keywords: 50, groups: 10, negatives: 200, price: 25, promotion: 20 };
export const ageRanges: Record<string, string> = { AGE_RANGE_18_24: "18 a 24", AGE_RANGE_25_34: "25 a 34", AGE_RANGE_35_44: "35 a 44", AGE_RANGE_45_54: "45 a 54", AGE_RANGE_55_64: "55 a 64", AGE_RANGE_65_UP: "65 ou mais" };
export const priceUnits: Record<PriceUnit, string> = { "": "Preço único", PER_HOUR: "Por hora", PER_DAY: "Por dia", PER_WEEK: "Por semana", PER_MONTH: "Por mês", PER_YEAR: "Por ano", PER_NIGHT: "Por noite" };
export const leadFieldLabels: Record<LeadField, string> = { FULL_NAME: "Nome", PHONE_NUMBER: "Telefone", EMAIL: "E-mail", CITY: "Cidade" };
export const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const dayNames = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const list = (v: unknown) => Array.isArray(v) ? v : [];
export const cleanLine = (v: unknown, max = 2000) => String(v ?? "").replace(/\u2014/g, ",").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
const unique = (items: string[]) => items.filter((t, i) => t && items.findIndex(o => o.toLowerCase() === t.toLowerCase()) === i);
export const cleanKeyword = (v: unknown) => cleanLine(v).toLowerCase().replace(/[^\p{L}\p{N}\s'&/.+#-]/gu, " ").replace(/\s+/g, " ").trim();
/** Shortens a sentence at a whole word, for texts written by the AI. */
export function fit(text: unknown, max: number) {
  const t = cleanLine(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1), at = cut.lastIndexOf(" ");
  return (at > max * 0.5 ? cut.slice(0, at) : t.slice(0, max)).replace(/[\s,.;:-]+$/, "").replace(/\s(de|do|da|e|em|com|para|no|na|a|o|por)$/i, "");
}
/** "+55 47 98855-6936" → { country, number } or null. Brazilian numbers only. */
export function brPhone(raw: string) {
  const d = raw.replace(/\D/g, "").replace(/^0+/, "").replace(/^55(?=\d{10,11}$)/, "");
  return /^[1-9]{2}\d{8,9}$/.test(d) ? d : null;
}
export const youtubeId = (raw: string) => /(?:v=|youtu\.be\/|shorts\/|embed\/|^)([A-Za-z0-9_-]{11})(?:[?&#].*)?$/.exec(raw.trim())?.[1] ?? null;
const safeUrl = (raw: unknown) => { try { const t = String(raw ?? "").trim(), u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return u.protocol === "https:" && u.hostname.includes(".") && !u.username ? u.toString() : ""; } catch { return ""; } };
const money = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };

/** Search does not take them: there the keywords already do that job. */
export const customAudienceKinds: CampaignKind[] = ["DISPLAY", "DEMAND_GEN", "PERFORMANCE_MAX"];
/** Accepts what the screen, a template, the AI or Max sends and returns a complete plan, never throwing. */
export function normalizePlan(raw: unknown): CampaignPlan {
  const p = rec(raw), kind = (Object.keys(kindInfo) as CampaignKind[]).find(k => k === p.kind) ?? "SEARCH", url = safeUrl(p.url), wa = rec(p.whatsapp), form = rec(p.leadForm), promo = rec(p.promotion);
  const lines = (v: unknown, max: number) => unique(list(v).map(t => cleanLine(t))).slice(0, max);
  return {
    kind, name: cleanLine(p.name, 120), url, daily: money(p.daily) ?? kindInfo[kind].minDaily, days: Number(p.days) >= 1 ? Math.min(365, Math.round(Number(p.days))) : null, startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(p.startDate ?? "")) && !Number.isNaN(Date.parse(String(p.startDate))) ? String(p.startDate) : null, urlSuffix: cleanSuffix(p.urlSuffix),
    bidding: p.bidding === "CONVERSIONS" || p.bidding === "VALUE" ? p.bidding : "CLICKS", maxCpc: money(p.maxCpc), targetCpa: money(p.targetCpa), targetRoas: money(p.targetRoas), strategyId: /^\d{1,20}$/.test(String(p.strategyId ?? "")) && sharedStrategyType(kind, String(p.bidding)) ? String(p.strategyId) : "",
    country: p.country === true || (p.country === undefined && !list(p.geo).length), geo: cleanGeoItems(p.geo).slice(0, 60),
    schedule: list(p.schedule).map(rec).map(s => ({ days: [...new Set(list(s.days).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d < 7))].sort(), start: Math.round(Number(s.start)), end: Math.round(Number(s.end)) }))
      .filter(s => s.days.length && s.start >= 0 && s.end <= 24 && s.start < s.end).slice(0, 6),
    negatives: unique(list(p.negatives).map(cleanKeyword)).slice(0, LIMITS.negatives), aiMax: p.aiMax === true,
    groups: list(p.groups).map(rec).slice(0, LIMITS.groups).map((g, i) => ({ name: cleanLine(g.name, 100) || `Grupo ${i + 1}`,
      keywords: list(g.keywords).map(rec).map(k => ({ text: cleanKeyword(k.text), match: (k.match === "EXACT" || k.match === "BROAD" ? k.match : "PHRASE") as MatchType }))
        .filter((k, n, all) => k.text && all.findIndex(o => o.text === k.text && o.match === k.match) === n).slice(0, LIMITS.keywords),
      headlines: lines(g.headlines, LIMITS.headlines), descriptions: lines(g.descriptions, LIMITS.descriptions), path1: cleanLine(g.path1).replace(/\s/g, "-"), path2: cleanLine(g.path2).replace(/\s/g, "-") })),
    sitelinks: list(p.sitelinks).map(rec).map(s => ({ text: cleanLine(s.text), line1: cleanLine(s.line1), line2: cleanLine(s.line2), url: safeUrl(s.url) || url })).filter(s => s.text).slice(0, 8),
    callouts: lines(p.callouts, 10), services: lines(p.services, 10), phone: cleanLine(p.phone, 30), whatsapp: wa.phone ? { phone: cleanLine(wa.phone, 30), message: cleanLine(wa.message, 140) } : null,
    leadForm: form.headline ? { headline: cleanLine(form.headline), description: cleanLine(form.description), privacyUrl: safeUrl(form.privacyUrl),
      fields: [...new Set(["FULL_NAME", "PHONE_NUMBER", ...list(form.fields).map(String)])].filter((f): f is LeadField => f in leadFieldLabels) } : null,
    prices: list(p.prices).map(rec).map(i => ({ header: cleanLine(i.header), description: cleanLine(i.description), value: money(i.value) ?? 0, unit: (Object.hasOwn(priceUnits, String(i.unit ?? "")) ? String(i.unit ?? "") : "") as PriceUnit, url: safeUrl(i.url) || url })).filter(i => i.header || i.description || i.value).slice(0, 8), pricesFrom: p.pricesFrom === true,
    promotion: promo.target || promo.amount ? { target: cleanLine(promo.target), kind: promo.kind === "money" ? "money" : "percent", amount: money(promo.amount) ?? 0, upTo: promo.upTo === true, code: cleanLine(promo.code, 30), minimum: money(promo.minimum), until: /^\d{4}-\d{2}-\d{2}$/.test(String(promo.until ?? "")) ? String(promo.until) : null, url: safeUrl(promo.url) || url } : null,
    interests: unique(list(p.interests).map(String)).filter(i => interestFits(i, kind)).slice(0, 30), audienceOnly: p.audienceOnly === true, customAudiences: customAudienceKinds.includes(kind) ? unique(list(p.customAudiences).map(String)).filter(a => /^\d{1,20}$/.test(a)).slice(0, 10) : [],
    businessName: cleanLine(p.businessName), longHeadlines: lines(p.longHeadlines, 5), images: lines(p.images, 15), logos: lines(p.logos, 5), videos: unique(list(p.videos).map(v => youtubeId(String(v)) ?? "")).slice(0, 5),
    searchThemes: unique(list(p.searchThemes).map(cleanKeyword)).slice(0, 25), audiences: lines(p.audiences, 20).filter(a => /^\d{1,20}$/.test(a)), ages: lines(p.ages, 6).filter(a => a in ageRanges), merchantId: /^\d{4,15}$/.test(String(p.merchantId ?? "")) ? String(p.merchantId) : "",
  };
}

/** What Google refuses in an ad text, said before sending. */
export function textProblem(text: string, max: number, what: string, headline = false): string | null {
  if (text.length > max) return `${what} "${text.slice(0, 40)}" passou de ${max} letras (tem ${text.length}).`;
  if (/!.*!/.test(text) || (headline && text.includes("!"))) return `${what} "${text}": o Google não aceita exclamação ${headline ? "em títulos" : "repetida"}.`;
  if (/(\(?\d{2}\)?\s?)?9?\d{4}[-\s]\d{4}/.test(text)) return `${what} "${text}": telefone vai no recurso de ligação, não no texto.`;
  if (/[?.*]{2,}|[★☆♥►→✓✔]/.test(text)) return `${what} "${text}": o Google não aceita símbolos ou pontuação repetida.`;
  if (/\b[A-ZÀ-Ú]{5,}\b(?:\s+[A-ZÀ-Ú]{4,}\b)+/.test(text)) return `${what} "${text}": evite escrever tudo em maiúsculas.`;
  return null;
}
const visual = (k: CampaignKind) => k === "PERFORMANCE_MAX" || k === "DEMAND_GEN" || k === "DISPLAY";
/** Prices and promotion, checked the same way when the campaign is created and later in "Editar". */
export function extraProblems(p: Pick<CampaignPlan, "prices" | "promotion">): string[] {
  const out: (string | null | false)[] = [];
  if (p.prices.length) {
    out.push(p.prices.length < 3 && "Informe pelo menos 3 preços ou deixe a lista vazia.", new Set(p.prices.map(i => i.header.toLowerCase())).size !== p.prices.length && "Dois preços estão com o mesmo nome.");
    for (const i of p.prices) out.push(!i.header && "Dê um nome para cada preço.", !i.description && `Preço "${i.header}": escreva uma linha de descrição.`, !(i.value > 0) && `Preço "${i.header}": informe o valor.`, !i.url && `Preço "${i.header}": informe a página.`, textProblem(i.header, LIMITS.price, "Preço", true), textProblem(i.description, LIMITS.price, "Descrição do preço", true));
  }
  if (p.promotion) { const x = p.promotion; out.push(!x.target && "Diga em que vale a promoção.", textProblem(x.target, LIMITS.promotion, "Promoção", true), x.kind === "percent" ? !(x.amount >= 1 && x.amount <= 100) && "O desconto precisa ficar entre 1% e 100%." : !(x.amount > 0) && "Informe o valor do desconto.", x.code.length > 15 && "O cupom aceita até 15 letras.", Boolean(x.code && x.minimum) && "Use o cupom ou o valor mínimo de compra. O Google não aceita os dois juntos.", !x.url && "Informe a página da promoção."); }
  return out.filter((m): m is string => Boolean(m));
}
/** Everything missing or wrong, in the order of the screen. Empty = ready to send. */
export function planProblems(p: CampaignPlan): string[] {
  const out: string[] = [], add = (m: string | null | false) => { if (m && !out.includes(m)) out.push(m); }, info = kindInfo[p.kind];
  add(p.name.length < 3 && "Dê um nome à campanha.");
  add(!p.url && p.kind !== "SHOPPING" && "Informe a página para onde o anúncio leva.");
  add(/^https:\/\/([a-z0-9-]+\.)*(wa\.me|whatsapp\.com|bit\.ly|t\.me)\//i.test(p.url) && "O Google não aceita link direto do WhatsApp ou encurtado como página. Use a sua loja ou site e ligue o botão de WhatsApp.");
  add((p.daily < info.minDaily || p.daily > 100000) && `A verba por dia precisa ficar entre R$ ${info.minDaily} e R$ 100.000.`);
  add(suffixProblem(p.urlSuffix));
  add(!p.country && !p.geo.some(g => !g.exclude) && "Escolha onde anunciar.");
  add(p.geo.some(g => g.exclude && (g.kind === "pin" || g.radiusKm)) && "O Google só exclui cidades, estados e bairros inteiros, não um raio no mapa.");
  add(p.kind === "DEMAND_GEN" && !p.country && p.geo.some(g => !g.exclude && (g.kind === "pin" || g.radiusKm)) && "Em Geração de demanda o Google aceita cidade, estado ou CEP, mas não um raio no mapa.");
  if (p.kind === "SEARCH") {
    add(!p.groups.length && "Crie pelo menos um grupo de anúncios.");
    for (const g of p.groups) {
      add(!g.keywords.length && `Grupo "${g.name}": escolha pelo menos uma palavra-chave.`);
      for (const k of g.keywords) add((k.text.length > LIMITS.keyword || k.text.split(" ").length > 10) && `Palavra-chave "${k.text.slice(0, 40)}": use no máximo 10 palavras.`);
      add(g.headlines.length < 3 && `Grupo "${g.name}": escreva pelo menos 3 títulos diferentes.`);
      add(g.descriptions.length < 2 && `Grupo "${g.name}": escreva pelo menos 2 descrições.`);
      g.headlines.forEach(t => add(textProblem(t, LIMITS.headline, "Título", true))); g.descriptions.forEach(t => add(textProblem(t, LIMITS.description, "Descrição")));
      add((g.path1.length > LIMITS.path || g.path2.length > LIMITS.path) && `Grupo "${g.name}": o final do endereço aceita até ${LIMITS.path} letras.`);
    }
    add(new Set(p.groups.map(g => g.name.toLowerCase())).size !== p.groups.length && "Dois grupos estão com o mesmo nome.");
    const clash = p.groups.flatMap(g => g.keywords).find(k => p.negatives.includes(k.text));
    add(clash ? `"${clash.text}" está ao mesmo tempo nas palavras-chave e nas bloqueadas.` : null);
  }
  if (visual(p.kind)) {
    const g = p.groups[0];
    add(p.kind !== "DISPLAY" && !p.businessName && "Informe o nome da empresa."); add(p.businessName.length > LIMITS.businessName && `O nome da empresa aceita até ${LIMITS.businessName} letras.`);
    add((g?.headlines.length ?? 0) < (p.kind === "PERFORMANCE_MAX" ? 3 : 1) && `Escreva pelo menos ${p.kind === "PERFORMANCE_MAX" ? "3 títulos" : "1 título"}.`);
    add((g?.descriptions.length ?? 0) < (p.kind === "PERFORMANCE_MAX" ? 2 : 1) && `Escreva pelo menos ${p.kind === "PERFORMANCE_MAX" ? "2 descrições" : "1 descrição"}.`);
    add(p.kind !== "DEMAND_GEN" && !p.longHeadlines.length && "Escreva o título longo.");
    add(p.kind === "DEMAND_GEN" && p.videos.length > 0 && !p.longHeadlines.length && "Escreva o título longo do vídeo.");
    g?.headlines.forEach(t => add(textProblem(t, p.kind === "DEMAND_GEN" ? 40 : LIMITS.headline, "Título", true))); p.longHeadlines.forEach(t => add(textProblem(t, LIMITS.longHeadline, "Título longo", true)));
    g?.descriptions.forEach(t => add(textProblem(t, LIMITS.description, "Descrição")));
    add(!p.images.length && !(p.kind === "DEMAND_GEN" && p.videos.length) && "Escolha pelo menos uma imagem.");
    add(p.kind !== "DISPLAY" && !p.logos.length && "Escolha o logotipo da empresa.");
  }
  add(p.kind === "SHOPPING" && !p.merchantId && "Escolha o Merchant Center com os produtos.");
  for (const s of p.sitelinks) { add(textProblem(s.text, LIMITS.sitelink, "Link extra", true)); add(Boolean(s.line1) !== Boolean(s.line2) && `Link extra "${s.text}": preencha as duas linhas ou nenhuma.`); [s.line1, s.line2].forEach(t => t && add(textProblem(t, LIMITS.sitelinkLine, "Texto do link"))); }
  p.callouts.forEach(t => add(textProblem(t, LIMITS.callout, "Destaque", true)));
  add(p.services.length > 0 && p.services.length < 3 && "Informe pelo menos 3 serviços ou deixe a lista vazia."); p.services.forEach(t => add(textProblem(t, LIMITS.service, "Serviço", true)));
  extraProblems(p).forEach(add);
  add(p.kind === "SEARCH" && p.audienceOnly && !p.audiences.length && !p.interests.length && "Escolha o público ou volte para mostrar a todos.");
  add(p.phone && !brPhone(p.phone) ? "Confira o telefone de ligação, com DDD." : null);
  add(p.whatsapp && !brPhone(p.whatsapp.phone) ? "Confira o número do WhatsApp, com DDD." : null);
  if (p.leadForm) { add(textProblem(p.leadForm.headline, 30, "Título do formulário", true)); add(textProblem(p.leadForm.description, 200, "Texto do formulário")); add(p.leadForm.description.length < 3 && "Escreva o texto do formulário."); add(!p.leadForm.privacyUrl && "Informe a página de privacidade do formulário."); }
  add(p.bidding === "VALUE" && ["DEMAND_GEN", "DISPLAY"].includes(p.kind) && p.targetRoas === null && "Informe o retorno desejado para otimizar por valor.");
  return out;
}
export const planTotal = (p: Pick<CampaignPlan, "daily" | "days">) => p.daily * (p.days ?? 30);

/** Media already prepared for Google: base64 files cut in the accepted proportions, one entry per library image. */
export type PlanMedia = { landscape: string[]; square: string[]; portrait: string[]; logos: string[] };
export type BuildInput = { customerId: string; plan: CampaignPlan; status: "PAUSED" | "ENABLED"; stamp: string; media?: PlanMedia; today: string; geoTargets: Record<string, string> };
type Op = Record<string, Record<string, unknown>>;
export const micros = (v: number) => String(Math.round(v * 100) * 10000);

const bidding = (p: CampaignPlan, root: string): Record<string, unknown> => {
  if (p.strategyId) return { biddingStrategy: `${root}/biddingStrategies/${p.strategyId}` };
  if (p.bidding === "CONVERSIONS") return { maximizeConversions: p.targetCpa ? { targetCpaMicros: micros(p.targetCpa) } : {} };
  if (p.bidding === "VALUE") return { maximizeConversionValue: p.targetRoas ? { targetRoas: p.targetRoas } : {} };
  // Performance Max only accepts conversion goals.
  if (p.kind === "PERFORMANCE_MAX") return { maximizeConversions: {} };
  if (p.kind === "SHOPPING") return { manualCpc: {} };
  return { targetSpend: p.maxCpc ? { cpcBidCeilingMicros: micros(p.maxCpc) } : {} };
};
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export function placeCriteria(p: Pick<CampaignPlan, "country" | "geo">, geoTargets: Record<string, string>) {
  const out: Record<string, unknown>[] = p.country ? [{ location: { geoTargetConstant: "geoTargetConstants/2076" } }] : [];
  for (const g of p.geo) {
    if (p.country && !g.exclude) continue;
    if (g.exclude) { const id = geoTargets[`${g.kind}:${g.key}`] ?? (g.kind === "zip" || g.kind === "pin" ? "" : g.key); if (id) out.push({ negative: true, location: { geoTargetConstant: `geoTargetConstants/${id}` } }); continue; }
    if (g.lat !== undefined && g.lng !== undefined && (g.kind === "pin" || g.radiusKm)) {
      out.push({ proximity: { geoPoint: { latitudeInMicroDegrees: Math.round(g.lat * 1e6), longitudeInMicroDegrees: Math.round(g.lng * 1e6) }, radius: g.radiusKm ?? 5, radiusUnits: "KILOMETERS" } }); continue;
    }
    const id = geoTargets[`${g.kind}:${g.key}`] ?? (g.kind === "zip" ? "" : g.key);
    if (id) out.push({ location: { geoTargetConstant: `geoTargetConstants/${id}` } });
  }
  return out;
}
/** Saved lists and Google's ready-made audiences, in the shape shared by campaigns, groups and audiences. */
export const audienceCriteria = (root: string, lists: string[], ready: string[], custom: string[] = []): Record<string, unknown>[] => [...custom.map(id => ({ customAudience: { customAudience: `${root}/customAudiences/${id}` } })), ...lists.map(id => ({ userList: { userList: `${root}/userLists/${id}` } })), ...ready.map(id => ({ userInterest: { userInterestCategory: `${root}/userInterests/${id}` } }))];
export type ExtraPlan = Pick<CampaignPlan, "sitelinks" | "callouts" | "services" | "phone" | "whatsapp" | "leadForm" | "prices" | "pricesFrom" | "promotion" | "businessName" | "name" | "url">;
/** Everything that goes under the ad, as assets still to be created and the place each one is linked to. */
export function extraAssets(p: ExtraPlan, name: string): { fieldType: string; create: Record<string, unknown> }[] {
  const out: { fieldType: string; create: Record<string, unknown> }[] = [], put = (fieldType: string, create: Record<string, unknown>) => out.push({ fieldType, create }), brl = (v: number) => ({ currencyCode: "BRL", amountMicros: micros(v) });
  p.sitelinks.forEach(s => put("SITELINK", { finalUrls: [s.url], sitelinkAsset: { linkText: s.text, ...(s.line1 && s.line2 ? { description1: s.line1, description2: s.line2 } : {}) } }));
  p.callouts.forEach(t => put("CALLOUT", { calloutAsset: { calloutText: t } }));
  if (p.services.length >= 3) put("STRUCTURED_SNIPPET", { structuredSnippetAsset: { header: "Serviços", values: p.services } });
  if (p.prices.length >= 3) put("PRICE", { priceAsset: { type: "SERVICES", languageCode: "pt-BR", ...(p.pricesFrom ? { priceQualifier: "FROM" } : {}), priceOfferings: p.prices.map(i => ({ header: i.header, description: i.description, price: brl(i.value), ...(i.unit ? { unit: i.unit } : {}), finalUrl: i.url })) } });
  if (p.promotion) { const x = p.promotion; put("PROMOTION", { finalUrls: [x.url], promotionAsset: { promotionTarget: x.target, languageCode: "pt-BR", ...(x.kind === "percent" ? { percentOff: String(Math.round(x.amount * 10000)) } : { moneyAmountOff: brl(x.amount) }), ...(x.upTo ? { discountModifier: "UP_TO" } : {}), ...(x.code ? { promotionCode: x.code } : x.minimum ? { ordersOverAmount: brl(x.minimum) } : {}), ...(x.until ? { endDate: x.until } : {}) } }); }
  const phone = brPhone(p.phone), wa = p.whatsapp ? brPhone(p.whatsapp.phone) : null;
  if (phone) put("CALL", { callAsset: { countryCode: "BR", phoneNumber: phone } });
  if (wa) put("BUSINESS_MESSAGE", { name: `${name} · WhatsApp`, businessMessageAsset: { messageProvider: "WHATSAPP", starterMessage: p.whatsapp!.message || "Olá! Vim pelo anúncio do Google.", callToAction: { callToActionSelection: "CONTACT_US", callToActionDescription: "Fale no WhatsApp" }, whatsappInfo: { countryCode: "BR", phoneNumber: wa } } });
  if (p.leadForm) put("LEAD_FORM", { name: `${name} · formulário`, finalUrls: [p.url], leadFormAsset: { businessName: (p.businessName || p.name).slice(0, 25), headline: p.leadForm.headline, description: p.leadForm.description, callToActionType: "CONTACT_US", callToActionDescription: "Receba contato",
    privacyPolicyUrl: p.leadForm.privacyUrl, fields: p.leadForm.fields.map(inputType => ({ inputType })), postSubmitHeadline: "Recebemos seu contato", postSubmitDescription: "Nossa equipe vai falar com você em breve." } });
  return out;
}
/** One atomic request: Google creates the whole campaign or nothing. */
export function buildOperations({ customerId, plan: p, status, stamp, media, today, geoTargets }: BuildInput): Op[] {
  let temp = 0; const root = `customers/${customerId}`, next = (type: string) => `${root}/${type}/${-(++temp)}`;
  const budget = next("campaignBudgets"), campaign = next("campaigns"), ops: Op[] = [], assets: Op[] = [], name = `${p.name} · ${stamp}`, /* a date that has passed means "now" */ first = p.startDate && p.startDate > today ? p.startDate : today;
  const op = (type: string, create: Record<string, unknown>) => ops.push({ [type]: { create } });
  const asset = (create: Record<string, unknown>) => { const resourceName = next("assets"); assets.push({ assetOperation: { create: { resourceName, ...create } } }); return resourceName; };
  const link = (id: string, fieldType: string) => op("campaignAssetOperation", { campaign, asset: id, fieldType });
  op("campaignBudgetOperation", { resourceName: budget, name, amountMicros: micros(p.daily), deliveryMethod: "STANDARD", explicitlyShared: false });
  op("campaignOperation", { resourceName: campaign, name, status, campaignBudget: budget, advertisingChannelType: p.kind, containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING", ...bidding(p, root),
    ...(first !== today ? { startDateTime: `${first} 00:00:00` } : {}), ...(p.days ? { endDateTime: `${addDays(first, p.days)} 23:59:59` } : {}), ...(p.urlSuffix ? { finalUrlSuffix: p.urlSuffix } : {}),
    ...(p.kind === "SEARCH" ? { networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false }, aiMaxSetting: { enableAiMax: p.aiMax }, ...(p.audiences.length || p.interests.length ? { targetingSetting: { targetRestrictions: [{ targetingDimension: "AUDIENCE", bidOnly: !p.audienceOnly }] } } : {}) } : {}),
    ...(p.kind === "SHOPPING" ? { shoppingSetting: { merchantId: p.merchantId, campaignPriority: 0 }, networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false } } : {}),
    ...(p.kind === "PERFORMANCE_MAX" ? { brandGuidelinesEnabled: false, ...(p.merchantId ? { shoppingSetting: { merchantId: p.merchantId } } : {}) } : {}),
    // People who are in the place, not only people interested in it: a local business does not pay for tourists' searches.
    ...(p.kind === "DEMAND_GEN" ? {} : { geoTargetTypeSetting: { positiveGeoTargetType: "PRESENCE", negativeGeoTargetType: "PRESENCE" } }) });
  // Demand Gen and Performance Max take lists and ages together, as one audience.
  const segments = audienceCriteria(root, p.audiences, p.interests, p.customAudiences);
  const groupedAudience = () => {
    if (!p.ages.length && !segments.length) return null;
    const resourceName = next("audiences"), ages = p.ages.map(a => a.match(/\d+/g)!.map(Number)).map(([minAge, maxAge]) => ({ minAge, ...(maxAge ? { maxAge } : {}) }));
    assets.push({ audienceOperation: { create: { resourceName, name: `${name} · público`, dimensions: [...(ages.length ? [{ age: { ageRanges: ages, includeUndetermined: false } }] : []), ...(segments.length ? [{ audienceSegments: { segments } }] : [])] } } });
    return resourceName;
  };
  const places = placeCriteria(p, geoTargets), language = { language: { languageConstant: "languageConstants/1014" } };
  // Demand Gen keeps place and language in the ad group.
  if (p.kind !== "DEMAND_GEN") for (const c of [...places, ...(p.kind === "SHOPPING" ? [] : [language])]) op("campaignCriterionOperation", { campaign, ...c });
  for (const s of p.schedule) for (const d of s.days) op("campaignCriterionOperation", { campaign, adSchedule: { dayOfWeek: dayNames[d], startHour: s.start, startMinute: "ZERO", endHour: s.end, endMinute: "ZERO" } });
  if (p.kind === "SEARCH" || p.kind === "SHOPPING" || p.kind === "PERFORMANCE_MAX") for (const text of p.negatives) op("campaignCriterionOperation", { campaign, negative: true, keyword: { text, matchType: text.includes(" ") ? "PHRASE" : "BROAD" } });

  if (p.kind === "SEARCH") for (const s of segments) op("campaignCriterionOperation", { campaign, ...s });
  if (p.kind === "SEARCH") for (const g of p.groups) {
    const adGroup = next("adGroups");
    op("adGroupOperation", { resourceName: adGroup, name: g.name, campaign, type: "SEARCH_STANDARD", status: "ENABLED" });
    for (const k of g.keywords) op("adGroupCriterionOperation", { adGroup, status: "ENABLED", keyword: { text: k.text, matchType: k.match } });
    op("adGroupAdOperation", { adGroup, status: "ENABLED", ad: { finalUrls: [p.url], responsiveSearchAd: { headlines: g.headlines.map(text => ({ text })), descriptions: g.descriptions.map(text => ({ text })), ...(g.path1 ? { path1: g.path1 } : {}), ...(g.path1 && g.path2 ? { path2: g.path2 } : {}) } } });
  }
  if (p.kind === "SHOPPING") {
    const adGroup = next("adGroups");
    op("adGroupOperation", { resourceName: adGroup, name: "Todos os produtos", campaign, type: "SHOPPING_PRODUCT_ADS", status: "ENABLED", cpcBidMicros: micros(p.maxCpc ?? 1) });
    op("adGroupAdOperation", { adGroup, status: "ENABLED", ad: { shoppingProductAd: {} } });
    op("adGroupCriterionOperation", { adGroup, status: "ENABLED", listingGroup: { type: "UNIT" }, cpcBidMicros: micros(p.maxCpc ?? 1) });
  }
  if (visual(p.kind)) {
    const g = p.groups[0], m = media ?? { landscape: [], square: [], portrait: [], logos: [] };
    const image = (kind: string) => (data: string, i: number) => asset({ name: `${name} · ${kind} ${i + 1}`, imageAsset: { data } });
    const landscape = m.landscape.map(image("deitada")), square = m.square.map(image("quadrada")), portrait = m.portrait.map(image("em pé")), logos = m.logos.map(image("logo"));
    const videos = p.videos.map((id, i) => asset({ name: `${name} · vídeo ${i + 1}`, youtubeVideoAsset: { youtubeVideoId: id } }));
    const ref = (id: string) => ({ asset: id }), text = (t: string) => ({ text: t });
    if (p.kind === "PERFORMANCE_MAX") {
      const group = next("assetGroups"), put = (id: string, fieldType: string) => op("assetGroupAssetOperation", { assetGroup: group, asset: id, fieldType });
      op("assetGroupOperation", { resourceName: group, name: g.name || "Grupo 1", campaign, finalUrls: [p.url], status: "ENABLED" });
      g.headlines.forEach(t => put(asset({ textAsset: text(t) }), "HEADLINE")); p.longHeadlines.forEach(t => put(asset({ textAsset: text(t) }), "LONG_HEADLINE"));
      g.descriptions.forEach(t => put(asset({ textAsset: text(t) }), "DESCRIPTION")); put(asset({ textAsset: text(p.businessName) }), "BUSINESS_NAME");
      landscape.forEach(a => put(a, "MARKETING_IMAGE")); square.forEach(a => put(a, "SQUARE_MARKETING_IMAGE")); portrait.forEach(a => put(a, "PORTRAIT_MARKETING_IMAGE")); logos.forEach(a => put(a, "LOGO")); videos.forEach(a => put(a, "YOUTUBE_VIDEO"));
      const audience = groupedAudience(); if (audience) op("assetGroupSignalOperation", { assetGroup: group, audience: { audience } });
      for (const t of p.searchThemes) op("assetGroupSignalOperation", { assetGroup: group, searchTheme: { text: t } });
      // A product feed turns Performance Max into the store's showcase and needs a listing group.
      if (p.merchantId) op("assetGroupListingGroupFilterOperation", { assetGroup: group, type: "UNIT_INCLUDED", listingSource: "SHOPPING" });
    } else {
      const adGroup = next("adGroups");
      op("adGroupOperation", { resourceName: adGroup, name: g.name || "Grupo 1", campaign, status: "ENABLED", ...(p.kind === "DISPLAY" ? { type: "DISPLAY_STANDARD" } : {}) });
      if (p.kind === "DEMAND_GEN") for (const c of [...places, language]) op("adGroupCriterionOperation", { adGroup, ...c });
      const audience = p.kind === "DEMAND_GEN" ? groupedAudience() : null;
      if (audience) op("adGroupCriterionOperation", { adGroup, audience: { audience } });
      if (p.kind === "DISPLAY") for (const s of segments) op("adGroupCriterionOperation", { adGroup, ...s });
      if (p.kind === "DISPLAY" && p.ages.length) for (const age of [...Object.keys(ageRanges), "AGE_RANGE_UNDETERMINED"]) if (!p.ages.includes(age)) op("adGroupCriterionOperation", { adGroup, negative: true, ageRange: { type: age } });
      if (p.kind === "DISPLAY") op("adGroupAdOperation", { adGroup, status: "ENABLED", ad: { finalUrls: [p.url], responsiveDisplayAd: { marketingImages: landscape.map(ref), squareMarketingImages: square.map(ref), ...(logos.length ? { squareLogoImages: logos.map(ref) } : {}),
        headlines: g.headlines.slice(0, 5).map(text), longHeadline: text(p.longHeadlines[0]), descriptions: g.descriptions.slice(0, 5).map(text), businessName: p.businessName || p.name.slice(0, 25), ...(videos.length ? { youtubeVideos: videos.map(ref) } : {}) } } });
      else {
        const common = { businessName: p.businessName, headlines: g.headlines.slice(0, 5).map(text), descriptions: g.descriptions.slice(0, 5).map(text), logoImages: logos.map(ref) };
        if (landscape.length || square.length) op("adGroupAdOperation", { adGroup, status: "ENABLED", ad: { name: `${name} · imagem`.slice(0, 250), finalUrls: [p.url], demandGenMultiAssetAd: { ...common, marketingImages: landscape.map(ref), squareMarketingImages: square.map(ref), portraitMarketingImages: portrait.map(ref) } } });
        if (videos.length) op("adGroupAdOperation", { adGroup, status: "ENABLED", ad: { name: `${name} · vídeo`.slice(0, 250), finalUrls: [p.url], demandGenVideoResponsiveAd: { ...common, businessName: text(p.businessName), longHeadlines: p.longHeadlines.map(text), videos: videos.map(ref) } } });
      }
    }
  }
  if (p.kind === "SEARCH" || p.kind === "PERFORMANCE_MAX") for (const x of extraAssets(p, name)) link(asset(x.create), x.fieldType);
  // Assets come first: links refer to them. Everything else keeps its order.
  return [...ops.slice(0, 2), ...assets, ...ops.slice(2)];
}
