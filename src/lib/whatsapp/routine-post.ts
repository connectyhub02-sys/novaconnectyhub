import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { managedMetaCompany } from '@/lib/client-os/companies';
import { uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import { scheduleProductStory } from '@/lib/social/routine-stories';
import { queueWhatsappStatusBroadcast, queueWhatsappTargetPollCampaign, queueWhatsappTargetTextCampaign, type WhatsappOperationalContext } from './channel-operations';
import type { RoutinePost } from './routine-post-model';

/** The library cleans files after a while. A routine keeps its own copy, always from the company's library. */
export async function keepRoutineMedia(client: SupabaseClient, org: string, user: string, post: RoutinePost, before?: RoutinePost | null): Promise<RoutinePost> {
  const { mediaId, mediaUrl, mediaKind, ...rest } = post;
  if (!mediaId && !mediaUrl) return rest;
  if (mediaUrl && mediaUrl === before?.mediaUrl) return { ...rest, mediaUrl, mediaKind: before.mediaKind ?? mediaKind };
  const base = client.from('content_pipeline_items').select('metadata').eq('organization_id', org).eq('content_type', 'meta_organic_media');
  const row = await (mediaId ? base.eq('id', mediaId) : base.contains('metadata', { storage_url: mediaUrl })).limit(1).maybeSingle();
  const url = (row.data?.metadata as Record<string, unknown> | null)?.storage_url;
  if (row.error || typeof url !== 'string' || !/^https:\/\//.test(url)) throw Error('O arquivo desta postagem não está mais na biblioteca. Escolha outra postagem ou use só o texto.');
  const file = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(120000) }).catch(() => null);
  const type = file?.headers.get('content-type')?.split(';')[0] ?? '', max = 100 * 1024 * 1024;
  if (!file?.ok || !/^(image\/(jpeg|png|webp)|video\/mp4)$/.test(type) || Number(file.headers.get('content-length') ?? 0) > max) throw Error('Não foi possível guardar o arquivo desta postagem para a rotina.');
  const bytes = new Uint8Array(await file.arrayBuffer()), video = type === 'video/mp4';
  const saved = await uploadClientMetaOrganicMedia({ client, organizationId: org, userId: user, resolvePublishingCompany: ({ companyId, client: c }) => managedMetaCompany(c ?? client, companyId, true), fileName: video ? 'rotina.mp4' : 'rotina.jpg', contentType: type, bytes, keepFile: true });
  return { ...rest, mediaUrl: saved.storageUrl, mediaKind: video ? 'video' : 'image' };
}

type Routine = { name: string; organization_id: string; updated_by?: string | null; post_status: boolean; target_ids: string[]; status_color: number | null; instagram_story?: boolean; facebook_story?: boolean; source_post?: RoutinePost | null };
/** The same post at each time, in every place of the routine. `ids` receives each item as soon as it exists; one place refusing never takes the others down. */
export async function planRoutinePost(client: SupabaseClient, context: WhatsappOperationalContext, routine: Routine, slots: string[], recipients: string[] | null, ids: string[]): Promise<string | null> {
  const post = routine.source_post!, problems: string[] = [];
  const found = routine.target_ids.length ? await client.from('whatsapp_channel_targets').select('id,target_type').eq('organization_id', routine.organization_id).in('id', routine.target_ids) : { data: [], error: null };
  if (found.error) throw Error('Não foi possível consultar os grupos da rotina.');
  const groups = (found.data ?? []).filter(t => t.target_type === 'group').map(t => t.id as string), channels = (found.data ?? []).filter(t => t.target_type !== 'group').map(t => t.id as string);
  const media = post.mediaUrl ? { mediaUrl: post.mediaUrl, mediaKind: post.mediaKind ?? 'image' } : {}, linked = post.button?.url ? `${post.text}\n\n${post.button.url}` : post.text;
  const attempt = async (where: string, run: () => Promise<{ id: string }>) => { try { ids.push((await run()).id); } catch (error) { problems.push(`${where}: ${error instanceof Error ? error.message.slice(0, 160) : 'não foi possível agendar'}`); } };
  for (const when of slots) {
    const title = routine.name, after = new Date(Date.parse(when) + 60_000).toISOString();
    if (groups.length && post.text) await attempt('Grupos', () => queueWhatsappTargetTextCampaign(client, context, { title, text: post.text, targetIds: groups, scheduledFor: when, ...media, ...(post.button ? { interactiveMode: 'button', buttonLabel: post.button.label, buttonUrl: post.button.url } : {}) }));
    if (groups.length && post.poll) await attempt('Pesquisa', () => queueWhatsappTargetPollCampaign(client, context, { title, question: post.poll!.question, choices: post.poll!.options, selectableCount: post.poll!.many ? post.poll!.options.length : 1, targetIds: groups, scheduledFor: post.text ? after : when }));
    // Channels and Status take no button: the address goes in the text of the channel.
    if (channels.length && post.text) await attempt('Canais', () => queueWhatsappTargetTextCampaign(client, context, { title, text: linked, targetIds: channels, scheduledFor: when, ...media }));
    if (routine.post_status && post.text && (!recipients || recipients.length)) await attempt('Status', () => queueWhatsappStatusBroadcast(client, context, { text: post.text, scheduledFor: when, backgroundColor: routine.status_color ?? 13, ...(post.mediaUrl ? { mediaUrl: post.mediaUrl, statusType: post.mediaKind ?? 'image', mediaCaption: post.text } : { statusType: 'text' }), ...(recipients ? { recipients } : {}) }));
    if (routine.instagram_story || routine.facebook_story) {
      if (!post.mediaUrl || post.mediaKind === 'video') problems.push('Stories: esta rotina precisa de uma foto.');
      else try { await scheduleProductStory(client, { organizationId: routine.organization_id, userId: routine.updated_by ?? 'system:routine', product: { id: 'post', title, metadata: { media: [{ kind: 'image', storageUrl: post.mediaUrl }] } }, words: { title: post.text.split('\n')[0].slice(0, 70), text: '' }, when, places: { instagram: Boolean(routine.instagram_story), facebook: Boolean(routine.facebook_story) } }, ids); }
      catch (error) { problems.push(`Stories: ${error instanceof Error ? error.message.slice(0, 160) : 'não foi possível agendar'}`); }
    }
  }
  if (!ids.length) throw Error(problems[0] ?? 'Esta postagem não cabe em nenhum dos lugares escolhidos.');
  return problems.length ? [...new Set(problems)].join(' ').slice(0, 280) : null;
}
