import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentReferences, type ConfirmedContentGroup } from './content-groups-model';
import { insightAuthorization } from './insights-storage';
import { readSocialInsights } from './insights';
import { listedFacebookPost } from './facebook-identity';

export async function readContentGroups(client: SupabaseClient, org: string): Promise<ConfirmedContentGroup[]> {
  const r = await client.from('social_content_groups').select('id,members').eq('organization_id', org).order('created_at').limit(1000);
  if (r.error) throw Error('O agrupamento ainda não está disponível. As publicações continuam separadas.');
  const groups: ConfirmedContentGroup[] = [];
  for (const g of r.data) groups.push({ id: g.id, members: parseContentReferences(g.members) });
  return groups;
}
export async function confirmContentGroup(client: SupabaseClient, org: string, user: string, input: unknown, edit?: {id:string;expected:unknown}) {
  if(edit&&!/^[a-f0-9-]{36}$/i.test(edit.id))throw Error('Grupo inválido. Atualize a lista.');
  const expected=edit?parseContentReferences(edit.expected):null;
  const verified = [];
  // The same Reel has two numbers: the group always keeps the one of the list.
  const members = await Promise.all(parseContentReferences(input).map(async m => m.network === 'facebook' && !m.id.includes('_') ? { ...m, id: await listedFacebookPost(client, org, m.accountId, m.id) ?? m.id } : m));
  for (const member of members) {
    const grant = await insightAuthorization(client, org, member.network);
    if (grant.account !== member.accountId) throw Error('A conta mudou. Atualize a lista.');
    // A server-recorded successful delivery proves identity even when video.list
    // or analytics is unavailable. External imports still require live ownership.
    const receipt = await client.from('social_deliveries').select('id')
      .eq('organization_id',org).eq('target',member.network).eq('provider_id',member.id)
      .eq('account_id',grant.account).eq('status','published').is('api_data_deleted_at',null).limit(1);
    // So does having come in the reading of this very account: asking the network again would only add a way to fail.
    const listed = receipt.error || !receipt.data?.length ? await client.from('social_remote_posts').select('external_id')
      .eq('organization_id',org).eq('network',member.network).eq('external_id',member.id).eq('account_id',grant.account).is('removed_at',null).limit(1) : null;
    if(listed && (listed.error || !listed.data?.length)){
      const insight = (await readSocialInsights(client, org, member.network, [member.id]))[member.id];
      if (!insight || insight.accountId !== grant.account || insight.unavailableReason || !Object.values(insight.values).some(v => typeof v === 'number')) throw Error('Não foi possível confirmar a publicação nesta conta. Confira as permissões de leitura.');
    }
    verified.push({ ...member, ...grant });
  }
  const r = edit ? await client.rpc('replace_social_content_group',{p_org:org,p_user:user,p_group:edit.id,p_expected:expected,p_members:verified}) : await client.rpc('confirm_social_content_group', { p_org: org, p_user: user, p_members: verified });
  if (r.error) throw Error('Não foi possível salvar: o grupo ou a conexão mudou, ou uma publicação já pertence a outro grupo. O grupo anterior foi preservado. Atualize a lista.');
  return r.data as string;
}

/** Several groups of one go. Each one is checked by itself: one that cannot be saved never stops the others. */
export async function confirmManyGroups(client: SupabaseClient, org: string, user: string, items: { members: unknown; edit?: { id: string; expected: unknown } }[]) {
  let saved = 0, failed = 0;
  for (const item of items) {
    try { await confirmContentGroup(client, org, user, item.members, item.edit); saved++; } catch { failed++; }
  }
  return { saved, failed };
}
