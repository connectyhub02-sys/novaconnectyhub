import 'server-only';
import type { NetworkComment } from '@/lib/social/comments-model';
import { callTikTokSocial, rows, text, TikTokSocialError, type Row } from './client';

const DAY = 86400000, id = /^\d{5,25}$/, videosRead = 30;
const date = (v: unknown) => { const at = Number(v) * 1000; return Number.isFinite(at) && at > 0 ? new Date(at).toISOString() : null; };
const own = (c: Row) => c.owner === true;
/** The public address of the video, only when it really is TikTok's. */
export const tiktokLink = (v: unknown) => { try { const url = new URL(text(v)); return url.protocol === 'https:' && /(^|\.)tiktok\.com$/.test(url.hostname) ? url.toString().slice(0, 1000) : null; } catch { return null; } };

/** The newest publications of the account. */
export async function tiktokVideos(token: string, fields: string[], pages = 3) {
  const found: Row[] = []; let cursor: number | string | undefined;
  for (let page = 0; page < pages; page++) {
    const data = await callTikTokSocial(token, 'account_user_post_list_get', { fields, max_count: 20, ...(cursor === undefined ? {} : { cursor }) });
    found.push(...rows(data.videos).filter(v => id.test(text(v.item_id))));
    const next = data.cursor; if (data.has_more !== true || (typeof next !== 'number' && typeof next !== 'string') || next === cursor) break; cursor = next;
  }
  return found;
}
async function ofVideo(token: string, video: Row, oldest: number): Promise<NetworkComment[]> {
  const post = text(video.item_id), title = text(video.caption).replace(/\s+/g, ' ').slice(0, 300), permalink = tiktokLink(video.share_url), out: NetworkComment[] = []; let cursor: number | undefined;
  const make = (c: Row, parent: string | null, answer?: Row): NetworkComment | null => {
    const at = date(c.create_time), key = text(c.comment_id), answeredAt = answer && date(answer.create_time);
    return at && id.test(key) && Date.parse(at) >= oldest ? { id: key, postId: post, postTitle: title, parentId: parent, author: (text(c.display_name) || text(c.username)).slice(0, 200), text: text(c.text).slice(0, 10000), permalink, canReply: true, publishedAt: at, liked: c.liked === true,
      ownerReply: answer && answeredAt ? { id: text(answer.comment_id), text: text(answer.text).slice(0, 10000), at: answeredAt } : null } : null;
  };
  for (let page = 0; page < 3; page++) {
    const data = await callTikTokSocial(token, 'account_user_comment_list_get', { video_id: post, status: 'PUBLIC', include_replies: true, sort_field: 'create_time', sort_order: 'desc', max_count: 30, ...(cursor === undefined ? {} : { cursor }) }), list = rows(data.comments);
    for (const c of list) {
      if (text(c.parent_comment_id)) continue;
      let replies = rows(c.reply_list);
      // The list brings only three answers: before believing the account did not answer, more of them are read.
      if (!own(c) && !replies.some(own) && Number(c.replies) > replies.length) replies = rows((await callTikTokSocial(token, 'account_user_comment_reply_list_get', { video_id: post, comment_id: text(c.comment_id), status: 'PUBLIC', sort_field: 'create_time', sort_order: 'desc', max_count: 30 })).comments);
      const top = own(c) ? null : make(c, null, replies.find(own)); if (top) out.push(top);
      for (const r of replies) if (!own(r)) { const reply = make(r, text(c.comment_id)); if (reply) out.push(reply); }
    }
    const next = Number(data.cursor), last = date(list.at(-1)?.create_time);
    if (data.has_more !== true || !Number.isFinite(next) || next === cursor || !last || Date.parse(last) < oldest) break; cursor = next;
  }
  return out;
}
/** What people wrote in the last 30 days on the newest publications that have comments. */
export async function readTikTokComments(token: string, now = Date.now()): Promise<NetworkComment[]> {
  // The count of each video arrives up to two days late, so the newest ones are always opened.
  const videos = (await tiktokVideos(token, ['item_id', 'create_time', 'caption', 'share_url', 'comments'])).filter((v, i) => i < 15 || Number(v.comments) > 0).slice(0, videosRead), found: NetworkComment[] = [];
  let read = 0, failed: unknown;
  for (let i = 0; i < videos.length; i += 3) for (const r of await Promise.allSettled(videos.slice(i, i + 3).map(v => ofVideo(token, v, now - 30 * DAY)))) {
    if (r.status === 'fulfilled') { read++; found.push(...r.value); } else { failed = r.reason; if (r.reason instanceof TikTokSocialError && r.reason.kind === 'permission') throw r.reason; }
  }
  // One publication without an answer does not hide the others, but nothing read is a failure.
  if (failed && !read) throw failed;
  return found;
}
/** TikTok has one level of answers: whoever answered inside the thread is answered in the thread. */
export async function sendTikTokReply(token: string, comment: { id: string; parentId: string | null; postId: string }, reply: string) {
  const to = comment.parentId ?? comment.id;
  if (!id.test(to) || !id.test(comment.postId)) throw new TikTokSocialError('Comentário inválido.');
  const sent = text((await callTikTokSocial(token, 'account_user_comment_reply_create', { video_id: comment.postId, comment_id: to, text: reply }, true)).comment_id);
  if (!sent) throw new TikTokSocialError('O TikTok não confirmou a resposta. Confira na rede.', 'uncertain');
  return sent;
}
export const likeTikTokComment = (token: string, comment: string, on: boolean) => callTikTokSocial(token, 'account_user_comment_like_update', { comment_id: comment, action: on ? 'LIKE' : 'UNLIKE' });
export const hideTikTokComment = (token: string, video: string, comment: string, on: boolean) => callTikTokSocial(token, 'account_user_comment_visibility_update', { video_id: video, comment_id: comment, action: on ? 'HIDE' : 'UNHIDE' });
