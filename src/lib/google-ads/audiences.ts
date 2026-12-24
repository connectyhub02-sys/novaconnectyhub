import "server-only";
import { dataManagerGranted } from "@/lib/google/data-manager";
import { auditGoogleAds, type GoogleAdsContext } from "./client";
import { validId } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v);
export type AudienceList = { id: string; name: string; type: string; search: number; display: number; days: number | null; open: boolean };
const types: Record<string, string> = { RULE_BASED: "Visitantes", REMARKETING: "Visitantes", CRM_BASED: "Lista de clientes", LOGICAL: "Combinação", SIMILAR: "Parecidos", LOOKALIKE: "Parecidos", EXTERNAL_REMARKETING: "Compartilhada" };
export async function listAudiences(ctx: GoogleAdsContext): Promise<AudienceList[]> {
  return (await ctx.search("SELECT user_list.id, user_list.name, user_list.type, user_list.size_for_search, user_list.size_for_display, user_list.membership_life_span, user_list.membership_status FROM user_list WHERE user_list.access_reason IN ('OWNED', 'SHARED', 'LICENSED', 'SUBSCRIBED') LIMIT 300"))
    .map(r => { const l = r.userList; return { id: s(l.id), name: s(l.name), type: types[s(l.type)] ?? "Público", search: Number(l.sizeForSearch) || 0, display: Number(l.sizeForDisplay) || 0, days: Number(l.membershipLifeSpan) || null, open: l.membershipStatus === "OPEN" }; });
}
export const visitorKinds = { all: { label: "Todos que visitaram", part: "" }, product: { label: "Quem viu um produto", part: "/produto/" }, cart: { label: "Quem chegou ao carrinho", part: "/carrinho" } } as const;
export async function createVisitorAudience(ctx: GoogleAdsContext, actorId: string, raw: { kind?: unknown; days?: unknown; site?: unknown }) {
  const kind = (Object.keys(visitorKinds) as (keyof typeof visitorKinds)[]).find(k => k === raw.kind) ?? "all", days = [7, 14, 30, 60, 90, 180, 365].find(d => d === Number(raw.days)) ?? 30;
  let site: URL; try { site = new URL(String(raw.site)); if (site.protocol !== "https:") throw Error(); } catch { throw Error("Informe o endereço da loja ou do site."); }
  const place = `${site.hostname.replace(/^www\./, "")}${site.pathname.replace(/\/$/, "")}`, name = `${visitorKinds[kind].label} · ${days} dias · ${place}`.slice(0, 200), rule = (value: string) => ({ name: "url__", stringRuleItem: { operator: "CONTAINS", value } });
  await ctx.mutate([{ userListOperation: { create: { name, membershipStatus: "OPEN", membershipLifeSpan: String(days), ruleBasedUserList: { prepopulationStatus: "REQUESTED", flexibleRuleUserList: { inclusiveRuleOperator: "AND", inclusiveOperands: [{ lookbackWindowDays: String(days), rule: { ruleItemGroups: [{ ruleItems: [rule(place), ...(visitorKinds[kind].part ? [rule(visitorKinds[kind].part)] : [])] }] } }] } } } } }]);
  await auditGoogleAds(ctx, actorId, "audience", { name }); return { ok: true, name };
}

/* ---------- Custom audience: people who searched some words or visit similar sites ---------- */
export type CustomAudience = { id: string; name: string; words: string[]; sites: string[]; mode: CustomMode };
export type CustomMode = "SEARCH" | "AUTO";
type Member = { memberType?: string; keyword?: string; url?: string };
export async function listCustomAudiences(ctx: GoogleAdsContext): Promise<CustomAudience[]> {
  return (await ctx.search("SELECT custom_audience.id, custom_audience.name, custom_audience.type, custom_audience.members FROM custom_audience WHERE custom_audience.status = 'ENABLED' LIMIT 300")).map(r => { const a = r.customAudience ?? {}, members = (Array.isArray(a.members) ? a.members : []) as Member[]; return { id: s(a.id), name: s(a.name), mode: a.type === "SEARCH" ? "SEARCH" as const : "AUTO" as const, words: members.filter(m => m.keyword).map(m => s(m.keyword)), sites: members.filter(m => m.url).map(m => s(m.url)) }; });
}
export function cleanSite(raw: string): string { const t = raw.trim(); try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return u.hostname.includes(".") && !/\s/.test(t) ? `https://${u.hostname}${u.pathname}` : ""; } catch { return ""; } }
/** Every campaign that uses the audience follows the change. */
export async function saveCustomAudience(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  const strings = (v: unknown) => (Array.isArray(v) ? v : []).map(String), name = s(raw.name).replace(/\s+/g, " ").trim().slice(0, 100), words = [...new Set(strings(raw.words).map(w => w.replace(/\s+/g, " ").trim().toLowerCase()).filter(Boolean))], typed = strings(raw.sites).filter(x => x.trim()), sites = [...new Set(typed.map(cleanSite))];
  if (name.length < 2) throw Error("Dê um nome para o público."); if (sites.includes("")) throw Error(`"${typed.find(x => !cleanSite(x))?.slice(0, 60)}" não parece um site.`); if (!words.length && !sites.length) throw Error("Inclua pelo menos uma busca ou um site."); if (words.length + sites.length > 200) throw Error("Use até 200 buscas e sites por público.");
  const long = words.find(w => w.length > 80 || w.split(" ").length > 10); if (long) throw Error(`"${long.slice(0, 40)}": use no máximo 10 palavras.`);
  const old = raw.id ? (await listCustomAudiences(ctx)).find(a => a.id === String(raw.id)) : null; if (raw.id && !old) throw Error("Público não encontrado. Atualize a tela.");
  const members = [...words.map(keyword => ({ memberType: "KEYWORD", keyword })), ...sites.map(url => ({ memberType: "URL", url }))], type = raw.mode === "AUTO" ? "AUTO" : "SEARCH";
  const operation = old ? { updateMask: "name,type,members", update: { resourceName: ctx.path(`customAudiences/${validId(old.id)}`), name, type, members } } : { create: { name, type, members } };
  const d = await ctx.call(ctx.path("customAudiences:mutate"), { operations: [operation] }), id = old?.id ?? s((d.results as { resourceName?: string }[] | undefined)?.[0]?.resourceName).split("/").pop() ?? "";
  await auditGoogleAds(ctx, actorId, "custom_audience", { name, audience_id: id, words, sites, ...(old ? { before: old } : {}) }); return { ok: true, id };
}

/* ---------- Customer list (Customer Match) ---------- */
/** Only SHA-256 codes made in the browser get here; anything else is refused. */
export function readHashedContacts(raw: unknown): { emailAddress?: string; phoneNumber?: string }[][] {
  const ok = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v), out: { emailAddress?: string; phoneNumber?: string }[][] = [];
  for (const r of Array.isArray(raw) ? raw : []) { const [phone, email] = Array.isArray(r) ? r : []; if ((phone && !ok(phone)) || (email && !ok(email))) throw Error("A lista precisa chegar criptografada. Atualize a página e tente de novo."); const ids = [...(email ? [{ emailAddress: String(email) }] : []), ...(phone ? [{ phoneNumber: String(phone) }] : [])]; if (ids.length) out.push(ids); }
  return out;
}
export async function sendCustomerList(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  if (!dataManagerGranted(ctx.scopes)) throw Error("O envio de lista de clientes precisa da sua autorização no Google."); if (raw.consent !== true) throw Error("Confirme que você pode usar esses contatos em anúncios (LGPD).");
  const people = readHashedContacts(raw.rows); if (people.length < 1 || people.length > 10000) throw Error("Envie de 1 a 10.000 contatos por vez.");
  let id = raw.id ? validId(raw.id) : ""; const name = s(raw.name).replace(/\s+/g, " ").trim().slice(0, 100);
  if (id && (await listAudiences(ctx)).find(a => a.id === id)?.type !== types.CRM_BASED) throw Error("Lista não encontrada.");
  if (!id) { if (name.length < 2) throw Error("Dê um nome para a lista."); const made = await ctx.mutate([{ userListOperation: { create: { name, membershipLifeSpan: "540", crmBasedUserList: { uploadKeyType: "CONTACT_INFO", dataSourceType: "FIRST_PARTY" } } } }]); id = made[0]?.split("/").pop() ?? ""; if (!id) throw Error("O Google não confirmou a lista. Confira em Públicos antes de repetir."); }
  const account = (accountId: string) => ({ accountType: "GOOGLE_ADS", accountId });
  const r = await fetch("https://datamanager.googleapis.com/v1/audienceMembers:ingest", { method: "POST", redirect: "error", signal: AbortSignal.timeout(60000), headers: { Authorization: `Bearer ${ctx.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ destinations: [{ operatingAccount: account(ctx.customerId), ...(ctx.loginCustomerId ? { loginAccount: account(ctx.loginCustomerId) } : {}), productDestinationId: id }], encoding: "HEX", consent: { adUserData: "CONSENT_GRANTED", adPersonalization: "CONSENT_GRANTED" }, termsOfService: { customerMatchTermsOfServiceStatus: "ACCEPTED" }, audienceMembers: people.map(userIdentifiers => ({ userData: { userIdentifiers } })) }) });
  if (!r.ok) throw Error(`A lista foi criada, mas o Google recusou os contatos (código ${r.status}). Tente enviar de novo para a mesma lista.`);
  // Big files arrive in parts; one line in the history is enough.
  if (!raw.part) await auditGoogleAds(ctx, actorId, "customer_list", { ...(name ? { name } : {}), list_id: id, contacts: Number(raw.total) || people.length }); return { ok: true, id, sent: people.length };
}
