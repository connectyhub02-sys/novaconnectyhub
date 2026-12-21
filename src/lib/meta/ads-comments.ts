import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, metaRecord } from "./ads-leads-context";
import { commentFields, inboxGraph, loadInboxContext, mapComment, readInboxPost, verifyCommentTarget } from "./inbox-content";

/**
 * Comments on the post behind an ad (the same post Meta shows in the feed), to read, answer and hide, as in
 * "Moderar comentários". Only ads of the connected account, and only its own Page or Instagram. Nothing is deleted:
 * hiding keeps the comment visible to its author and can be undone.
 */
export async function readAdComments(client: SupabaseClient, organizationId: string, adId: string, after = "") {
  if (!/^\d{5,30}$/.test(adId) || after.length > 3000) throw Error("Anúncio inválido.");
  const ctx = await loadInboxContext(client, organizationId);
  const ad = await adsLeadsGraph({ ...ctx, pageToken: ctx.pageToken ?? "" }, adId, { fields: "id,account_id,creative{effective_object_story_id,effective_instagram_media_id}" }, false);
  if (`act_${ad.account_id}` !== ctx.adAccountId) throw Error("Este anúncio não é da conta conectada.");
  const creative = metaRecord(ad.creative);
  const instagram = typeof creative.effective_instagram_media_id === "string" && creative.effective_instagram_media_id && ctx.instagramId;
  const network = instagram ? "instagram" as const : "facebook" as const;
  const postId = String(instagram ? creative.effective_instagram_media_id : creative.effective_object_story_id ?? "");
  if (!postId) return { network, postId: null, post: null, comments: [], after: null, notice: "A Meta ainda não criou a publicação deste anúncio. Ela aparece depois que o anúncio é aprovado." };
  const post = await readInboxPost(ctx, network, postId);
  const edge = network === "instagram" ? "replies" : "comments", hidden = network === "instagram" ? "hidden" : "is_hidden";
  const base = commentFields(network);
  const read = (fields: string) => inboxGraph(ctx, network, `${postId}/comments`, { fields: `${fields},${edge}.limit(10){${fields}}`, limit: "25", ...(after ? { after } : {}) });
  // The hidden flag is optional: an older answer without it still lists the comments.
  const data = await read(`${base},${hidden}`).catch(() => read(base));
  const list = Array.isArray(data.data) ? (data.data as unknown[]).map(metaRecord) : [];
  const paging = metaRecord(data.paging), next = paging.next ? String(metaRecord(paging.cursors).after || "") || null : null;
  return { network, postId, post, comments: list.map(c => mapComment(ctx, network, postId, c)), after: next };
}

/** Hides or shows a comment of an ad post (Facebook is_hidden, Instagram hide). Audited. */
export async function hideAdComment(client: SupabaseClient, organizationId: string, actorId: string, token: string, hidden: boolean) {
  const ctx = await loadInboxContext(client, organizationId);
  const target = verifyCommentTarget(ctx, token);
  await inboxGraph(ctx, target.network, target.comment, target.network === "instagram" ? { hide: String(hidden) } : { is_hidden: String(hidden) }, "POST");
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: hidden ? "meta_comment_hide" : "meta_comment_show", target_table: "meta_comment",
    metadata: { organization_id: organizationId, network: target.network, post: target.post, comment: target.comment } });
  return { hidden };
}
