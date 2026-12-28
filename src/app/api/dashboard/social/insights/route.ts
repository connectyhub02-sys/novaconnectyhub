import { NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { cachedSocialInsights } from '@/lib/social/insights-storage';
import { type Target } from '@/lib/social/publishing-policy';
import { validSocialId } from '@/lib/social/insights-model';

const insightNetworks: readonly Target[] = ['facebook', 'instagram', 'youtube', 'tiktok','threads','x','linkedin'];

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams, shell = q.get('shell'), network = q.get('network') as Target;
    if (shell !== 'admin' && shell !== 'client') throw Error('Painel inválido.');
    if (!insightNetworks.includes(network)) throw Error('Rede inválida.');
    const ids = [...new Set((q.get('ids') ?? '').split(','))];
    const detailed = q.get('detail') === '1';
    if (!ids.length || ids.length > (detailed ? 4 : 20) || ids.some(id => !validSocialId(network, id))) throw Error('Identificadores de publicação inválidos.');
    const access = await socialAccess(shell, q.get('companyId'), false, network);
    await assertOrganicPublishingAccess(access.client, access.organizationId);
    const insights = await cachedSocialInsights(access.client, access.organizationId, network, ids, detailed, q.get('fresh') === '1');
    return NextResponse.json({ insights }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) { return socialFailure(error); }
}
