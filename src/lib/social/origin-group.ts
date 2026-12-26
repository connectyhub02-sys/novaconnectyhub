import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { contentReferenceKey as key, parseContentOrigin, type ContentReference } from './content-groups-model';
import { validSocialId } from './insights-model';
import { confirmContentGroup, readContentGroups } from './content-groups';

export type Republished = { organizationId: string; userId: string | null; origin: unknown; published: ContentReference };

/**
 * A content reused on another network joins the group of the posts it came from, or starts one with them.
 * Only adds: a group that already has this network, and every other group, stay as they are.
 */
export async function joinOriginGroup(client: SupabaseClient, input: Republished) {
  try {
    const { organizationId: org, userId, published } = input;
    if (!userId || !validSocialId(published.network, published.id)) return false;
    const origin = parseContentOrigin(input.origin), from = new Set(origin.map(key));
    const groups = (await readContentGroups(client, org)).filter(g => g.members.some(m => from.has(key(m))));
    if (groups.length > 1) return false;
    const members = groups[0]?.members ?? origin;
    if (members.some(m => m.network === published.network)) return false;
    await confirmContentGroup(client, org, userId, [...members, published], groups[0] ? { id: groups[0].id, expected: groups[0].members } : undefined);
    return true;
  } catch {
    // The post is live either way; the owner can still group it by hand.
    console.warn('Republished post was not grouped with its origin.');
    return false;
  }
}
