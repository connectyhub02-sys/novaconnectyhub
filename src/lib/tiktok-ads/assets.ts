import "server-only";
import { rows, type TikTokAdsContext } from "./client";
import type { Identity } from "./model";
import type { CampaignKind } from "./plan";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), https = (v: unknown) => /^https:\/\//.test(s(v)) ? s(v) : null;
const problems: Record<string, string> = { NO_VALID_BIND_ACCOUNT: "O vínculo deste perfil venceu no TikTok.", SCOPE_UNAVAILABLE: "Falta autorizar este perfil para anúncios.", IS_PRIVATE_ACCOUNT: "O perfil está privado.", NOT_BUSINESS_ACCOUNT: "O perfil precisa ser conta comercial." };
/** TikTok profiles that can sign an ad of this account; TikTok may list the same one more than once. */
export async function readIdentities(ctx: TikTokAdsContext): Promise<Identity[]> {
  return rows((await ctx.get("identity/get", {})).identity_list).filter(i => i.identity_type === "TT_USER" || i.identity_type === "BC_AUTH_TT").map(i => ({
    id: s(i.identity_id), type: s(i.identity_type), bcId: s(i.identity_authorized_bc_id) || null, name: s(i.display_name) || s(i.username), username: s(i.username), image: https(i.profile_image), push: i.can_push_video !== false, pull: i.can_pull_video !== false,
    problem: i.is_gpppa === true ? "O TikTok não permite anúncios com perfil político ou de governo." : problems[s(i.available_status).trim()] ?? null,
  })).filter((i, at, all) => i.id && all.findIndex(x => x.id === i.id && x.type === i.type) === at);
}
export async function identityOf(ctx: TikTokAdsContext, id: string) { const i = (await readIdentities(ctx)).find(x => x.id === id); if (!i) throw Error("Este perfil do TikTok não está mais ligado à conta de anúncios."); if (i.problem) throw Error(i.problem); return i; }
export const identityParams = (i: Identity) => ({ identity_id: i.id, identity_type: i.type, ...(i.type === "BC_AUTH_TT" && i.bcId ? { identity_authorized_bc_id: i.bcId } : {}) });
export type TikTokPost = { id: string; text: string; cover: string | null; seconds: number | null; photo: boolean; problem: string | null };
/** Posts of the profile that can become ads. */
export async function readPosts(ctx: TikTokAdsContext, identityId: string, cursor = ""): Promise<{ posts: TikTokPost[]; next: string | null }> {
  const who = await identityOf(ctx, identityId), d = await ctx.get("identity/video/get", { ...identityParams(who), item_type: "VIDEO", count: 20, ...(/^\d{1,20}$/.test(cursor) ? { cursor } : {}) });
  return { posts: rows(d.video_list).map(v => { const info = (v.video_info ?? {}) as Record<string, unknown>; return { id: s(v.item_id), text: s(v.text).slice(0, 200), cover: https(info.poster_url), seconds: Number(info.duration) || null, photo: s(v.item_type) === "CAROUSEL", problem: /ONLY_AUTHOR_SEE/.test(s(v.status)) ? "Este vídeo está privado no TikTok" : /ONLY_FRIEND_SEE/.test(s(v.status)) ? "Só amigos veem este vídeo" : null }; }).filter(p => /^\d{1,25}$/.test(p.id)), next: d.has_more === true && d.cursor ? s(d.cursor) : null };
}
export const pixelEvents: Record<string, string> = { SHOPPING: "Compra paga", INITIATE_ORDER: "Início da compra", ADD_BILLING: "Dados de pagamento", ON_WEB_CART: "Produto no carrinho", ON_WEB_DETAIL: "Página vista", ON_WEB_REGISTER: "Cadastro", FORM: "Formulário enviado", CONSULT: "Contato", ON_WEB_SUBSCRIBE: "Assinatura", ON_WEB_SEARCH: "Busca no site", ON_WEB_ADD_TO_WISHLIST: "Lista de desejos", DOWNLOAD_START: "Download" };
export async function readPixels(ctx: TikTokAdsContext) {
  return (await ctx.list("pixel/list", { page_size: 20 }, "pixels")).map(p => ({ id: s(p.pixel_id), name: s(p.pixel_name) || "Pixel", events: [...new Map(rows(p.events).filter(e => e.deprecated !== true && s(e.optimization_event)).map(e => [s(e.optimization_event), { id: s(e.optimization_event), label: pixelEvents[s(e.optimization_event)] ?? (s(e.name) || s(e.optimization_event)) }])).values()] })).filter(p => p.id);
}
/** TikTok chooses the best button among the ones it recommends; ads signed by a profile accept only this kind. */
export async function callToAction(ctx: TikTokAdsContext, kind: CampaignKind) {
  const found = rows((await ctx.get("creative/cta/recommend", { asset_type: "CTA_AUTO_OPTIMIZED", content_type: kind === "whatsapp" ? "SOCIAL_MEDIA_APP_MESSAGE" : "LANDING_PAGE" })).recommend_assets).filter(a => s(a.asset_content) && Array.isArray(a.asset_ids));
  if (!found.length) throw Error("O TikTok não ofereceu os botões para este anúncio. Tente de novo em instantes.");
  const made = await ctx.post("creative/portfolio/create", { creative_portfolio_type: "CTA", portfolio_content: found.map(a => ({ asset_content: s(a.asset_content), asset_ids: (a.asset_ids as unknown[]).map(String) })) }), id = s(made.creative_portfolio_id);
  if (!id) throw Error("O TikTok não criou o botão do anúncio."); return id;
}
