import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { approveSocialPost, reviewSocialDestinations, saveSocialDraft } from './publishing';
import type { ContentReference } from './content-groups-model';
import type { SocialShell } from './policy';
import type { Target } from './publishing-policy';
import type { WhatsappChoice } from './whatsapp-extra';

/** Files already in the company's library, in the order they were asked. */
export async function libraryIds(client: SupabaseClient, org: string, urls: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const url of urls.slice(0, 10)) {
    const row = await client.from('content_pipeline_items').select('id').eq('organization_id', org).eq('scope', 'organization').eq('content_type', 'meta_organic_media').contains('metadata', { storage_url: url }).limit(1).maybeSingle();
    if (row.error || !row.data) throw Error('Arquivo não encontrado na biblioteca. Envie de novo.');
    ids.push(row.data.id as string);
  }
  return ids;
}
/**
 * A publication only for WhatsApp: photos, a video or just text, with buttons, a list or a poll, to as many numbers as
 * chosen. It uses the queue of every publication, so it can be scheduled, stays in the history and has numbers.
 */
export async function publishWhatsappPost(client: SupabaseClient, org: string, user: string, shell: SocialShell, input: {
  mediaIds: string[]; text: string; title?: string; choice: WhatsappChoice; when: string | null; timezone?: string; origin?: ContentReference[]; id?: string;
}) {
  const { choice } = input, targets: Target[] = [...(choice.statusIds?.length ? ['whatsapp_status' as const] : []), ...(choice.targetIds?.length ? ['whatsapp_groups' as const] : []), ...(choice.channelIds?.length ? ['whatsapp_channel' as const] : [])];
  if (!targets.length) throw Error('Escolha onde publicar: Status, grupos ou canais.');
  if (input.id) {
    // The same request, arriving twice: the first one is taking care of it.
    const before = await client.from('social_posts').select('id').eq('organization_id', org).eq('id', input.id).neq('state', 'draft').maybeSingle();
    if (before.data) return { id: input.id, places: 0 };
  }
  const extra = choice.extra, name = input.title?.trim() || input.text.trim().split('\n')[0] || (extra?.kind === 'poll' ? extra.question : extra?.kind === 'list' ? extra.open : '') || 'Publicação no WhatsApp';
  const post = await saveSocialDraft(client, org, user, { mediaId: input.mediaIds[0] ?? '', title: name.replace(/[<>]/g, '').slice(0, 100) || 'Publicação no WhatsApp', caption: input.text, targets, timezone: input.timezone ?? 'America/Sao_Paulo',
    whatsapp: { ...choice, gallery: input.mediaIds.slice(1) }, ...(input.origin?.length ? { origin: input.origin } : {}) }, undefined, undefined, shell, input.id);
  try {
    const accounts = await reviewSocialDestinations(client, org, post.id, shell);
    await approveSocialPost(client, org, user, post.id, post.revision, input.when, accounts, shell);
    return { id: post.id as string, places: accounts.length };
  } catch (error) {
    // It never left the panel, and this kind of draft has no screen to be finished in.
    await client.rpc('archive_social_draft', { p_org: org, p_id: post.id, p_actor: user }).then(() => undefined, () => undefined);
    throw error;
  }
}
