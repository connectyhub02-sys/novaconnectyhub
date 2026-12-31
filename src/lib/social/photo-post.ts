import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { approveClientMetaOrganicPost, createClientMetaOrganicDraft, publishClientMetaOrganicPost } from '@/lib/meta/organic-publishing';
import type { MetaOrganicMedia, MetaOrganicSurface } from '@/lib/meta/organic-publishing-policy';
import type { SocialShell } from './policy';
import { keepPostComments } from './post-comments';
import type { PostComments } from './post-comments-model';
import { idFor, sameRequest } from './republish';
import { libraryIds, publishWhatsappPost } from './whatsapp-post';
import type { WhatsappChoice } from './whatsapp-extra';

export const photoPlaces = ['instagram', 'facebook', 'instagram_story', 'facebook_story'] as const;
export type PhotoPlace = typeof photoPlaces[number];
export type PostResult = { places: string[]; state: 'published' | 'queued' | 'scheduled' | 'failed'; message: string };
export type NewPost = { places: PhotoPlace[]; media: MetaOrganicMedia[]; text: string; link?: string; whatsapp?: WhatsappChoice; when: string | null; timezone?: string; requestId: string; comments?: PostComments };
const surface = (p: PhotoPlace): MetaOrganicSurface => p.startsWith('facebook') ? 'facebook_page' : 'instagram_feed';

/** What stops the post before anything is sent, in the order the owner reads the page. */
export function newPostIssue(p: Pick<NewPost, 'places' | 'media' | 'text' | 'whatsapp'>): string | null {
  const wa = Boolean(p.whatsapp?.statusIds?.length || p.whatsapp?.targetIds?.length || p.whatsapp?.channelIds?.length);
  if (!p.places.length && !wa) return 'Escolha onde publicar.';
  if (p.places.length && p.media.some(m => m.type === 'video')) return 'Para levar vídeo ao Instagram e ao Facebook, use a aba Vídeo.';
  if (p.places.some(x => x !== 'facebook') && !p.media.length) return 'Instagram e Stories precisam de uma foto.';
  if (p.places.includes('facebook') && !p.media.length && !p.text.trim()) return 'Escreva um texto ou escolha uma foto.';
  return p.text.length > 2200 ? 'O texto passa de 2.200 caracteres.' : null;
}
/** One content, sent to every chosen place. Each result stands alone: one that fails never repeats or stops the others. */
export async function publishNewPost(client: SupabaseClient, org: string, user: string, shell: SocialShell, p: NewPost): Promise<PostResult[]> {
  const issue = newPostIssue(p); if (issue) throw Error(issue);
  const { media, when } = p, text = p.text.trim(), title = (text.split('\n')[0] || 'Publicação').replace(/[<>]/g, '').slice(0, 100), results: PostResult[] = [];
  const feed = p.places.filter(x => !x.endsWith('_story')), stories = p.places.filter(x => x.endsWith('_story'));
  const meta = async (places: PhotoPlace[], kind: string, draft: { format: 'feed' | 'carousel' | 'story'; media: MetaOrganicMedia[]; linkUrl?: string }) => {
    const id = idFor(`post:${org}:${p.requestId}:${kind}`);
    try {
      const before = await sameRequest(client, org, id, false);
      if (before) { results.push({ places, state: before === 'published' ? 'published' : 'queued', message: 'Este pedido já tinha sido recebido. Nada foi repetido.' }); return; }
      const own = { client, organizationId: org, userId: user }, item = await createClientMetaOrganicDraft({ ...own, id, title, caption: text, ...draft, surfaces: places.map(surface), scheduledFor: when });
      if (!kind.endsWith('_story')) await keepPostComments(client, org, id, title, places, p.comments);
      await approveClientMetaOrganicPost({ ...own, itemId: item.id });
      if (when) { results.push({ places, state: 'scheduled', message: 'Agendada.' }); return; }
      const sent = await publishClientMetaOrganicPost({ ...own, itemId: item.id });
      results.push(sent.lastError ? { places, state: 'failed', message: sent.lastError } : { places, state: sent.status === 'published' ? 'published' : 'queued', message: sent.status === 'published' ? 'Publicada.' : 'A rede está processando.' });
    } catch (error) { results.push({ places, state: 'failed', message: error instanceof Error ? error.message : 'Não foi possível publicar.' }); }
  };
  // Instagram and Facebook go apart, so the refusal of one never holds the other.
  for (const place of feed) await meta([place], place, { format: media.length > 1 ? 'carousel' : 'feed', media, ...(place === 'facebook' && p.link && !media.length ? { linkUrl: p.link } : {}) });
  for (const place of stories) await meta([place], place, { format: 'story', media: media.slice(0, 1) });
  const wa = p.whatsapp;
  if (wa?.statusIds?.length || wa?.targetIds?.length || wa?.channelIds?.length) try {
    await publishWhatsappPost(client, org, user, shell, { mediaIds: await libraryIds(client, org, media.map(m => m.url)), text, choice: wa, when, timezone: p.timezone, id: idFor(`post:${org}:${p.requestId}:whatsapp`) });
    results.push({ places: ['whatsapp'], state: when ? 'scheduled' : 'queued', message: when ? 'Agendada.' : 'Na fila, sai em instantes.' });
  } catch (error) { results.push({ places: ['whatsapp'], state: 'failed', message: error instanceof Error ? error.message : 'Não foi possível publicar no WhatsApp.' }); }
  return results;
}
