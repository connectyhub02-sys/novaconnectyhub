import { contentText, type HistoryEntry } from './content-match';
import { CROSS_POST_WINDOW_MS } from './content-view';

export type OriginFacts = { texts: string[]; times: number[] };
/** A sign that two posts may carry the same content. It is never proof: the owner or the picture decides. */
export function likeness(entry: Pick<HistoryEntry, 'title' | 'caption' | 'timestamp'>, origin: OriginFacts): 'text' | 'time' | null {
  const own = [entry.caption, entry.title].map(contentText).filter(t => t.length >= 12), wanted = origin.texts.map(contentText).filter(t => t.length >= 12);
  const cut = (a: string, b: string) => a.length >= 20 && b.startsWith(a);
  if (own.some(a => wanted.some(b => a === b || cut(a, b) || cut(b, a)))) return 'text';
  const time = Date.parse(entry.timestamp);
  return Number.isFinite(time) && origin.times.some(t => Math.abs(t - time) <= CROSS_POST_WINDOW_MS) ? 'time' : null;
}
