import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentReferences, type ConfirmedContentGroup } from './content-groups-model';
import { insightAuthorization } from './insights-storage';
import { readSocialInsights } from './insights';

export async function readContentGroups(client: SupabaseClient, org: string): Promise<ConfirmedContentGroup[]> {
  const r = await client.from('social_content_groups').select('id,members').eq('organization_id', org).order('created_at').limit(1000);
  if (r.error) throw Error('O agrupamento ainda não está disponível. As publicações continuam separadas.');
  const groups: ConfirmedContentGroup[] = [];
  for (const g of r.data) groups.push({ id: g.id, members: parseContentReferences(g.members) });
  return groups;
}
export async function confirmContentGroup(client: SupabaseClient, org: string, user: string, input: unknown) {
  const members = parseContentReferences(input), verified = [];
  for (const member of members) {
    const grant = await insightAuthorization(client, org, member.network);
    if (grant.account !== member.accountId) throw Error('A conta mudou. Atualize a lista.');
    // Live ownership validation; never trust UI-provided profile IDs or cached captions.
    const insight = (await readSocialInsights(client, org, member.network, [member.id]))[member.id];
    if (!insight || insight.accountId !== grant.account || insight.unavailableReason || !Object.values(insight.values).some(v => typeof v === 'number')) throw Error('Não foi possível confirmar a publicação nesta conta. Confira as permissões de leitura.');
    verified.push({ ...member, ...grant });
  }
  const r = await client.rpc('confirm_social_content_group', { p_org: org, p_user: user, p_members: verified });
  if (r.error) throw Error('Não foi possível agrupar: a conexão mudou ou uma publicação já pertence a outro grupo. Atualize a lista.');
  return r.data as string;
}
