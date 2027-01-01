import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { contentReferenceKey as key, parseContentOrigin, type ContentReference } from './content-groups-model';
import { validSocialId } from './insights-model';
import { confirmContentGroup, readContentGroups } from './content-groups';
import { socialNetworkVisible } from './policy';
import { listedFacebookPost } from './facebook-identity';

export type Republished = { organizationId: string; userId: string | null; origin: unknown; published: ContentReference };
const networks = ['facebook', 'instagram', 'youtube', 'tiktok', 'threads', 'x', 'linkedin'], HOUR = 3_600_000, DAY = 24 * HOUR;

/**
 * Facebook answers a video with the number of the video, but lists it by the number of the post, which has the Page in front.
 * The post is only known after the Page is read: until then this is null and the copy waits.
 */
async function listedReference(client: SupabaseClient, org: string, p: ContentReference): Promise<ContentReference | null> {
  if (p.network !== 'facebook' || p.id.includes('_')) return p;
  const post = await listedFacebookPost(client, org, p.accountId, p.id);
  if (!post) return null;
  // From here on the delivery and the post of the list are the same publication, with the same numbers.
  const saved = await client.from('social_deliveries').update({ provider_id: post }).eq('organization_id', org).eq('target', 'facebook').eq('account_id', p.accountId).eq('provider_id', p.id);
  return saved.error ? null : { ...p, id: post };
}

/**
 * A content reused on another network joins the group of the posts it came from, or starts one with them.
 * Only adds: a group that already has this network, and every other group, stay as they are.
 */
export async function joinOriginGroup(client: SupabaseClient, input: Republished) {
  const { organizationId: org, userId } = input;
  // Another copy may enter the same group, or a connection be renewed, at this very moment: read again and repeat.
  for (let attempt = 1; ; attempt++) {
    try {
      if (!userId || !validSocialId(input.published.network, input.published.id)) return false;
      const published = await listedReference(client, org, input.published);
      if (!published) return false;
      const origin = parseContentOrigin(input.origin), from = new Set(origin.map(key));
      const groups = (await readContentGroups(client, org)).filter(g => g.members.some(m => from.has(key(m))));
      if (groups.length > 1) return false;
      // A network that left the platform cannot be confirmed any more: the copy joins what is still here.
      const members = groups[0]?.members ?? origin.filter(m => socialNetworkVisible(m.network));
      if (!members.length) return false;
      if (members.some(m => m.network === published.network)) return false;
      await confirmContentGroup(client, org, userId, [...members, published], groups[0] ? { id: groups[0].id, expected: groups[0].members } : undefined);
      return true;
    } catch {
      if (attempt < 3) continue;
      // The post is live either way; the next reading of the networks tries again.
      console.warn('Republished post was not grouped with its origin.');
      return false;
    }
  }
}

/** A group saved with the number of the video receives the number of the post, so it never loses the member. */
async function repairFacebookMembers(client: SupabaseClient, org: string, groups: Awaited<ReturnType<typeof readContentGroups>>) {
  for (const g of groups) {
    const fb = g.members.find(m => m.network === 'facebook' && !m.id.includes('_'));
    const id = fb && await listedFacebookPost(client, org, fb.accountId, fb.id);
    if (!id) continue;
    const owner = await client.from('social_content_groups').select('created_by').eq('organization_id', org).eq('id', g.id).maybeSingle();
    if (!owner.data?.created_by) continue;
    const members = g.members.map(m => m === fb ? { ...m, id } : m);
    try { await confirmContentGroup(client, org, owner.data.created_by, members, { id: g.id, expected: g.members }); g.members = members; }
    catch { /* somebody changed it now: the next reading looks again */ }
  }
}

/** Puts in its group every republished post that stayed out of it. Runs after each reading of the networks. */
export async function joinPendingOrigins(client: SupabaseClient, org: string, now = Date.now()) {
  const [sent, groups] = await Promise.all([
    client.from('social_deliveries').select('target,provider_id,account_id,updated_at,social_posts!inner(draft,created_by)').eq('organization_id', org).eq('status', 'published').in('target', networks)
      .not('provider_id', 'is', null).is('api_data_deleted_at', null).not('social_posts.draft->origin', 'is', null).gte('updated_at', new Date(now - 30 * DAY).toISOString()).order('updated_at').limit(500),
    readContentGroups(client, org)]);
  if (sent.error) throw Error('Não foi possível conferir as republicações.');
  await repairFacebookMembers(client, org, groups);
  const grouped = new Set(groups.flatMap(g => g.members.map(key)));
  let joined = 0, waiting = false;
  for (const d of sent.data as unknown as { target: ContentReference['network']; provider_id: string; account_id: string; updated_at: string; social_posts: { draft: { origin?: unknown[] }; created_by: string | null } }[]) {
    const published = { network: d.target, id: d.provider_id, accountId: d.account_id };
    if (!d.social_posts.draft.origin?.length || grouped.has(key(published))) continue;
    if (await joinOriginGroup(client, { organizationId: org, userId: d.social_posts.created_by, origin: d.social_posts.draft.origin, published })) joined++;
    else if (d.target === 'facebook' && !d.provider_id.includes('_') && now - Date.parse(d.updated_at) < HOUR) waiting = true;
  }
  return { joined, waiting };
}
/** Companies that republished in the last hour, so a copy does not wait for the daily reading. */
export async function recentlyRepublished(client: SupabaseClient, now = Date.now()) {
  const found = await client.from('social_deliveries').select('organization_id,social_posts!inner(id)').eq('status', 'published').in('target', networks).not('social_posts.draft->origin', 'is', null).gte('updated_at', new Date(now - HOUR).toISOString()).limit(500);
  return found.error ? [] : [...new Set(found.data.map(d => d.organization_id as string))];
}
