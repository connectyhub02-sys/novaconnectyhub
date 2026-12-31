import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadAgentChannelAvailability } from '@/lib/agents/channel-availability-server';
import { commentAgents } from './comment-agent';
import { assertRuleReady, saveCommentRule } from './comment-rules';
import { allCommentNetworks, isMetaCommentNetwork, type AnyCommentNetwork, type CommentsOff } from './comments-model';
import { listedFacebookPost } from './facebook-identity';
import { automationPlaces, commentPlaces, postRule, type PostComments, type PostCommentsAutomation } from './post-comments-model';

/** What the owner chose for the comments of one publication. The network's number only exists after it is published. */
type Row = { id: string; organization_id: string; network: AnyCommentNetwork; publication_id: string | null; post_id: string | null; other_id: string | null; account_id: string | null; title: string; mode: 'off' | 'automation'; settings: PostCommentsAutomation; created_at: string };
const table = 'social_post_comments', stamp = () => new Date().toISOString(), DAY = 86400000;
const text = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível aplicar.').slice(0, 280);

export async function postsWithCommentsOff(client: SupabaseClient, org: string, network: AnyCommentNetwork) {
  const found = await client.from(table).select('post_id').eq('organization_id', org).eq('network', network).eq('mode', 'off').not('post_id', 'is', null).limit(1000);
  if (found.error) throw Error('Não foi possível conferir as publicações sem resposta automática.');
  return new Set((found.data as { post_id: string }[]).map(r => r.post_id));
}
/** Before anything is published: a choice that cannot work stops here, with the reason. */
export async function keepPostComments(client: SupabaseClient, org: string, publicationId: string, title: string, targets: readonly string[], choice?: PostComments) {
  const places: readonly AnyCommentNetwork[] = !choice ? [] : choice.mode === 'off' ? commentPlaces(targets) : automationPlaces(targets);
  if (choice?.mode === 'automation' && places.length) {
    const agent = (await commentAgents(client, org)).find(a => a.id === choice.agentId);
    if (!agent) throw Error('O agente escolhido para os comentários está pausado ou não existe mais.');
    const availability = await loadAgentChannelAvailability(client, org);
    for (const n of automationPlaces(targets)) assertRuleReady(postRule(choice, n, 'x', 'x', []), availability, agent);
  }
  const cleared = await client.from(table).delete().eq('organization_id', org).eq('publication_id', publicationId).is('applied_at', null);
  if (cleared.error) throw Error('Não foi possível guardar a escolha dos comentários.');
  if (!choice || !places.length) return;
  const { mode, ...settings } = choice;
  const saved = await client.from(table).upsert(places.map(network => ({ organization_id: org, network, publication_id: publicationId, title: title.slice(0, 300), mode, settings })), { onConflict: 'organization_id,network,publication_id' });
  if (saved.error) throw Error('Não foi possível guardar a escolha dos comentários.');
}
async function publishedAs(client: SupabaseClient, row: Row): Promise<{ id: string; accountId: string } | null> {
  const sent = await client.from('social_deliveries').select('provider_id,account_id').eq('organization_id', row.organization_id).eq('post_id', row.publication_id!).eq('target', row.network).eq('status', 'published').limit(1).maybeSingle();
  if (sent.error) throw Error('Não foi possível conferir a publicação.');
  if (sent.data?.provider_id) return { id: String(sent.data.provider_id), accountId: String(sent.data.account_id) };
  if (!isMetaCommentNetwork(row.network)) return null;
  const photo = await client.from('content_pipeline_items').select('metadata').eq('organization_id', row.organization_id).eq('id', row.publication_id!).maybeSingle();
  if (photo.error) throw Error('Não foi possível conferir a publicação.');
  const done = (photo.data?.metadata?.deliveries as { surface: string; phase: string; id?: string; accountId: string }[] | undefined)?.find(d => d.surface === (row.network === 'facebook' ? 'facebook_page' : 'instagram_feed') && d.phase === 'published');
  return done?.id ? { id: done.id, accountId: done.accountId } : null;
}
const apply = async (client: SupabaseClient, row: Row, ids: string[]) => {
  if (row.mode === 'automation' && isMetaCommentNetwork(row.network)) await saveCommentRule(client, row.organization_id, row.settings.agentId, postRule(row.settings, row.network, `post-${row.id}`, row.title, ids));
};
/** Every minute, after the publications: links each choice to the post that the network accepted. */
export async function applyPostComments(client: SupabaseClient) {
  const waiting = await client.from(table).select('*').is('applied_at', null).order('checked_at', { ascending: true, nullsFirst: true }).limit(50);
  if (waiting.error) throw Error('Não foi possível consultar as escolhas de comentários.');
  let applied = 0;
  const mark = (row: Row, values: Record<string, unknown>) => client.from(table).update({ checked_at: stamp(), ...values }).eq('id', row.id);
  for (const row of waiting.data as Row[]) try {
    const post = await publishedAs(client, row);
    // Scheduling goes up to 28 days ahead: after that nothing will come.
    if (!post) { if (Date.parse(row.created_at) < Date.now() - 40 * DAY) await client.from(table).delete().eq('id', row.id); else await mark(row, {}); continue; }
    const other = row.network === 'facebook' && !post.id.includes('_') ? await listedFacebookPost(client, row.organization_id, post.accountId, post.id) : null;
    await apply(client, row, [post.id, ...(other ? [other] : [])]);
    const saved = await mark(row, { post_id: post.id, other_id: other, account_id: post.accountId, applied_at: stamp(), error: null });
    if (saved.error) throw Error('Não foi possível guardar a escolha desta publicação.');
    applied++;
  } catch (error) { await mark(row, { error: text(error) }); }
  // The Page lists a video by another number, known only after its next reading.
  const videos = await client.from(table).select('*').eq('network', 'facebook').is('other_id', null).not('applied_at', 'is', null).not('publication_id', 'is', null).gte('created_at', new Date(Date.now() - 40 * DAY).toISOString()).gte('applied_at', new Date(Date.now() - 3 * DAY).toISOString()).limit(50);
  for (const row of (videos.data ?? []) as Row[]) if (row.post_id && row.account_id && !row.post_id.includes('_')) try {
    const other = await listedFacebookPost(client, row.organization_id, row.account_id, row.post_id);
    if (other) { await apply(client, row, [row.post_id, other]); await mark(row, { other_id: other }); }
  } catch { /* the first number keeps working */ }
  return { applied };
}
/** Turned off or back on after it was published, from the comments screen. */
export async function setPostComments(client: SupabaseClient, org: string, network: unknown, postId: unknown, title: unknown, off: boolean) {
  if (!allCommentNetworks.some(n => n === network) || typeof postId !== 'string' || !postId || postId.length > 200) throw Error('Publicação inválida.');
  const done = off ? await client.from(table).upsert({ organization_id: org, network, post_id: postId, title: typeof title === 'string' ? title.slice(0, 300) : '', mode: 'off', settings: {}, applied_at: stamp(), error: null }, { onConflict: 'organization_id,network,post_id' })
    : await client.from(table).delete().eq('organization_id', org).eq('network', network as string).eq('post_id', postId).eq('mode', 'off');
  if (done.error) throw Error('Não foi possível salvar.');
}
export async function postCommentsView(client: SupabaseClient, org: string): Promise<{ off: CommentsOff[]; problems: string[] }> {
  const found = await client.from(table).select('network,post_id,title,mode,applied_at,error').eq('organization_id', org).order('created_at', { ascending: false }).limit(300);
  if (found.error) throw Error('Não foi possível consultar as escolhas de comentários.');
  const rows = found.data as (Pick<Row, 'network' | 'post_id' | 'title' | 'mode'> & { applied_at: string | null; error: string | null })[];
  return { off: rows.filter(r => r.mode === 'off' && r.post_id).map(r => ({ network: r.network, postId: r.post_id!, title: r.title })), problems: [...new Set(rows.filter(r => !r.applied_at && r.error).map(r => `${r.title || 'Publicação'}: ${r.error}`))] };
}
