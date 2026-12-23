import "server-only";
import { auditGoogleAds, type GoogleAdsContext } from "./client";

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
