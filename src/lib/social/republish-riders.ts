import { contentReferenceKey, type ContentReference } from './content-groups-model';
import type { ContentDelivery, ContentPost } from './content-view';
import type { Target } from './publishing-policy';

export type RiderState = 'publishing' | 'scheduled' | 'published';
export type Rider = { postId: string; target: Target; state: RiderState };
type RowLike = { key: string; groupId?: string; post: ContentPost | null; sourcePost?: ContentPost; refs: { key: string }[] };
const groupingMs = 2 * 3600000;

/**
 * A content on its way to another network belongs to the row it came from, not to a row of its own.
 * What failed or was not confirmed keeps its row, because someone has to look at it. A published one rides only
 * until its group is saved (soon after), so undoing a group by hand is respected; a channel never joins a group.
 */
export function ridersByRow(rows: RowLike[], deliveries: ContentDelivery[], now: number): { riders: Map<string, Rider[]>; hidden: Set<string> } {
  const riders = new Map<string, Rider[]>(), hidden = new Set<string>();
  const found = rows.flatMap(row => {
    const post = row.post ?? row.sourcePost, origin = (post?.draft.origin ?? []) as ContentReference[];
    if (!post || row.groupId || !origin.length || post.state === 'draft' || post.state === 'cancelled') return [];
    const mine = deliveries.filter(d => d.post_id === post.id), due = Date.parse(post.scheduled_for ?? post.created_at);
    if (!mine.length || mine.some(d => !['queued', 'processing', 'published'].includes(d.status))) return [];
    if (mine.some(d => d.status === 'published' && d.target !== 'whatsapp_channel') && !(due > now - groupingMs)) return [];
    const list = mine.map((d): Rider => ({ postId: post.id, target: d.target, state: d.status === 'published' ? 'published' : d.status === 'queued' && due > now && post.scheduled_for ? 'scheduled' : 'publishing' }));
    return [{ row, origin: new Set(origin.map(contentReferenceKey)), list }];
  });
  const riding = new Set(found.map(f => f.row.key));
  for (const { row, origin, list } of found) {
    const host = rows.find(r => !riding.has(r.key) && r.refs.some(ref => origin.has(ref.key)));
    if (!host) continue;
    hidden.add(row.key); riders.set(host.key, [...(riders.get(host.key) ?? []), ...list]);
  }
  return { riders, hidden };
}
