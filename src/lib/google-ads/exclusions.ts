import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation } from "./client";
import { validId } from "./model";
import { cleanKeyword } from "./plan";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), last = (v: unknown) => s(v).split("/").pop() ?? "";
/* ---------- One list of blocked words for many campaigns ---------- */
export type BlockList = { id: string; name: string; words: { id: string; text: string }[]; campaigns: { id: string; name: string }[] };
export async function listBlockLists(ctx: GoogleAdsContext): Promise<BlockList[]> {
  const only = "shared_set.type = 'NEGATIVE_KEYWORDS' AND shared_set.status = 'ENABLED'";
  const [sets, words, links] = await Promise.all([
    ctx.search(`SELECT shared_set.id, shared_set.name FROM shared_set WHERE ${only} LIMIT 50`),
    ctx.search(`SELECT shared_set.id, shared_criterion.criterion_id, shared_criterion.keyword.text FROM shared_criterion WHERE ${only} AND shared_criterion.type = 'KEYWORD' LIMIT 10000`),
    ctx.search(`SELECT shared_set.id, campaign.id, campaign.name FROM campaign_shared_set WHERE ${only} AND campaign_shared_set.status = 'ENABLED' AND campaign.status != 'REMOVED' LIMIT 1000`),
  ]);
  return sets.map(r => { const id = s(r.sharedSet?.id); return { id, name: s(r.sharedSet?.name), words: words.filter(w => s(w.sharedSet?.id) === id).map(w => ({ id: s(w.sharedCriterion?.criterionId), text: s((w.sharedCriterion?.keyword as { text?: string })?.text) })), campaigns: links.filter(l => s(l.sharedSet?.id) === id).map(l => ({ id: s(l.campaign?.id), name: s(l.campaign?.name) })) }; });
}
/** Creates a list or makes an existing one match what is on the screen: words and campaigns. */
export async function saveBlockList(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  const name = s(raw.name).replace(/\s+/g, " ").trim().slice(0, 100), strings = (v: unknown) => (Array.isArray(v) ? v : []).map(String), words = [...new Set(strings(raw.words).map(cleanKeyword).filter(Boolean))], campaigns = [...new Set(strings(raw.campaigns).map(validId))].slice(0, 200);
  if (name.length < 2) throw Error("Dê um nome para a lista."); if (!words.length) throw Error("Inclua pelo menos uma palavra."); if (words.length > 5000) throw Error("O Google aceita até 5.000 palavras por lista.");
  const long = words.find(w => w.length > 80 || w.split(" ").length > 10); if (long) throw Error(`"${long.slice(0, 40)}": use no máximo 10 palavras e 80 letras.`);
  const old = raw.id ? (await listBlockLists(ctx)).find(l => l.id === String(raw.id)) : null; if (raw.id && !old) throw Error("Lista não encontrada. Atualize a tela.");
  const set = ctx.path(`sharedSets/${old?.id ?? "-1"}`), ops: MutateOperation[] = [], remove = (operation: string, path: string) => ops.push({ [operation]: { remove: path as unknown as Record<string, unknown> } });
  if (!old) ops.push({ sharedSetOperation: { create: { resourceName: set, name, type: "NEGATIVE_KEYWORDS" } } }); else if (old.name !== name) ops.push({ sharedSetOperation: { updateMask: "name", update: { resourceName: set, name } } });
  old?.words.filter(w => !words.includes(w.text.toLowerCase())).forEach(w => remove("sharedCriterionOperation", ctx.path(`sharedCriteria/${old.id}~${w.id}`)));
  for (const text of words) if (!old?.words.some(w => w.text.toLowerCase() === text)) ops.push({ sharedCriterionOperation: { create: { sharedSet: set, keyword: { text, matchType: "PHRASE" } } } });
  old?.campaigns.filter(c => !campaigns.includes(c.id)).forEach(c => remove("campaignSharedSetOperation", ctx.path(`campaignSharedSets/${c.id}~${old.id}`)));
  for (const c of campaigns) if (!old?.campaigns.some(x => x.id === c)) ops.push({ campaignSharedSetOperation: { create: { campaign: ctx.path(`campaigns/${c}`), sharedSet: set } } });
  if (!ops.length) throw Error("Nada para mudar.");
  const names = await ctx.mutate(ops); await auditGoogleAds(ctx, actorId, "block_list", { name, words: words.slice(0, 200), campaigns, ...(old ? { list_id: old.id, before: old.words.map(w => w.text).slice(0, 200) } : {}) });
  return { ok: true, id: old?.id ?? last(names.find(n => n.includes("/sharedSets/"))) };
}
/* ---------- Sites, channels and apps blocked for the whole account ---------- */
export type BlockedPlace = { id: string; kind: "Site" | "Canal do YouTube" | "Aplicativo" | "Categoria de aplicativos"; name: string };
/** Google Play and App Store games: the usual source of accidental clicks. */
const games = [60008, 60506];
export async function listBlockedPlaces(ctx: GoogleAdsContext): Promise<{ places: BlockedPlace[]; games: boolean }> {
  const rows = await ctx.search("SELECT customer_negative_criterion.id, customer_negative_criterion.type, customer_negative_criterion.placement.url, customer_negative_criterion.youtube_channel.channel_id, customer_negative_criterion.mobile_application.app_id, customer_negative_criterion.mobile_application.name, customer_negative_criterion.mobile_app_category.mobile_app_category_constant FROM customer_negative_criterion WHERE customer_negative_criterion.type IN ('PLACEMENT', 'YOUTUBE_CHANNEL', 'MOBILE_APPLICATION', 'MOBILE_APP_CATEGORY') LIMIT 5000");
  const list = rows.map(r => { const c = (r.customerNegativeCriterion ?? {}) as { id?: string; placement?: { url?: string }; youtubeChannel?: { channelId?: string }; mobileApplication?: { appId?: string; name?: string }; mobileAppCategory?: { mobileAppCategoryConstant?: string } }; return { id: s(c.id), category: Number(last(c.mobileAppCategory?.mobileAppCategoryConstant)), kind: (c.placement ? "Site" : c.youtubeChannel ? "Canal do YouTube" : c.mobileApplication ? "Aplicativo" : "Categoria de aplicativos") as BlockedPlace["kind"], name: s(c.placement?.url) || s(c.youtubeChannel?.channelId) || s(c.mobileApplication?.name) || s(c.mobileApplication?.appId) }; });
  return { games: games.every(g => list.some(p => p.category === g)), places: list.map(({ id, category, kind, name }) => ({ id, kind, name: name || (games.includes(category) ? "Jogos" : "Categoria") })) };
}
/** Accepts what people paste: a site address, a channel link or an app store link. */
export function parsePlace(raw: string): { kind: "site" | "channel" | "app"; value: string } {
  const t = raw.trim(), channel = /(?:youtube\.com\/channel\/|^)(UC[\w-]{22})/.exec(t)?.[1], play = /play\.google\.com\/.*[?&]id=([\w.]+)/.exec(t)?.[1], apple = /apps\.apple\.com\/.*\/id(\d+)/.exec(t)?.[1];
  if (channel) return { kind: "channel", value: channel }; if (play) return { kind: "app", value: `2-${play}` }; if (apple) return { kind: "app", value: `1-${apple}` };
  if (/youtube\.com|youtu\.be/i.test(t)) throw Error("Para bloquear um canal, cole o link que contém /channel/UC… Ele aparece em Compartilhar canal, Copiar ID do canal.");
  try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) || /\s/.test(t)) throw Error(); return { kind: "site", value: `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}` }; } catch { throw Error(`"${t.slice(0, 60)}" não parece um site, canal ou aplicativo.`); }
}
export async function blockPlaces(ctx: GoogleAdsContext, actorId: string, raw: { items?: unknown; games?: unknown }) {
  const current = await listBlockedPlaces(ctx), items = (Array.isArray(raw.items) ? raw.items : []).map(String).filter(t => t.trim()).slice(0, 100).map(t => { const m = /^(site|channel|app):(.+)$/.exec(t); return m ? { kind: m[1] as "site" | "channel" | "app", value: m[2] } : parsePlace(t); });
  const create = items.filter(i => !current.places.some(p => p.name === i.value)).map(i => i.kind === "site" ? { placement: { url: i.value } } : i.kind === "channel" ? { youtubeChannel: { channelId: i.value } } : { mobileApplication: { appId: i.value } });
  const more = raw.games === true && !current.games ? games.map(g => ({ mobileAppCategory: { mobileAppCategoryConstant: `mobileAppCategoryConstants/${g}` } })) : [];
  if (!create.length && !more.length) throw Error("Isso já está bloqueado.");
  await ctx.mutate([...create, ...more].map(c => ({ customerNegativeCriterionOperation: { create: c } })));
  await auditGoogleAds(ctx, actorId, "block_places", { words: [...items.map(i => i.value), ...(more.length ? ["Jogos"] : [])] }); return { ok: true, blocked: create.length + more.length };
}
export async function unblockPlace(ctx: GoogleAdsContext, actorId: string, id: string) {
  const place = (await listBlockedPlaces(ctx)).places.find(p => p.id === id); if (!place) throw Error("Este bloqueio não existe mais.");
  await ctx.mutate([{ customerNegativeCriterionOperation: { remove: ctx.path(`customerNegativeCriteria/${validId(id)}`) as unknown as Record<string, unknown> } }]);
  await auditGoogleAds(ctx, actorId, "block_places", { reason: `Liberado: ${place.name}` }); return { ok: true };
}
