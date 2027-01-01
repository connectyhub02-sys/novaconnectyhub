import { NextResponse, type NextRequest } from 'next/server';
import { readMetaReviewAccess } from '@/lib/auth/meta-review-access';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { socialAccess } from '@/lib/social/access';
import { contentReferenceKey, parseContentOrigin, type ContentReference } from '@/lib/social/content-groups-model';
import { removalAbilities, removeFromNetworks } from '@/lib/social/content-removal';
import { maxRemovals } from '@/lib/social/content-removal-model';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';
import { socialNetworkVisible } from '@/lib/social/policy';

const headers = { 'Cache-Control': 'private, no-store' };
/** check: what each network allows today. delete: erases for good, on the networks, the posts marked and confirmed by the person. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'social-remove', maxPayloadBytes: 8000, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    const body = JSON.parse((await boundedBytes(request.body!, 8000)).toString()) as { shell?: string; companyId?: string; action?: string; posts?: unknown; confirmed?: unknown };
    if (body.shell !== 'client' && body.shell !== 'admin') throw Error('Painel inválido.');
    const a = await socialAccess(body.shell, body.companyId ?? null, true);
    await assertOrganicPublishingAccess(a.client, a.organizationId);
    if (readMetaReviewAccess(a.workspace.user)) throw Error('A conta de avaliação não apaga publicações.');
    if (!Array.isArray(body.posts) || !body.posts.length || body.posts.length > maxRemovals) throw Error('Escolha de uma a sete publicações.');
    // One by one: two copies on the same network are exactly what is deleted here.
    const posts: ContentReference[] = [...new Map(body.posts.map(p => parseContentOrigin([p])[0]).map(p => [contentReferenceKey(p), p])).values()];
    if (!posts.every(p => socialNetworkVisible(p.network))) throw Error('Rede indisponível neste painel.');
    if (body.action === 'check') return NextResponse.json({ abilities: await removalAbilities(a.client, a.organizationId, posts.map(p => p.network)) }, { headers });
    if (body.action !== 'delete' || body.confirmed !== true) throw Error('Confirme a exclusão.');
    return NextResponse.json({ results: await removeFromNetworks(a.client, a.organizationId, a.workspace.user.id, posts) }, { headers });
  } catch (error) { return socialFailure(error); }
}
