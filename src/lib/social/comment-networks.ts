import 'server-only';
import { readTikTokComments, sendTikTokReply } from '@/lib/tiktok-social/comments';
import { TikTokSocialError } from '@/lib/tiktok-social/client';
import type { CommentNetwork, NetworkComment } from './comments-model';

/** retry: nothing was sent and it can be tried later. sent: the network may have received it, so it is never repeated alone. */
export class CommentNetworkError extends Error {
  constructor(message: string, public kind: 'refused' | 'retry' | 'uncertain' | 'permission' = 'refused') { super(message); }
}
type Row = Record<string, unknown>;
const record = (v: unknown): Row => v && typeof v === 'object' && !Array.isArray(v) ? v as Row : {};
const rows = (v: unknown) => Array.isArray(v) ? v.map(record) : [];
const text = (v: unknown) => typeof v === 'string' ? v : '';
const names: Record<CommentNetwork, string> = { youtube: 'O YouTube', threads: 'O Threads', tiktok: 'O TikTok' };
const youtubeId = /^[\w.-]{5,150}$/, threadsId = /^\d{1,40}$/;

async function call(network: CommentNetwork, url: URL, token: string, body?: unknown, sending = false) {
  const lost = () => new CommentNetworkError(`${names[network]} não respondeu.${sending ? ' Confira na rede se a resposta saiu.' : ' Tentaremos de novo.'}`, sending ? 'uncertain' : 'retry');
  let response: Response;
  try {
    response = await fetch(url.toString(), { method: body ? 'POST' : 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch { throw lost(); }
  const parsed: unknown = await response.json().catch(() => null), data = record(parsed);
  if (response.ok && parsed && !data.error) return data;
  if (response.status >= 500 || response.ok) throw lost();
  const error = record(data.error), reason = text(rows(error.errors)[0]?.reason), code = Number(error.code);
  if (response.status === 429 || /quota|rateLimit/i.test(reason) || (network === 'threads' && [4, 17, 32, 613].includes(code))) throw new CommentNetworkError(`${names[network]} atingiu o limite de hoje. Tente de novo mais tarde.`, 'retry');
  if (response.status === 401 || /insufficient|authError/i.test(reason) || (network === 'threads' && [10, 190, 200].includes(code))) throw new CommentNetworkError(`${names[network]} não autorizou os comentários. Reconecte a conta em Contas conectadas.`, 'permission');
  if (/commentsDisabled/i.test(reason)) throw new CommentNetworkError('Os comentários desta publicação estão desativados.');
  if (/NotFound/i.test(reason) || response.status === 404) throw new CommentNetworkError('Este comentário não existe mais na rede.');
  throw new CommentNetworkError(`${names[network]} não aceitou. Confira se o comentário ainda permite resposta.`);
}
const url = (base: string, params: Record<string, string>) => { const u = new URL(base); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); return u; };
const youtube = (path: string, params: Record<string, string>) => url(`https://www.googleapis.com/youtube/v3/${path}`, params);
const threads = (path: string, params: Record<string, string> = {}) => url(`https://graph.threads.com/v1.0/${path}`, params);
const date = (v: unknown) => { const at = Date.parse(text(v)); return Number.isFinite(at) ? new Date(at).toISOString() : null; };

function youtubeComment(item: Row, video: string, parent: string | null, canReply: boolean): NetworkComment | null {
  const s = record(item.snippet), id = text(item.id), at = date(s.publishedAt);
  return youtubeId.test(id) && at ? { id, postId: video, postTitle: '', parentId: parent, author: text(s.authorDisplayName).slice(0, 200), text: text(s.textDisplay).slice(0, 10000), canReply, publishedAt: at, ownerReply: null,
    permalink: `https://www.youtube.com/watch?v=${encodeURIComponent(video)}&lc=${encodeURIComponent(id)}` } : null;
}
async function youtubeComments(token: string, account: string, since: number): Promise<NetworkComment[]> {
  const found: NetworkComment[] = []; let page = '';
  const mine = (c: Row) => text(record(record(c.snippet).authorChannelId).value) === account;
  for (let turn = 0; turn < 4; turn++) {
    const answer = await call('youtube', youtube('commentThreads', { part: 'snippet,replies', allThreadsRelatedToChannelId: account, order: 'time', maxResults: '50', textFormat: 'plainText', ...(page ? { pageToken: page } : {}) }), token);
    const list = rows(answer.items);
    for (const thread of list) {
      const s = record(thread.snippet), top = record(s.topLevelComment), video = text(s.videoId);
      if (!/^[\w-]{6,20}$/.test(video) || (s.channelId && s.channelId !== account)) continue;
      const comment = youtubeComment(top, video, null, s.canReply !== false); if (!comment) continue;
      let replies = rows(record(thread.replies).comments);
      // The list brings only some of the answers: before believing nobody of the channel answered, all of them are read.
      if (!replies.some(mine) && Number(s.totalReplyCount) > replies.length) replies = rows((await call('youtube', youtube('comments', { part: 'snippet', parentId: comment.id, maxResults: '100', textFormat: 'plainText' }), token)).items);
      const own = replies.find(mine), ownAt = own && date(record(own.snippet).publishedAt);
      if (own && ownAt) comment.ownerReply = { id: text(own.id), text: text(record(own.snippet).textDisplay).slice(0, 10000), at: ownAt };
      if (!mine(top)) found.push(comment);
      for (const reply of replies) if (!mine(reply)) { const c = youtubeComment(reply, video, comment.id, s.canReply !== false); if (c) found.push(c); }
    }
    page = text(answer.nextPageToken);
    const oldest = date(record(record(record(list.at(-1)?.snippet).topLevelComment).snippet).publishedAt);
    if (!page || !oldest || Date.parse(oldest) < since) break;
  }
  const ids = [...new Set(found.map(c => c.postId))], titles = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 50) for (const v of rows((await call('youtube', youtube('videos', { part: 'snippet', id: ids.slice(i, i + 50).join(',') }), token)).items)) titles.set(text(v.id), text(record(v.snippet).title));
  return found.map(c => ({ ...c, postTitle: (titles.get(c.postId) ?? '').slice(0, 300) }));
}
async function threadsComments(token: string, account: string, now: number): Promise<NetworkComment[]> {
  const posts = rows((await call('threads', threads(`${encodeURIComponent(account)}/threads`, { fields: 'id,text,timestamp', limit: '25' }), token)).data)
    .filter(p => threadsId.test(text(p.id)) && Date.parse(text(p.timestamp)) > now - 30 * 86400000);
  const read = await Promise.allSettled(posts.map(async post => {
    const items = rows((await call('threads', threads(`${post.id}/conversation`, { fields: 'id,text,username,permalink,timestamp,is_reply_owned_by_me,replied_to,hide_status', reverse: 'true', limit: '100' }), token)).data);
    const own = items.filter(i => i.is_reply_owned_by_me === true);
    return items.filter(i => i.is_reply_owned_by_me !== true && threadsId.test(text(i.id)) && !['HIDDEN', 'BLOCKED'].includes(text(i.hide_status))).flatMap((i): NetworkComment[] => {
      const at = date(i.timestamp), parent = text(record(i.replied_to).id), answer = own.find(o => record(o.replied_to).id === i.id), answeredAt = answer && date(answer.timestamp), link = text(i.permalink);
      return at ? [{ id: text(i.id), postId: text(post.id), postTitle: text(post.text).slice(0, 300), parentId: parent && parent !== post.id ? parent : null, author: text(i.username).slice(0, 200), text: text(i.text).slice(0, 10000),
        permalink: /^https:\/\/(www\.)?threads\.(net|com)\//.test(link) ? link : null, canReply: true, publishedAt: at, ownerReply: answer && answeredAt ? { id: text(answer.id), text: text(answer.text).slice(0, 10000), at: answeredAt } : null }] : [];
    });
  }));
  const failed = read.find(r => r.status === 'rejected');
  // One publication without an answer does not hide the others, but nothing read is a failure.
  if (failed && !read.some(r => r.status === 'fulfilled')) throw failed.reason;
  return read.flatMap(r => r.status === 'fulfilled' ? r.value : []);
}
/** Addresses open in comments of long videos, never in Shorts. In doubt it is treated as a Short. */
export async function youtubeOpensLinks(token: string, video: string) {
  const answer = await call('youtube', youtube('videos', { part: 'contentDetails,player', id: video, maxHeight: '720' }), token), item = rows(answer.items)[0];
  if (!item) return false;
  const time = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text(record(item.contentDetails).duration)); if (!time) return false;
  const seconds = Number(time[1] ?? 0) * 86400 + Number(time[2] ?? 0) * 3600 + Number(time[3] ?? 0) * 60 + Number(time[4] ?? 0), player = record(item.player), width = Number(player.embedWidth), height = Number(player.embedHeight);
  return seconds > 180 || (width > 0 && height > 0 && width > height);
}
export const readNetworkComments = (network: CommentNetwork, token: string, account: string, since: number, now = Date.now()) =>
  network === 'youtube' ? youtubeComments(token, account, since) : network === 'tiktok' ? fromTikTok(() => readTikTokComments(token, now)) : threadsComments(token, account, now);
async function fromTikTok<T>(run: () => Promise<T>) { try { return await run(); } catch (error) { throw error instanceof TikTokSocialError ? new CommentNetworkError(error.message, error.kind) : error; } }

/** Answers one comment and returns the id the network gave to the answer. */
export async function sendCommentReply(network: CommentNetwork, token: string, account: string, comment: { id: string; parentId: string | null; postId?: string }, reply: string, wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms))): Promise<string> {
  if (network === 'tiktok') return fromTikTok(() => sendTikTokReply(token, { ...comment, postId: comment.postId ?? '' }, reply));
  if (network === 'youtube') {
    if (!youtubeId.test(comment.id)) throw new CommentNetworkError('Comentário inválido.');
    // YouTube has one level of answers: whoever answered inside the thread is answered in the thread.
    const sent = await call(network, youtube('comments', { part: 'snippet' }), token, { snippet: { parentId: comment.parentId ?? comment.id, textOriginal: reply } }, true);
    if (!text(sent.id)) throw new CommentNetworkError('O YouTube não confirmou a resposta. Confira na rede.', 'uncertain');
    return text(sent.id);
  }
  if (!threadsId.test(comment.id)) throw new CommentNetworkError('Comentário inválido.');
  const box = text((await call(network, threads(`${encodeURIComponent(account)}/threads`), token, { media_type: 'TEXT', text: reply, reply_to_id: comment.id })).id);
  if (!threadsId.test(box)) throw new CommentNetworkError('O Threads não preparou a resposta.', 'retry');
  for (let turn = 0; ; turn++) {
    const status = text((await call(network, threads(box, { fields: 'status' }), token)).status);
    if (status === 'FINISHED') break;
    if (['ERROR', 'EXPIRED'].includes(status)) throw new CommentNetworkError('O Threads recusou esta resposta.');
    if (turn >= 9) throw new CommentNetworkError('O Threads ainda está preparando a resposta.', 'retry');
    await wait(3000);
  }
  const sent = await call(network, threads(`${encodeURIComponent(account)}/threads_publish`), token, { creation_id: box }, true);
  if (!text(sent.id)) throw new CommentNetworkError('O Threads não confirmou a resposta. Confira na rede.', 'uncertain');
  return text(sent.id);
}
