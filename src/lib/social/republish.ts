import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { approveClientMetaOrganicPost, archiveClientMetaOrganicPost, createClientMetaOrganicDraft, publishClientMetaOrganicPost } from '@/lib/meta/organic-publishing';
import { parseContentOrigin } from './content-groups-model';
import { approveSocialPost, reviewSocialDestinations, saveSocialDraft } from './publishing';
import { captionIssue, photoLimits, takesQueuedPhotos, type Target } from './publishing-policy';
import { channelAccepts, channelExtraIssue, isWhatsapp, parseWhatsappChoice, type WhatsappChoice } from './whatsapp-extra';
import { publishWhatsappPost } from './whatsapp-post';
import { isRepublishTarget, networkNames, republishOptions, republishTargets, sourceStamp, type RepublishTarget } from './republish-plan';
import { isMoment } from './video-parts';
import { republishDestinations } from './republish-check';
import { chosenCover, republishCover } from './republish-cover';
import { canInvite, parseInvite, type Invite } from './republish-invite';
import { republishSource } from './republish-source';
export { republishSource, type RepublishSource } from './republish-source';
import { duplicateMessage } from './republish-state';
import { listWhatsappPublishingOverview } from './whatsapp-delivery';
import { socialNetworkVisible, type SocialShell } from './policy';
import { socialPostingPause } from './provider-availability';

type NetworkInput = { target: RepublishTarget; caption: string; title: string };
export type RepublishResult = { target: RepublishTarget; state: 'queued' | 'scheduled' | 'processing' | 'published' | 'draft' | 'skipped' | 'failed'; message: string; postId?: string };
function readNetworks(value: unknown): NetworkInput[] {
  if (!Array.isArray(value) || !value.length || value.length > republishTargets.length) throw Error('Escolha as redes.');
  const list = value.map(v => {
    if (!isRepublishTarget(v?.target) || typeof v.caption !== 'string' || typeof v.title !== 'string') throw Error('Rede inválida.');
    const issue = captionIssue(v.target, v.caption); if (issue) throw Error(issue);
    return { target: v.target, caption: v.caption, title: v.title };
  });
  if (new Set(list.map(n => n.target)).size !== list.length) throw Error('Cada rede entra uma vez.');
  return list;
}
export const idFor = (value: string) => { const h = createHash('sha256').update(value).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };

/** Creates one publication per network, so each has its own text, result and place in the group. */
export async function republishContent(client: SupabaseClient, org: string, user: string, raw: Record<string, unknown>, shell: SocialShell): Promise<{ results: RepublishResult[] }> {
  const origin = parseContentOrigin(raw.origin), networks = readNetworks(raw.networks), mode = raw.mode;
  if (mode !== 'now' && mode !== 'schedule' && mode !== 'draft') throw Error('Escolha publicar agora, agendar ou deixar em rascunho.');
  if (raw.requestId !== undefined && (typeof raw.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(raw.requestId))) throw Error('Pedido inválido.');
  const when = mode === 'schedule' ? String(raw.scheduledFor ?? '') : null;
  if (when !== null && !(Date.parse(when) > Date.now() + 60000)) throw Error('Escolha um horário futuro.');
  const timezone = String(raw.timezone ?? 'America/Sao_Paulo');
  const invite = networks.some(n => canInvite(n.target)) ? parseInvite(raw.invite) : null, invited = (t: Target) => Boolean(invite && canInvite(t));
  // An invitation takes only the cover and the link, so it goes even when no network hands the file over.
  if (networks.every(n => invited(n.target))) return inviteOnly(client, org, user, shell, { raw, origin, networks, invite: invite!, mode, when, timezone });
  const source = await republishSource(client, org, user, raw);
  if (source.kind === 'missing') throw Error(source.message);
  // Someone has to have looked at this exact file, and accepted the stamp of another network when there is one.
  if (raw.reviewed !== sourceStamp(source)) throw Error(source.kind === 'video' && source.marked ? 'Este vídeo tem a marca do TikTok. Confira a prévia e confirme que quer publicar assim mesmo.' : 'Confira a prévia deste arquivo e confirme que é o mesmo conteúdo.');
  const { destinations } = await republishDestinations(client, org, { origin, networks: networks.map(n => n.target), mediaId: source.kind === 'video' ? source.mediaId : undefined, use: source.use, cleared: raw.cleared });
  const cover = coverOnce(client, org, user, { origin, mediaId: source.kind === 'video' ? source.mediaId : undefined }, invite);
  const options = republishOptions({ media: source.kind === 'video' ? { kind: 'video', check: source.check } : { kind: source.kind, items: source.items },
    published: [], networks: networks.map(n => n.target), facebookVideo: process.env.FACEBOOK_VIDEO_PUBLISHING_ENABLED === 'true' });
  const whatsapp = networks.some(n => isWhatsapp(n.target)) ? await chosenPlaces(client, org, shell, networks.map(n => n.target), raw) : null;
  const results: RepublishResult[] = [];
  for (const { target, caption, title } of networks) {
    const option = options.find(o => o.target === target)!, place = destinations[target];
    // Only photos for Instagram and Facebook have a queue of their own.
    const queued = source.kind === 'video' || isWhatsapp(target) || takesQueuedPhotos(target);
    let postId: string | undefined, saved = false;
    const add = (state: RepublishResult['state'], message: string) => results.push({ target, state, message, ...(postId ? { postId } : {}) });
    if (!socialNetworkVisible(target)) { add('skipped', 'O X saiu da plataforma.'); continue; }
    const paused = socialPostingPause(target, org); if (paused) { add('skipped', paused); continue; }
    if (place?.state !== 'free' && !(raw.requestId && place?.state === 'pending')) { add('skipped', place?.note || 'Não foi possível conferir esta rede.'); continue; }
    if (option.state !== 'ready' && !invited(target)) { add('skipped', option.note); continue; }
    // The same request always names the same publication: repeating it finds the first one.
    const id = typeof raw.requestId === 'string' ? idFor(`republish:${org}:${raw.requestId}:${target}`) : undefined;
    try {
      if (id) {
        const before = await sameRequest(client, org, id, queued);
        if (before) { postId = queued ? id : `meta:${id}`; add(before, 'Este pedido já tinha sido recebido. Nada foi repetido.'); continue; }
        if (place?.state !== 'free') { add('skipped', place!.note); continue; }
      }
      if (invited(target)) {
        if (mode === 'draft') { add('skipped', inviteDraft); continue; }
        const sent = await publishWhatsappPost(client, org, user, shell, { mediaIds: await cover(), text: caption, title, choice: whatsapp![target]!, when, timezone, origin, id });
        saved = true; postId = sent.id;
      } else if (source.kind === 'video') {
        const draft = { mediaId: source.mediaId, title, caption, captions: { [target]: caption }, targets: [target], timezone, origin,
          facebookFormat: option.facebookFormat, instagram: { shareToFeed: true },
          ...(target === 'youtube' ? { youtube: raw.youtube } : {}), ...(target === 'tiktok' ? { tiktok: raw.tiktok } : {}),
          ...(whatsapp && isWhatsapp(target) ? { whatsapp: whatsapp[target] } : {}),
          ...(isMoment(target) && option.parts && raw.splitVideo !== false ? { parts: [target] } : {}) };
        const post = await saveSocialDraft(client, org, user, draft, undefined, undefined, shell, id);
        saved = true; postId = post.id;
        if (mode !== 'draft') {
          const accounts = await reviewSocialDestinations(client, org, post.id, shell);
          await approveSocialPost(client, org, user, post.id, post.revision, when, accounts, shell);
        }
      } else if (isWhatsapp(target)) {
        if (mode === 'draft') { add('skipped', 'Foto para o WhatsApp não fica em rascunho. Publique agora ou agende.'); continue; }
        const photos = source.items.every(i => i.type === 'image') ? source.items : source.items.slice(0, 1);
        const sent = await publishWhatsappPost(client, org, user, shell, { mediaIds: photos.map(p => p.id), text: caption, title, choice: whatsapp![target]!, when, timezone, origin, id });
        saved = true; postId = sent.id;
      } else if (takesQueuedPhotos(target)) {
        if (mode === 'draft') { add('skipped', 'Fotos para esta rede não ficam em rascunho. Publique agora ou agende.'); continue; }
        const [first, ...more] = source.items.slice(0, photoLimits[target]).map(i => i.id);
        const post = await saveSocialDraft(client, org, user, { mediaId: first, gallery: more, title, caption, captions: { [target]: caption }, targets: [target], timezone, origin }, undefined, undefined, shell, id);
        postId = post.id;
        try { await approveSocialPost(client, org, user, post.id, post.revision, when, await reviewSocialDestinations(client, org, post.id, shell), shell); }
        catch (error) {
          // It never left the panel, and a draft of photos has no screen to be finished in.
          postId = undefined; await removeDraft(client, org, user, post.id).catch(() => {}); throw error;
        }
      } else {
        const item = await createClientMetaOrganicDraft({ client, organizationId: org, userId: user, title, caption: caption.trim() || title, origin, id,
          media: (isMoment(target) ? source.items.slice(0, 1) : source.items).map(({ url, type }) => ({ url, type })), format: isMoment(target) ? 'story' : source.kind === 'carousel' ? 'carousel' : 'feed',
          surfaces: [target === 'facebook' || target === 'facebook_story' ? 'facebook_page' : 'instagram_feed'], scheduledFor: when });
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
      const twin = !saved && id ? await sameRequest(client, org, id, queued).catch(() => null) : null;
      if (twin) { postId = queued ? id : `meta:${id}`; add(twin, 'Este pedido já tinha sido recebido. Nada foi repetido.'); continue; }
      add(saved ? 'draft' : 'failed', saved ? `Ficou em rascunho: ${reason}` : reason);
    }
  }
  return { results };
}
const inviteDraft = 'O convite para o WhatsApp não fica em rascunho. Publique agora ou agende.';
/** The same picture for every group and channel, made only when one of them is really going to take it. */
function coverOnce(client: SupabaseClient, org: string, user: string, from: { origin: unknown; mediaId?: string }, invite: Invite | null) {
  let made: Promise<string[]> | undefined;
  return () => made ??= (async () => invite?.show !== 'cover' ? [] : [(invite.coverId ? await chosenCover(client, org, invite.coverId) : await republishCover(client, org, user, from)).id])();
}
/** Only groups and channels, only the invitation: the file of the post is not needed. */
async function inviteOnly(client: SupabaseClient, org: string, user: string, shell: SocialShell, p: { raw: Record<string, unknown>; origin: ReturnType<typeof parseContentOrigin>; networks: NetworkInput[]; invite: Invite; mode: string; when: string | null; timezone: string }): Promise<{ results: RepublishResult[] }> {
  const { raw, origin, networks, when, timezone } = p, targets = networks.map(n => n.target), results: RepublishResult[] = [];
  const [{ destinations }, places] = await Promise.all([republishDestinations(client, org, { origin, networks: targets, cleared: raw.cleared }), chosenPlaces(client, org, shell, targets, raw)]);
  const cover = coverOnce(client, org, user, { origin }, p.invite);
  for (const { target, caption, title } of networks) {
    const place = destinations[target], id = typeof raw.requestId === 'string' ? idFor(`republish:${org}:${raw.requestId}:${target}`) : undefined, before = id ? await sameRequest(client, org, id, true) : null;
    if (p.mode === 'draft') { results.push({ target, state: 'skipped', message: inviteDraft }); continue; }
    if (before && before !== 'draft') { results.push({ target, state: before, message: 'Este pedido já tinha sido recebido. Nada foi repetido.', postId: id }); continue; }
    if (place?.state !== 'free') { results.push({ target, state: 'skipped', message: place?.note || 'Não foi possível conferir este lugar.' }); continue; }
    try {
      const sent = await publishWhatsappPost(client, org, user, shell, { mediaIds: await cover(), text: caption, title, choice: places[target]!, when, timezone, origin, id });
      results.push({ target, state: when ? 'scheduled' : 'queued', message: when ? 'Agendada.' : 'Na fila de envio.', postId: sent.id });
    } catch (error) { results.push({ target, state: 'failed', message: error instanceof Error ? error.message : `Não foi possível preparar ${networkNames[target]}.` }); }
  }
  return { results };
}
/** The numbers, groups and channels the owner picked; with a single number or channel there is nothing to pick. */
async function chosenPlaces(client: SupabaseClient, org: string, shell: SocialShell, targets: Target[], raw: Record<string, unknown>): Promise<Partial<Record<Target, WhatsappChoice>>> {
  const picked = parseWhatsappChoice(raw.whatsapp, []) ?? {}, one = (v: unknown) => typeof v === 'string' && v ? [v] : undefined;
  const { instances, targets: places } = await listWhatsappPublishingOverview(client, org, shell), channels = places.filter(t => t.type === 'newsletter'), groups = places.filter(t => t.type === 'group');
  const choose = (wanted: string[] | undefined, all: { id: string }[], ask: string, none: string, alone = true) => {
    const ids = wanted?.length ? wanted : alone && all.length === 1 ? [all[0].id] : [];
    if (!ids.length || ids.some(id => !all.some(a => a.id === id))) throw Error(all.length ? ask : none);
    return ids;
  };
  const extra = picked.extra, result: Partial<Record<Target, WhatsappChoice>> = {};
  if (targets.includes('whatsapp_status')) result.whatsapp_status = { statusIds: choose(picked.statusIds ?? one(raw.statusInstanceId), instances, 'Escolha em qual WhatsApp publicar o Status.', 'Conecte um WhatsApp para publicar no Status.') };
  // Groups reach people: even a single one is chosen on purpose.
  if (targets.includes('whatsapp_groups')) result.whatsapp_groups = { targetIds: choose(picked.targetIds, groups, 'Escolha em quais grupos publicar.', 'Nenhum grupo foi encontrado nos números conectados.', false), ...(extra ? { extra } : {}) };
  if (targets.includes('whatsapp_channel')) {
    if (!channelAccepts(extra)) throw Error(channelExtraIssue);
    result.whatsapp_channel = { channelIds: choose(picked.channelIds ?? one(raw.channelId), channels, 'Escolha em qual canal do WhatsApp publicar.', 'Nenhum canal administrado por este WhatsApp foi encontrado.'), ...(extra ? { extra } : {}) };
  }
  return result;
}
export async function sameRequest(client: SupabaseClient, org: string, id: string, video: boolean): Promise<RepublishResult['state'] | null> {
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
