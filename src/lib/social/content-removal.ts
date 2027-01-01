import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { graphId, inboxGraph, loadInboxContext } from '@/lib/meta/inbox-content';
import { contentReferenceKey, type ContentReference } from './content-groups-model';
import { linkedinHeaders } from './extended-providers';
import { insightAuthorization } from './insights-storage';
import { validSocialId } from './insights-model';
import { isSocialProvider } from './policy';
import type { Target } from './publishing-policy';
import { socialToken } from './publishers';
import { removableNetworks, type RemovalAbility, type RemovalResult } from './content-removal-model';

const scopeOf: Partial<Record<Target, string>> = {
  facebook: 'pages_manage_posts', instagram: 'instagram_manage_contents', threads: 'threads_delete',
  youtube: 'https://www.googleapis.com/auth/youtube.force-ssl', linkedin: 'w_organization_social',
};
class Refused extends Error {}

/** Which networks accept the deletion with the authorization this company has today. Asks nothing about any post. */
export async function removalAbilities(client: SupabaseClient, org: string, networks: readonly Target[]): Promise<RemovalAbility[]> {
  return Promise.all([...new Set(networks)].map(async (network): Promise<RemovalAbility> => {
    const scope = scopeOf[network];
    if (!scope) return { network, can: false, reason: 'unsupported' };
    try {
      const granted = isSocialProvider(network) ? (await socialToken(client, org, network)).scopes : (await loadInboxContext(client, org)).scopes ?? [];
      return granted.includes(scope) ? { network, can: true } : { network, can: false, reason: 'permission' };
    } catch { return { network, can: false, reason: 'connection' }; }
  }));
}

async function erase(client: SupabaseClient, org: string, post: ContentReference) {
  if (post.network === 'facebook' || post.network === 'instagram') {
    const ctx = await loadInboxContext(client, org);
    if (!graphId(post.id) || (post.network === 'facebook' && !post.id.startsWith(`${post.accountId}_`))) throw new Refused('Identificador inválido.');
    // Instagram asks for the authorization of the person, and Facebook for the one of the Page.
    await inboxGraph(post.network === 'instagram' ? { ...ctx, pageToken: ctx.token || ctx.pageToken } : ctx, post.network, post.id, {}, 'DELETE');
    return;
  }
  if (!isSocialProvider(post.network)) throw new Refused('Rede sem exclusão.');
  const { token, accountId } = await socialToken(client, org, post.network);
  if (accountId !== post.accountId) throw new Refused('A conta mudou.');
  const url = post.network === 'youtube' ? `https://www.googleapis.com/youtube/v3/videos?id=${encodeURIComponent(post.id)}`
    : post.network === 'threads' ? `https://graph.threads.com/v1.0/${encodeURIComponent(post.id)}`
    : post.network === 'linkedin' ? `https://api.linkedin.com/rest/posts/${encodeURIComponent(post.id)}` : null;
  if (!url) throw new Refused('Rede sem exclusão.');
  const response = await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${token}`, ...(post.network === 'linkedin' ? { ...linkedinHeaders(), 'X-RestLi-Method': 'DELETE' } : {}) }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  // Not found is what we wanted: somebody deleted it before.
  if (!response.ok && response.status !== 404) throw new Refused(`HTTP ${response.status}`);
}

/**
 * Deletes for good, on the network, the posts the person marked. Only what the panel read from the connected account itself.
 * Each network answers by itself, and what was deleted leaves the list at once.
 */
export async function removeFromNetworks(client: SupabaseClient, org: string, user: string, posts: ContentReference[]): Promise<RemovalResult[]> {
  const abilities = new Map((await removalAbilities(client, org, posts.map(p => p.network))).map(a => [a.network, a]));
  const results: RemovalResult[] = [];
  for (const post of posts) {
    const key = contentReferenceKey(post), failed = (message: string) => results.push({ key, network: post.network, removed: false, message });
    if (!removableNetworks.includes(post.network) || !abilities.get(post.network)?.can) { failed('Esta rede ainda não aceita a exclusão pelo painel.'); continue; }
    const mine = { organization_id: org, network: post.network, account_id: post.accountId, external_id: post.id };
    try {
      if (!validSocialId(post.network, post.id) || (await insightAuthorization(client, org, post.network)).account !== post.accountId) { failed('A conta conectada mudou. Atualize a lista.'); continue; }
      const own = await client.from('social_remote_posts').select('external_id').match(mine).is('removed_at', null).limit(1);
      if (own.error || !own.data?.length) { failed('Não encontrei esta publicação na conta. Clique em Sincronizar e tente de novo.'); continue; }
      await erase(client, org, post);
    } catch (error) {
      console.warn('A network refused to delete a post.', post.network, error instanceof Refused ? error.message : 'provider');
      failed('A rede não apagou. Abra a publicação e apague por lá.');
      continue;
    }
    await client.from('social_remote_posts').update({ removed_at: new Date().toISOString() }).match(mine);
    await client.from('maintenance_audit_logs').insert({ actor_id: user, event_type: 'social.post.deleted', target_table: 'social_remote_posts', target_id: null, metadata: { organizationId: org, network: post.network, postId: post.id } });
    results.push({ key, network: post.network, removed: true });
  }
  return results;
}
