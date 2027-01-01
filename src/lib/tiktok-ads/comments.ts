import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { commentAgents, writeCommentReply } from "@/lib/social/comment-agent";
import { auditTikTokAds, type TikTokAdsContext } from "./client";
import { shiftDay, validId, type AdComment } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), https = (v: unknown) => /^https:\/\//.test(s(v)) ? s(v) : null;
export const replyLimit = 150;
/** Comments made on the ads that appeared in the last 30 days, newest first. */
export async function readAdComments(ctx: TikTokAdsContext, today: string): Promise<{ comments: AdComment[]; groups: number; failed: number }> {
  const since = shiftDay(today, -29), shown = await ctx.list("report/integrated/get", { report_type: "BASIC", service_type: "AUCTION", data_level: "AUCTION_ADGROUP", dimensions: ["adgroup_id"], metrics: ["impressions", "comments"], start_date: since, end_date: today, page_size: 1000 });
  const groups = shown.map(r => ({ id: s((r.dimensions as Record<string, unknown>)?.adgroup_id), seen: Number((r.metrics as Record<string, unknown>)?.impressions) || 0 })).filter(g => g.id && g.seen > 0).sort((a, b) => b.seen - a.seen).slice(0, 15);
  const read = await Promise.allSettled(groups.map(g => ctx.list("comment/list", { search_field: "ADGROUP_ID", search_value: g.id, start_time: since, end_time: today, page_size: 100, sort_field: "CREATE_TIME", sort_type: "DESC" }, "comments", 2)));
  const failed = read.filter(r => r.status === "rejected"); if (failed.length && failed.length === read.length) throw (failed[0] as PromiseRejectedResult).reason;
  const seen = new Set<string>(), comments = read.flatMap(r => r.status === "fulfilled" ? r.value : []).flatMap((c): AdComment[] => {
    const id = s(c.comment_id); if (!id || seen.has(id)) return []; seen.add(id);
    const at = s(c.create_time), when = Date.parse(/^\d{10}$/.test(at) ? new Date(Number(at) * 1000).toISOString() : /[zZ]|[+-]\d\d:?\d\d$/.test(at) ? at : `${at.replace(" ", "T")}Z`);
    return [{ id, text: s(c.content).slice(0, 2000), author: s(c.user_name) || "Pessoa no TikTok", at: Number.isNaN(when) ? "" : new Date(when).toISOString(), likes: Number(c.likes) || 0, replies: Number(c.replies) || 0, reply: c.comment_type === "REPLY", hidden: c.comment_status === "HIDDEN",
      campaign: s(c.campaign_name), ad: s(c.ad_name), adId: s(c.ad_id), itemId: s(c.tiktok_item_id), identityId: s(c.identity_id), identityType: s(c.identity_type), cover: https(c.video_cover_url),
      // TikTok accepts answers only to first comments, and only from these two kinds of profile.
      canAnswer: c.comment_type !== "REPLY" && ["TT_USER", "CUSTOMIZED_USER"].includes(s(c.identity_type)) && Boolean(s(c.ad_id) && s(c.tiktok_item_id)) }];
  }).sort((a, b) => b.at.localeCompare(a.at));
  return { comments, groups: groups.length, failed: failed.length };
}
export async function hideComment(ctx: TikTokAdsContext, actorId: string, id: string, hidden: boolean) {
  await ctx.post("comment/status/update", { comment_ids: [validId(id)], operation: hidden ? "HIDDEN" : "PUBLIC" }); await auditTikTokAds(ctx, actorId, hidden ? "comment_hide" : "comment_show", { comment_id: id }); return { ok: true };
}
export async function answerComment(ctx: TikTokAdsContext, actorId: string, today: string, id: string, raw: string) {
  const text = raw.trim(); if (!text) throw Error("Escreva a resposta."); if (text.length > replyLimit) throw Error(`O TikTok aceita até ${replyLimit} letras na resposta.`);
  // The address of the comment comes from TikTok, never from the screen.
  const c = (await readAdComments(ctx, today)).comments.find(x => x.id === id); if (!c) throw Error("Este comentário não está mais na lista."); if (!c.canAnswer) throw Error("O TikTok não permite responder a este comentário por aqui.");
  await ctx.post("comment/post", { ad_id: validId(c.adId), tiktok_item_id: validId(c.itemId), comment_id: validId(c.id), comment_type: "REPLY", text, identity_type: c.identityType, identity_id: c.identityId });
  await auditTikTokAds(ctx, actorId, "comment_reply", { comment_id: c.id, campaign: c.campaign }); return { ok: true };
}
export async function suggestAnswer(client: SupabaseClient, ctx: TikTokAdsContext, today: string, id: string) {
  const c = (await readAdComments(ctx, today)).comments.find(x => x.id === id), agent = (await commentAgents(client, ctx.organizationId))[0]; if (!c) throw Error("Este comentário não está mais na lista."); if (!agent) throw Error("Ative um agente para escrever a sugestão.");
  const a = await writeCommentReply({ client, org: ctx.organizationId, agentId: agent.id, network: "tiktok", instruction: `A resposta tem no máximo ${replyLimit} caracteres.`, forced: true, comment: { id: c.id, author: c.author, text: c.text, post: `Anúncio: ${c.campaign}` } });
  return { text: a.answer ? a.text.slice(0, replyLimit) : "" };
}
