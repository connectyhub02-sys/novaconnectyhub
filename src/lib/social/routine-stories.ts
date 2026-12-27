import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { managedMetaCompany } from '@/lib/client-os/companies';
import { approveClientMetaOrganicPost, createClientMetaOrganicDraft, loadMetaOrganicCredentials, uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import type { MetaOrganicSurface } from '@/lib/meta/organic-publishing-policy';
import { storyImage } from './story-image';

export type StoryProduct = { id: string; title: string; metadata: Record<string, unknown> | null };
export type StoryWords = { title: string; text: string };
const maxPhotoBytes = 20 * 1024 * 1024;

/** First public photo of a product. */
export function productPhoto(product: StoryProduct): string | null {
  const media = Array.isArray(product.metadata?.media) ? product.metadata.media as Record<string, unknown>[] : [];
  const url = media.filter(m => m.kind === 'image').map(m => m.storageUrl ?? m.storage_url).find(u => typeof u === 'string' && /^https:\/\//i.test(u));
  return typeof url === 'string' ? url : null;
}
export function parseStoryWords(text: string, count: number): StoryWords[] {
  try {
    const list = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1)) as Record<string, unknown>[];
    return list.map(v => ({ title: String(v.titulo ?? v['título'] ?? '').trim().slice(0, 70), text: String(v.frase ?? '').trim().slice(0, 130) })).filter(v => v.title).slice(0, count);
  } catch { return []; }
}
/** The product's own name, price and first sentence, so a day is never lost when the AI does not answer. */
export function plainStoryWords(product: StoryProduct): StoryWords {
  const price = product.metadata?.price ? ` por R$ ${String(product.metadata.price)}` : '';
  const phrase = String(product.metadata?.description ?? '').split(/(?<=[.!?])\s+/)[0]?.trim() ?? '';
  return { title: `${product.title.slice(0, 70 - price.length)}${price}`, text: phrase && phrase.length <= 90 ? `${phrase} Chama no direct!` : 'Chama no direct que eu te conto tudo.' };
}

/** Says, before anything is saved, which account is still missing. */
export async function assertStoryAccounts(client: SupabaseClient, organizationId: string, places: { instagram: boolean; facebook: boolean }) {
  if (!places.instagram && !places.facebook) return;
  const account = await loadMetaOrganicCredentials(client, organizationId).catch(() => null);
  if (!account?.accessToken) throw new Error('Para publicar nos Stories, conecte o Instagram e o Facebook em Contas conectadas.');
  if (places.instagram && !account.instagramBusinessId) throw new Error('Escolha a conta do Instagram em Contas conectadas para publicar nos Stories.');
  if (places.facebook && !account.pageId) throw new Error('Escolha a Página do Facebook em Contas conectadas para publicar nos Stories.');
}

/** One scheduled Story per product and time. Each place is its own post, so one refusing
 * never takes the other down; `ids` receives each one as soon as it exists, so pausing the routine can cancel it. */
export async function scheduleProductStory(client: SupabaseClient, input: { organizationId: string; userId: string; product: StoryProduct; words: StoryWords; when: string; places: { instagram: boolean; facebook: boolean } }, ids: string[]): Promise<void> {
  const { organizationId, userId, product, words } = input, url = productPhoto(product);
  if (!url) return;
  const response = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!response.ok || Number(response.headers.get('content-length') ?? 0) > maxPhotoBytes) throw new Error(`Não foi possível abrir a foto de ${product.title}.`);
  const photo = new Uint8Array(await response.arrayBuffer());
  if (photo.byteLength > maxPhotoBytes) throw new Error(`A foto de ${product.title} é grande demais.`);
  const resolvePublishingCompany: NonNullable<Parameters<typeof createClientMetaOrganicDraft>[0]['resolvePublishingCompany']> = ({ companyId, client: c }) => managedMetaCompany(c ?? client, companyId, true);
  const own = { client, organizationId, userId, resolvePublishingCompany };
  const media = await uploadClientMetaOrganicMedia({ ...own, fileName: 'story-rotina.jpg', contentType: 'image/jpeg', bytes: new Uint8Array(await storyImage(photo, words)), keepFile: false });
  const surfaces: MetaOrganicSurface[] = [...(input.places.instagram ? ['instagram_feed' as const] : []), ...(input.places.facebook ? ['facebook_page' as const] : [])]; let problem: unknown = null;
  for (const surface of surfaces) {
    try {
      const post = await createClientMetaOrganicDraft({ ...own, title: `Story: ${product.title}`.slice(0, 140), caption: [words.title, words.text].filter(Boolean).join('\n'), media: [{ url: media.storageUrl, type: 'image' }], format: 'story', surfaces: [surface], scheduledFor: input.when });
      ids.push(post.id);
      await approveClientMetaOrganicPost({ ...own, itemId: post.id });
    } catch (error) { problem = error; }
  }
  if (problem) throw problem;
}
