import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { approveClientMetaOrganicPost, archiveClientMetaOrganicPost, createClientMetaOrganicDraft, publishClientMetaOrganicPost } from '@/lib/meta/organic-publishing';
import { parseContentOrigin } from './content-groups-model';
import { approveSocialPost, reviewSocialDestinations, saveSocialDraft } from './publishing';
import { captionIssue } from './publishing-policy';
import { isRepublishNetwork, networkNames, republishNetworks, republishOptions, sourceStamp, type RepublishNetwork } from './republish-plan';
import { republishDestinations } from './republish-check';
import { republishSource } from './republish-source';
export { republishSource, type RepublishSource } from './republish-source';
import { duplicateMessage } from './republish-state';
import { listWhatsappPublishingOverview } from './whatsapp-delivery';
import { socialNetworkVisible, type SocialShell } from './policy';

type NetworkInput = { target: RepublishNetwork; caption: string; title: string };
export type RepublishResult = { target: RepublishNetwork; state: 'queued' | 'scheduled' | 'processing' | 'published' | 'draft' | 'skipped' | 'failed'; message: string; postId?: string };
function readNetworks(value: unknown): NetworkInput[] {
  if (!Array.isArray(value) || !value.length || value.length > republishNetworks.length) throw Error('Escolha as redes.');
  const list = value.map(v => {
    if (!isRepublishNetwork(v?.target) || typeof v.caption !== 'string' || typeof v.title !== 'string') throw Error('Rede inválida.');
    const issue = captionIssue(v.target, v.caption); if (issue) throw Error(issue);
    return { target: v.target, caption: v.caption, title: v.title };
  });
  if (new Set(list.map(n => n.target)).size !== list.length) throw Error('Cada rede entra uma vez.');
  return list;
}
const idFor = (value: string) => { const h = createHash('sha256').update(value).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };

/** Creates one publication per network, so each has its own text, result and place in the group. */
export async function republishContent(client: SupabaseClient, org: string, user: string, raw: Record<string, unknown>, shell: SocialShell): Promise<{ results: RepublishResult[] }> {
  const origin = parseContentOrigin(raw.origin), networks = readNetworks(raw.networks), mode = raw.mode;
  if (mode !== 'now' && mode !== 'schedule' && mode !== 'draft') throw Error('Escolha publicar agora, agendar ou deixar em rascunho.');
  if (raw.requestId !== undefined && (typeof raw.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(raw.requestId))) throw Error('Pedido inválido.');
  const when = mode === 'schedule' ? String(raw.scheduledFor ?? '') : null;
  if (when !== null && !(Date.parse(when) > Date.now() + 60000)) throw Error('Escolha um horário futuro.');
  const timezone = String(raw.timezone ?? 'America/Sao_Paulo');
  const source = await republishSource(client, org, user, raw);
  if (source.kind === 'missing') throw Error(source.message);
  // Someone has to have looked at this exact file, and accepted the stamp of another network when there is one.
  if (raw.reviewed !== sourceStamp(source)) throw Error(source.kind === 'video' && source.marked ? 'Este vídeo tem a marca do TikTok. Confira a prévia e confirme que quer publicar assim mesmo.' : 'Confira a prévia deste arquivo e confirme que é o mesmo conteúdo.');
  const { destinations } = await republishDestinations(client, org, { origin, networks: networks.map(n => n.target), mediaId: source.kind === 'video' ? source.mediaId : undefined, use: source.use, cleared: raw.cleared });
  const options = republishOptions({ media: source.kind === 'video' ? { kind: 'video', check: source.check } : { kind: source.kind, items: source.items },
    published: [], networks: networks.map(n => n.target), facebookVideo: process.env.FACEBOOK_VIDEO_PUBLISHING_ENABLED === 'true' });
  const channel = networks.some(n => n.target === 'whatsapp_channel') ? await chosenChannel(client, org, shell, raw.channelId) : null;
  const results: RepublishResult[] = [];
  for (const { target, caption, title } of networks) {
    const option = options.find(o => o.target === target)!, place = destinations[target];
    let postId: string | undefined, saved = false;
    const add = (state: RepublishResult['state'], message: string) => results.push({ target, state, message, ...(postId ? { postId } : {}) });
    if (!socialNetworkVisible(target, shell)) { add('skipped', 'X é exclusivo do painel administrativo da ConnectyHub.'); continue; }
    if (place?.state !== 'free' && !(raw.requestId && place?.state === 'pending')) { add('skipped', place?.note || 'Não foi possível conferir esta rede.'); continue; }
    if (option.state !== 'ready') { add('skipped', option.note); continue; }
    // The same request always names the same publication: repeating it finds the first one.
    const id = typeof raw.requestId === 'string' ? idFor(`republish:${org}:${raw.requestId}:${target}`) : undefined;
    try {
      if (id) {
        const before = await sameRequest(client, org, id, source.kind === 'video');
        if (before) { postId = source.kind === 'video' ? id : `meta:${id}`; add(before, 'Este pedido já tinha sido recebido. Nada foi repetido.'); continue; }
        if (place?.state !== 'free') { add('skipped', place!.note); continue; }
      }
      if (source.kind === 'video') {
        const draft = { mediaId: source.mediaId, title, caption, captions: { [target]: caption }, targets: [target], timezone, origin,
          facebookFormat: option.facebookFormat, instagram: { shareToFeed: true },
          ...(target === 'youtube' ? { youtube: raw.youtube } : {}), ...(target === 'tiktok' ? { tiktok: raw.tiktok } : {}),
          ...(target === 'whatsapp_channel' && channel ? { whatsapp: { instanceId: channel.instanceId, channelIds: [channel.id] } } : {}) };
        const post = await saveSocialDraft(client, org, user, draft, undefined, undefined, shell, id);
        saved = true; postId = post.id;
        if (mode !== 'draft') {
          const accounts = await reviewSocialDestinations(client, org, post.id, shell);
          await approveSocialPost(client, org, user, post.id, post.revision, when, accounts, shell);
        }
      } else {
        const item = await createClientMetaOrganicDraft({ client, organizationId: org, userId: user, title, caption, origin, id,
          media: source.items.map(({ url, type }) => ({ url, type })), format: source.kind === 'carousel' ? 'carousel' : 'feed',
          surfaces: [target === 'facebook' ? 'facebook_page' : 'instagram_feed'], scheduledFor: when });
        saved = true; postId = `meta:${item.id}`;
        if (mode !== 'draft') await approveClientMetaOrganicPost({ client, organizationId: org, userId: user, itemId: item.id });
        if (mode === 'now') {
          const sent = await publishClientMetaOrganicPost({ client, organizationId: org, userId: user, itemId: item.id });
          if (sent.lastError) { add('failed', sent.lastError); continue; }
          add(sent.status === 'published' ? 'published' : 'processing', sent.status === 'published' ? 'Publicada.' : 'A rede está processando.'); continue;
        }
      }
      add(mode === 'draft' ? 'draft' : mode === 'now' ? 'queued' : 'scheduled', mode === 'draft' ? 'Rascunho salvo.' : mode === 'now' ? 'Na fila de envio.' : 'Agendada.');
    } catch (error) {
      const reason = error instanceof Error ? error.message : `Não foi possível preparar ${networkNames[target]}.`;
      if (reason === duplicateMessage && postId) {
        // Another request won the race: this copy never left the panel, so only the draft goes.
        const lost = postId; postId = undefined;
        await removeDraft(client, org, user, lost).catch(() => {});
        add('skipped', reason); continue;
      }
      // The very same request, arriving twice at once: the other one is taking care of it.
      const twin = !saved && id ? await sameRequest(client, org, id, source.kind === 'video').catch(() => null) : null;
      if (twin) { postId = source.kind === 'video' ? id : `meta:${id}`; add(twin, 'Este pedido já tinha sido recebido. Nada foi repetido.'); continue; }
      add(saved ? 'draft' : 'failed', saved ? `Ficou em rascunho: ${reason}` : reason);
    }
  }
  return { results };
}
/** The channel the owner picked; with a single one there is nothing to pick. */
async function chosenChannel(client: SupabaseClient, org: string, shell: SocialShell, id: unknown) {
  const channels = (await listWhatsappPublishingOverview(client, org, shell)).targets.filter(t => t.type === 'newsletter');
  const channel = id === undefined || id === '' ? channels.length === 1 ? channels[0] : null : channels.find(c => c.id === id) ?? null;
  if (!channel) throw Error(channels.length ? 'Escolha em qual canal do WhatsApp publicar.' : 'Nenhum canal administrado por este WhatsApp foi encontrado.');
  return channel;
}
async function sameRequest(client: SupabaseClient, org: string, id: string, video: boolean): Promise<RepublishResult['state'] | null> {
  const row = video ? await client.from('social_posts').select('state,scheduled_for').eq('organization_id', org).eq('id', id).maybeSingle()
    : await client.from('content_pipeline_items').select('status,scheduled_for').eq('organization_id', org).eq('id', id).maybeSingle();
  if (row.error) throw Error('Não foi possível conferir se este pedido já foi recebido. Nada foi enviado.');
  if (!row.data) return null;
  const state = (row.data as { state?: string; status?: string }).state ?? (row.data as { status?: string }).status;
  return state === 'draft' ? 'draft' : row.data.scheduled_for && Date.parse(row.data.scheduled_for) > Date.now() ? 'scheduled' : state === 'published' ? 'published' : state === 'cancelled' || state === 'archived' ? 'skipped' : 'queued';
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
