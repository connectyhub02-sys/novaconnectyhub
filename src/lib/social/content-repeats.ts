import { contentReferenceKey as key, type ConfirmedContentGroup, type ContentReference } from './content-groups-model';
import { contentText, isCertain, matchContents, sameLength, type HistoryEntry, type MatchBasis } from './content-match';
import { remoteKind } from './content-view';
import type { SocialRemotePost } from './insights-model';

export type RepeatedPost = SocialRemotePost & { accountId: string };
/** The same content on different networks, still on separate lines. With groupId it completes a group that already exists. */
export type Scattered = { id: string; basis: MatchBasis; certain: boolean; groupId?: string; posts: RepeatedPost[] };
/** The same content more than once on one network. */
export type Duplicated = { id: string; network: SocialRemotePost['network']; posts: RepeatedPost[] };
export type Repeats = { scattered: Scattered[]; duplicated: Duplicated[] };

const entryOf = (p: RepeatedPost): HistoryEntry => ({ network: p.network, id: p.id, accountId: p.accountId, title: p.title ?? '', caption: p.caption, timestamp: p.timestamp,
  kind: p.network === 'x' || p.network === 'linkedin' ? 'unknown' : remoteKind(p), duration: p.media[0]?.type === 'video' ? p.media[0].duration ?? null : null });
export const differenceKey = (members: ContentReference[]) => members.map(key).sort().join('|').slice(0, 1200);

/** Everything the saved posts say by themselves about repeated contents. Nothing is joined or deleted here. */
export function findRepeats(posts: SocialRemotePost[], groups: ConfirmedContentGroup[], different: readonly string[] = []): Repeats {
  const mine = posts.filter((p): p is RepeatedPost => Boolean(p.accountId) && !p.removed), byKey = new Map(mine.map(p => [key(p), p])), refused = new Set(different);
  const scattered = matchContents(mine.map(entryOf), groups, { photos: true }).suggestions.flatMap((s): Scattered[] => {
    const found = s.members.flatMap(m => byKey.get(key(m)) ?? []), id = differenceKey(found);
    return found.length < (s.groupId ? 1 : 2) || refused.has(id) ? [] : [{ id, basis: s.basis, certain: isCertain(s.basis), groupId: s.groupId, posts: found }];
  });
  const sets = new Map<string, RepeatedPost[][]>();
  for (const post of [...mine].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))) {
    const text = contentText(`${post.title ?? ''} ${post.caption}`);
    if (text.length < 12) continue;
    const name = `${post.network}:${remoteKind(post)}:${text}`, lists = sets.get(name) ?? [];
    // The same title over videos of different lengths is a habit, not a repetition.
    const place = lists.find(l => l.every(p => sameLength(entryOf(p), entryOf(post)) !== false));
    if (place) place.push(post); else lists.push([post]);
    sets.set(name, lists);
  }
  const duplicated = [...sets.values()].flat().filter(l => l.length > 1).map((l): Duplicated => ({ id: differenceKey(l), network: l[0].network, posts: l })).filter(d => !refused.has(d.id))
    .sort((a, b) => Date.parse(b.posts.at(-1)!.timestamp) - Date.parse(a.posts.at(-1)!.timestamp));
  return { scattered, duplicated };
}
