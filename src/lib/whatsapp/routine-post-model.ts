import type { WhatsappExtra } from '@/lib/social/whatsapp-extra';

/** One post that a routine repeats exactly as it was made, instead of writing about products. */
export type RoutinePost = { text: string; mediaId?: string; mediaUrl?: string; mediaKind?: 'image' | 'video'; button?: { label: string; url?: string }; poll?: { question: string; options: string[]; many: boolean } };
const line = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const uuid = /^[a-f0-9-]{36}$/i;

export function parseRoutinePost(raw: unknown): RoutinePost | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>, text = typeof r.text === 'string' ? r.text.trim().slice(0, 2200) : '', post: RoutinePost = { text };
  if (typeof r.mediaId === 'string' && uuid.test(r.mediaId)) post.mediaId = r.mediaId;
  if (typeof r.mediaUrl === 'string' && /^https:\/\/\S+$/.test(r.mediaUrl) && r.mediaUrl.length <= 2000) post.mediaUrl = r.mediaUrl;
  if (r.mediaKind === 'image' || r.mediaKind === 'video') post.mediaKind = r.mediaKind;
  const b = r.button as Record<string, unknown> | undefined, label = line(b?.label, 24);
  if (label && !label.includes('|')) post.button = { label, ...(typeof b?.url === 'string' && /^https:\/\/\S+\.\S+$/.test(b.url) && !b.url.includes('|') ? { url: b.url.slice(0, 2000) } : {}) };
  const p = r.poll as Record<string, unknown> | undefined, options = Array.isArray(p?.options) ? [...new Set(p.options.map(o => line(o, 100)).filter(Boolean))].slice(0, 12) : [], question = line(p?.question, 255);
  if (question && options.length > 1) post.poll = { question, options, many: p?.many === true };
  if (!post.text && !post.poll) throw Error('Escreva o texto que a rotina vai repetir.');
  return post;
}
/** What of a publication a routine can carry: one photo or video, the text, the first link or reply button, or the poll. */
export const routineExtra = (extra?: WhatsappExtra | null): Pick<RoutinePost, 'button' | 'poll'> => {
  if (extra?.kind === 'poll') return { poll: { question: extra.question, options: extra.options, many: extra.many } };
  const b = extra?.kind === 'buttons' ? extra.buttons.find(x => x.type === 'link') ?? extra.buttons.find(x => x.type === 'reply') : undefined;
  return b ? { button: { label: b.label, ...(b.type === 'link' ? { url: b.value } : {}) } } : {};
};
