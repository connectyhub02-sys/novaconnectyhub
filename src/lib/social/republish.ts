import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadInboxContext, readInboxPost } from '@/lib/meta/inbox-content';
import { safeSocialUrl, type InboxMedia } from '@/lib/meta/inbox-model';
import { approveClientMetaOrganicPost, archiveClientMetaOrganicPost, createClientMetaOrganicDraft, publishClientMetaOrganicPost, uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import { contentReferenceKey as key, parseContentOrigin, type ContentReference } from './content-groups-model';
import { readContentGroups } from './content-groups';
import { readThreadsPost } from './extended-content';
import { boundedBytes, checkStoredVideo, maxVideoBytes, socialMedia, uploadSocialVideo } from './media';
import { approveSocialPost, reviewSocialDestinations, saveSocialDraft } from './publishing';
import { captionIssue, targetLabels, type SocialDraft, type Target, type VideoCheck } from './publishing-policy';
import { isRepublishNetwork, republishOptions, type RepublishNetwork } from './republish-plan';
import { socialNetworkVisible, type SocialShell } from './policy';

type Stored = { id: string; url: string; type: 'image' | 'video' };
export type RepublishSource =
  | { kind: 'video'; mediaId: string; url: string; check: VideoCheck; from: string }
  | { kind: 'image' | 'carousel'; items: Stored[]; from: string }
  | { kind: 'missing'; message: string };
const names: Partial<Record<Target, string>> = { instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads' };

async function storedVideo(client: SupabaseClient, org: string, id: string, from: string): Promise<RepublishSource> {
  const check = await checkStoredVideo(client, org, id), media = await socialMedia(client, org, id);
  return { kind: 'video', mediaId: id, url: media.url, check, from };
}
async function download(url: string) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90000), cache: 'no-store' });
  const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!response.ok || !response.body || !['image/jpeg', 'image/png', 'image/webp', 'video/mp4'].includes(type) || Number(response.headers.get('content-length')) > maxVideoBytes) {
    await response.body?.cancel(); throw Error('Arquivo indisponível na rede.');
  }
  return { type, bytes: await boundedBytes(response.body, maxVideoBytes) };
}
/** Copies the files of one own post to the library, reusing a copy made before. */
async function copyPost(client: SupabaseClient, org: string, user: string, network: 'instagram' | 'facebook' | 'threads', postId: string, media: InboxMedia[], caption = ''): Promise<RepublishSource> {
  const from = `Arquivo da publicação no ${names[network]}`, single = media.length === 1;
  const existing = await client.from('content_pipeline_items').select('id,metadata').eq('organization_id', org).eq('scope', 'organization')
    .eq('content_type', 'meta_organic_media').contains('metadata', { source_network: network, source_post_id: postId });
  if (existing.error) throw Error('Não foi possível conferir a biblioteca.');
  const gone = await client.from('social_media_retention').select('media_id').eq('organization_id', org).neq('state', 'available');
  if (gone.error) throw Error('Não foi possível conferir a biblioteca.');
  const items: Stored[] = [];
  for (const [index, file] of media.slice(0, 10).entries()) {
    const old = existing.data.find(r => r.metadata?.source_index === index && r.metadata?.storage_url && !r.metadata?.storage_removed_at && !gone.data.some(g => g.media_id === r.id));
    if (old) {
      if (single && file.type === 'video') return storedVideo(client, org, old.id, from);
      items.push({ id: old.id, url: String(old.metadata.storage_url), type: file.type }); continue;
    }
    const url = safeSocialUrl(file.url, true);
    if (!url) throw Error('Arquivo indisponível na rede.');
    const { type, bytes } = await download(url), label = caption.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim() || `${network}-${postId}`,
      name = `${label}${single ? '' : ` ${index + 1}`}.${type === 'video/mp4' ? 'mp4' : 'jpg'}`;
    if ((type === 'video/mp4') !== (file.type === 'video')) throw Error('Arquivo indisponível na rede.');
    const source = { network, postId, index };
    if (single && file.type === 'video') {
      // A copy made only to be posted again leaves the storage a day after it goes live everywhere.
      const saved = await uploadSocialVideo(client, org, user, name, bytes, false, source);
      return storedVideo(client, org, saved.id, from);
    }
    const saved = await uploadClientMetaOrganicMedia({ client, organizationId: org, userId: user, fileName: name, contentType: type, bytes, keepFile: false, source });
    items.push({ id: saved.id, url: saved.storageUrl, type: file.type });
  }
  if (!items.length) throw Error('Arquivo indisponível na rede.');
  return { kind: items.length > 1 ? 'carousel' : 'image', items, from };
}

/** Finds the file of a content already published: the library first, then the networks that hand the file over. */
export async function republishSource(client: SupabaseClient, org: string, user: string, input: { origin?: unknown; mediaId?: unknown }): Promise<RepublishSource> {
  if (typeof input.mediaId === 'string' && input.mediaId) return storedVideo(client, org, input.mediaId, 'Arquivo escolhido por você');
  const origin = parseContentOrigin(input.origin);
  const receipts = await client.from('social_deliveries').select('target,provider_id,account_id,post_id').eq('organization_id', org).eq('status', 'published').in('provider_id', origin.map(o => o.id));
  if (receipts.error) throw Error('Não foi possível consultar o histórico.');
  const posts = receipts.data.filter(d => origin.some(o => o.network === d.target && o.id === d.provider_id && o.accountId === d.account_id));
  if (posts.length) {
    const drafts = await client.from('social_posts').select('id,draft').eq('organization_id', org).in('id', posts.map(p => p.post_id));
    for (const row of drafts.data ?? []) {
      const target = posts.find(p => p.post_id === row.id)!.target as Target, draft = row.draft as SocialDraft;
      try { return await storedVideo(client, org, draft.mediaIds?.[target] ?? draft.mediaId, 'Arquivo original na biblioteca'); } catch { /* already removed from the storage */ }
    }
  }
  let failed = false;
  for (const network of ['instagram', 'facebook', 'threads'] as const) {
    const ref = origin.find(o => o.network === network);
    if (!ref) continue;
    try {
      const post = network === 'threads' ? { media: await readThreadsPost(client, org, ref.id), caption: '' } : await readInboxPost(await loadInboxContext(client, org), network, ref.id);
      if (post.media.length) return await copyPost(client, org, user, network, ref.id, post.media, post.caption);
    } catch { failed = true; }
  }
  return { kind: 'missing', message: failed
    ? 'A rede não liberou o arquivo desta publicação. Escolha o vídeo na biblioteca ou envie do computador.'
    : 'YouTube, TikTok, X e LinkedIn não entregam o arquivo de volta. Escolha o vídeo na biblioteca ou envie do computador.' };
}

type NetworkInput = { target: RepublishNetwork; caption: string; title: string };
export type RepublishResult = { target: RepublishNetwork; state: 'queued' | 'scheduled' | 'draft' | 'skipped' | 'failed'; message: string };
function readNetworks(value: unknown): NetworkInput[] {
  if (!Array.isArray(value) || !value.length || value.length > 7) throw Error('Escolha as redes.');
  const list = value.map(v => {
    if (!isRepublishNetwork(v?.target) || typeof v.caption !== 'string' || typeof v.title !== 'string') throw Error('Rede inválida.');
    const issue = captionIssue(v.target, v.caption); if (issue) throw Error(issue);
    return { target: v.target, caption: v.caption, title: v.title };
  });
  if (new Set(list.map(n => n.target)).size !== list.length) throw Error('Cada rede entra uma vez.');
  return list;
}
/** What of this content is already on its way or live, so the same network never receives it twice. */
async function taken(client: SupabaseClient, org: string, origin: ContentReference[]) {
  const from = new Set(origin.map(key)), found = new Map<Target, string>(origin.map(o => [o.network, 'Este conteúdo já está publicado nesta rede.']));
  const same = (value: unknown) => { try { return parseContentOrigin(value).some(o => from.has(key(o))); } catch { return false; } };
  const [groups, posts, meta] = await Promise.all([
    readContentGroups(client, org),
    client.from('social_posts').select('id,state,draft').eq('organization_id', org).in('state', ['draft', 'approved']).not('draft->origin', 'is', null).limit(1000),
    client.from('content_pipeline_items').select('id,status,metadata').eq('organization_id', org).eq('content_type', 'meta_organic_post').neq('status', 'archived').not('metadata->origin', 'is', null).limit(1000),
  ]);
  if (posts.error || meta.error) throw Error('Não foi possível conferir o que já foi preparado.');
  for (const g of groups) if (g.members.some(m => from.has(key(m)))) for (const m of g.members) found.set(m.network, 'Este conteúdo já está publicado nesta rede.');
  const mine = posts.data.filter(p => same(p.draft?.origin)), approved = mine.filter(p => p.state === 'approved').map(p => p.id);
  const deliveries = approved.length ? await client.from('social_deliveries').select('post_id,target,status').eq('organization_id', org).in('post_id', approved) : { data: [], error: null };
  if (deliveries.error) throw Error('Não foi possível conferir o que já foi preparado.');
  for (const p of mine) if (p.state === 'draft') for (const t of p.draft.targets) found.set(t, 'Já existe um rascunho deste conteúdo para esta rede.');
  for (const d of deliveries.data ?? []) if (!['failed', 'cancelled'].includes(d.status)) found.set(d.target, 'Já há um envio deste conteúdo para esta rede.');
  for (const m of meta.data) if (same(m.metadata?.origin)) for (const s of m.metadata.surfaces ?? []) found.set(s === 'facebook_page' ? 'facebook' : 'instagram', 'Já há uma publicação deste conteúdo preparada para esta rede.');
  return found;
}

/** Creates one publication per network, so each has its own text, result and place in the group. */
export async function republishContent(client: SupabaseClient, org: string, user: string, raw: Record<string, unknown>, shell: SocialShell): Promise<{ results: RepublishResult[] }> {
  const origin = parseContentOrigin(raw.origin), networks = readNetworks(raw.networks), mode = raw.mode;
  if (mode !== 'now' && mode !== 'schedule' && mode !== 'draft') throw Error('Escolha publicar agora, agendar ou deixar em rascunho.');
  const when = mode === 'schedule' ? String(raw.scheduledFor ?? '') : null;
  if (when !== null && !(Date.parse(when) > Date.now() + 60000)) throw Error('Escolha um horário futuro.');
  const timezone = String(raw.timezone ?? 'America/Sao_Paulo');
  const source = await republishSource(client, org, user, raw);
  if (source.kind === 'missing') throw Error(source.message);
  const already = await taken(client, org, origin);
  const options = republishOptions({ media: source.kind === 'video' ? { kind: 'video', check: source.check } : { kind: source.kind, items: source.items },
    published: [], networks: networks.map(n => n.target), facebookVideo: process.env.FACEBOOK_VIDEO_PUBLISHING_ENABLED === 'true' });
  const results: RepublishResult[] = [];
  for (const { target, caption, title } of networks) {
    const option = options.find(o => o.target === target)!;
    const add = (state: RepublishResult['state'], message: string) => results.push({ target, state, message });
    if (!socialNetworkVisible(target, shell)) { add('skipped', 'X é exclusivo do painel administrativo da ConnectyHub.'); continue; }
    if (already.has(target)) { add('skipped', already.get(target)!); continue; }
    if (option.state !== 'ready') { add('skipped', option.note); continue; }
    let saved = false;
    try {
      if (source.kind === 'video') {
        const draft = { mediaId: source.mediaId, title, caption, captions: { [target]: caption }, targets: [target], timezone, origin,
          facebookFormat: option.facebookFormat, instagram: { shareToFeed: true },
          ...(target === 'youtube' ? { youtube: raw.youtube } : {}), ...(target === 'tiktok' ? { tiktok: raw.tiktok } : {}) };
        const post = await saveSocialDraft(client, org, user, draft, undefined, undefined, shell);
        saved = true;
        if (mode !== 'draft') {
          const accounts = await reviewSocialDestinations(client, org, post.id, shell);
          await approveSocialPost(client, org, user, post.id, post.revision, when, accounts, shell);
        }
      } else {
        const item = await createClientMetaOrganicDraft({ client, organizationId: org, userId: user, title, caption, origin,
          media: source.items.map(({ url, type }) => ({ url, type })), format: source.kind === 'carousel' ? 'carousel' : 'feed',
          surfaces: [target === 'facebook' ? 'facebook_page' : 'instagram_feed'], scheduledFor: when });
        saved = true;
        if (mode !== 'draft') await approveClientMetaOrganicPost({ client, organizationId: org, userId: user, itemId: item.id });
        if (mode === 'now') {
          const sent = await publishClientMetaOrganicPost({ client, organizationId: org, userId: user, itemId: item.id });
          if (sent.lastError) { add('failed', sent.lastError); continue; }
        }
      }
      add(mode === 'draft' ? 'draft' : mode === 'now' ? 'queued' : 'scheduled', mode === 'draft' ? 'Rascunho salvo.' : mode === 'now' ? 'Na fila de envio.' : 'Agendada.');
    } catch (error) {
      const reason = error instanceof Error ? error.message : `Não foi possível preparar ${targetLabels[target]}.`;
      add(saved ? 'draft' : 'failed', saved ? `Ficou em rascunho: ${reason}` : reason);
    }
  }
  return { results };
}

/** Takes a draft out of the panel. Anything that was ever sent, its group, numbers and files are out of reach from here. */
export async function removeDraft(client: SupabaseClient, org: string, user: string, id: unknown) {
  if (typeof id !== 'string') throw Error('Rascunho inválido.');
  const refused = 'Só um rascunho que nunca foi enviado pode ser excluído. Publicações, agendamentos e tentativas de envio ficam no histórico.';
  if (id.startsWith('meta:')) {
    const itemId = id.slice(5);
    const row = await client.from('content_pipeline_items').select('status,metadata').eq('organization_id', org).eq('content_type', 'meta_organic_post').eq('id', itemId).maybeSingle();
    const m = row.data?.metadata;
    if (row.error || !m || !['draft', 'review'].includes(row.data!.status) || m.publish_error || m.publish_status === 'failed' || m.deliveries?.length) throw Error(refused);
    await archiveClientMetaOrganicPost({ client, organizationId: org, userId: user, itemId });
  } else {
    const r = await client.rpc('archive_social_draft', { p_org: org, p_id: id, p_actor: user });
    if (r.error) throw Error('Não foi possível excluir o rascunho. Atualize a lista.');
    if (r.data !== true) throw Error(refused);
  }
  return { message: 'Rascunho excluído. Publicações, grupos, métricas e arquivos continuam como estavam.' };
}
