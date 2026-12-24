import "server-only";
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

/* ---------- Customer list (Customer Match) ---------- */
const scope = "https://www.googleapis.com/auth/datamanager";
/** Google only takes customer lists through its Data Manager, which still has to be released for ConnectyHub. */
export const customerListAvailable = (scopes: string[]) => process.env.GOOGLE_DATA_MANAGER_ENABLED === "true" && scopes.includes(scope);
/** Only SHA-256 codes made in the browser get here; anything else is refused. */
export function readHashedContacts(raw: unknown): { emailAddress?: string; phoneNumber?: string }[][] {
  const ok = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v), out: { emailAddress?: string; phoneNumber?: string }[][] = [];
  for (const r of Array.isArray(raw) ? raw : []) { const [phone, email] = Array.isArray(r) ? r : []; if ((phone && !ok(phone)) || (email && !ok(email))) throw Error("A lista precisa chegar criptografada. Atualize a página e tente de novo."); const ids = [...(email ? [{ emailAddress: String(email) }] : []), ...(phone ? [{ phoneNumber: String(phone) }] : [])]; if (ids.length) out.push(ids); }
  return out;
}
export async function sendCustomerList(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  if (!customerListAvailable(ctx.scopes)) throw Error("O envio de lista de clientes ainda depende da liberação do Google para a ConnectyHub."); if (raw.consent !== true) throw Error("Confirme que você pode usar esses contatos em anúncios (LGPD).");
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
