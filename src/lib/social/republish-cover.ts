import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import { parseContentOrigin } from './content-groups-model';
import { socialMedia, socialVideoBytes, whatsappFiles } from './media';
import { postFacts } from './republish-source';
import { coverBytes, videoScene } from './video-frames';

export type RepublishCover = { id: string; url: string };
/** The picture that calls people to the post: the cover the network shows, without the bands around a vertical video,
 * or a scene of the video when no network hands a cover over. */
export async function republishCover(client: SupabaseClient, org: string, user: string, input: { origin?: unknown; mediaId?: unknown }): Promise<RepublishCover> {
  const origin = parseContentOrigin(input.origin), media = typeof input.mediaId === 'string' && input.mediaId ? await socialMedia(client, org, input.mediaId) : null;
  const first = (n: string) => ['instagram', 'facebook', 'tiktok', 'youtube'].indexOf(n) + 1 || 9;
  let bytes: Buffer | null = null, title = '';
  for (const ref of [...origin].sort((a, b) => first(a.network) - first(b.network))) {
    try {
      const facts = await postFacts(client, org, ref); title ||= facts.title || facts.caption;
      bytes = await coverBytes([...facts.covers, ...facts.media.filter(m => m.type === 'image').map(m => m.url)], media?.check);
    } catch { /* another network may still have it */ }
    if (bytes) break;
  }
  bytes ??= media?.check ? await videoScene(await socialVideoBytes(media), media.check).catch(() => null) : null;
  if (!bytes) throw Error('Nenhuma rede entregou a capa. Envie uma imagem ou use só o texto com o botão.');
  const name = title.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Capa';
  const saved = await uploadClientMetaOrganicMedia({ client, organizationId: org, userId: user, fileName: `${name}.jpg`, contentType: 'image/jpeg', bytes, keepFile: false });
  return { id: saved.id, url: saved.storageUrl };
}
/** A picture the owner sent, checked before it goes. */
export async function chosenCover(client: SupabaseClient, org: string, id: string): Promise<RepublishCover> {
  const [file] = await whatsappFiles(client, org, [id]);
  if (file?.type !== 'image') throw Error('A capa precisa ser uma imagem.');
  return { id: file.id, url: file.url };
}
