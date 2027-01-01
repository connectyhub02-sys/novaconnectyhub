import { contentReferenceKey, type ContentReference } from './content-groups-model';
import type { ContentDelivery, ContentPost } from './content-view';
import type { Target } from './publishing-policy';
import { canRepeat } from './republish-plan';

export type RiderState = 'publishing' | 'scheduled' | 'published';
export type Rider = { postId: string; target: Target; state: RiderState; at?: string };
export type Coming = { post: ContentPost; target: Target; state: 'draft' | 'scheduled' | 'publishing' | 'failed' | 'uncertain'; at: string | null };
type RowLike = { key: string; groupId?: string; post: ContentPost | null; sourcePost?: ContentPost; refs: { key: string }[]; /** Posts this content was made from, even ones of a network that left the platform. */ kin?: string[] };
const groupingMs = 2 * 3600000;

/**
 * A content on its way to another network belongs to the row it came from, not to a row of its own.
 * What failed or was not confirmed keeps its row, because someone has to look at it. A published one rides only
 * until its group is saved (soon after), so undoing a group by hand is respected; a channel, a Story and a Status never join a group.
 */
export function ridersByRow(rows: RowLike[], deliveries: ContentDelivery[], now: number): { riders: Map<string, Rider[]>; hidden: Set<string>; /** Row that left the list -> row it went into. */ into: Map<string, string> } {
  const riders = new Map<string, Rider[]>(), hidden = new Set<string>(), into = new Map<string, string>();
  const found = rows.flatMap(row => {
    const post = row.post ?? row.sourcePost, origin = (post?.draft.origin ?? []) as ContentReference[];
    if (!post || row.groupId || !origin.length || post.state === 'draft' || post.state === 'cancelled') return [];
    const mine = deliveries.filter(d => d.post_id === post.id), due = Date.parse(post.scheduled_for ?? post.created_at);
    if (!mine.length || mine.some(d => !['queued', 'processing', 'published'].includes(d.status))) return [];
    if (mine.some(d => d.status === 'published' && d.target !== 'whatsapp_channel' && !canRepeat(d.target)) && !(due > now - groupingMs)) return [];
    const list = mine.map((d): Rider => ({ postId: post.id, target: d.target, state: d.status === 'published' ? 'published' : d.status === 'queued' && due > now && post.scheduled_for ? 'scheduled' : 'publishing', ...(post.scheduled_for ? { at: post.scheduled_for } : {}) }));
    return [{ row, moment: mine.every(d => canRepeat(d.target) || d.target === 'whatsapp_channel'), origin: new Set(origin.map(contentReferenceKey)), list }];
  });
  const riding = new Set(found.map(f => f.row.key));
  const heads: typeof found = [];
  for (const item of found) {
    const { row, origin, list, moment } = item;
    // When the original is out of the screen, a Story or a Status goes with the other copies made from the same original.
    const host = rows.find(r => !riding.has(r.key) && r.refs.some(ref => origin.has(ref.key))) ?? (moment ? rows.find(r => !riding.has(r.key) && r.kin?.some(k => origin.has(k))) ?? heads.find(h => [...h.origin].some(k => origin.has(k)))?.row : undefined);
    // Stories and Status of an original nobody sees any more stay together, in the line of the first one.
    if (!host) { if (moment) heads.push(item); continue; }
    hidden.add(row.key); into.set(row.key, host.key); riders.set(host.key, [...(riders.get(host.key) ?? []), ...list]);
  }
  return { riders, hidden, into };
}

/** Everything prepared from a content that is not live yet, network by network, for its own window. */
export function comingFrom(origin: readonly ContentReference[], published: readonly Target[], posts: ContentPost[], deliveries: ContentDelivery[], now: number): Coming[] {
  const keys = new Set(origin.map(contentReferenceKey));
  const all = posts.filter(p => p.state !== 'cancelled' && p.draft.origin?.some(o => keys.has(contentReferenceKey(o)))).flatMap((post): Coming[] => {
    const at = post.scheduled_for;
    if (post.state === 'draft') return post.draft.targets.map(target => ({ post, target, state: 'draft', at }));
    return deliveries.filter(d => d.post_id === post.id && !['published', 'cancelled'].includes(d.status)).map((d): Coming => ({ post, target: d.target, at,
      state: d.status === 'failed' || d.status === 'uncertain' ? d.status : d.status === 'queued' && at && Date.parse(at) > now ? 'scheduled' : 'publishing' }));
  }).filter(c => !published.includes(c.target));
  // An old failure says nothing once the network has another try on its way.
  return all.filter((c, i) => c.state !== 'failed' || !all.some((o, j) => o.target === c.target && (o.state !== 'failed' || j < i)));
}
