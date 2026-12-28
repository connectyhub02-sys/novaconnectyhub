import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { facebookNumbers } from './content-groups-model';

/** Facebook answers a video with the number of the video, but lists it by the number of the post, which has the Page in front.
 * Null while the Page was not read yet. */
export async function listedFacebookPost(client: SupabaseClient, org: string, accountId: string, id: string): Promise<string | null> {
  const found = await client.from('social_remote_posts').select('external_id,permalink').eq('organization_id', org).eq('network', 'facebook').eq('account_id', accountId).like('permalink', `%${id}%`).limit(5);
  return found.error ? null : found.data.find(r => String(r.external_id).includes('_') && facebookNumbers(r.permalink).includes(id))?.external_id ?? null;
}
