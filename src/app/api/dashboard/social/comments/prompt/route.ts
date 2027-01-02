import { NextResponse, type NextRequest } from 'next/server';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { socialAccess } from '@/lib/social/access';
import { commentPromptView, tryCommentPrompt } from '@/lib/social/comment-prompt-view';
import { saveCommentPrompt } from '@/lib/social/comment-rules';
import { allCommentNetworks } from '@/lib/social/comments-model';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';

const fresh = { headers: { 'Cache-Control': 'private, no-store' } }, limit = 40000;
/** The prompt an agent follows when it answers comments, with the link of each network. */
export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams, shell = query.get('shell');
    if (shell !== 'admin' && shell !== 'client') throw Error('Painel inválido.');
    const a = await socialAccess(shell, query.get('companyId'));
    await assertOrganicPublishingAccess(a.client, a.organizationId);
    return NextResponse.json(await commentPromptView(a.client, a.organizationId, a.company.slug ?? null, a.canManage, shell === 'admin', query.get('agentId')), fresh);
  } catch (error) { return socialFailure(error); }
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'social-comment-prompt', maxPayloadBytes: limit, rateLimit: { limit: 15, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    if (!request.body) throw Error('Informe a ação.');
    const body = JSON.parse((await boundedBytes(request.body, limit)).toString());
    if (body.shell !== 'admin' && body.shell !== 'client') throw Error('Painel inválido.');
    const a = await socialAccess(body.shell, body.companyId, true);
    await assertOrganicPublishingAccess(a.client, a.organizationId);
    if (body.action === 'save') await saveCommentPrompt(a.client, a.organizationId, body.agentId, body.config);
    else if (body.action === 'test') {
      const network = allCommentNetworks.find(n => n === body.network); if (!network) throw Error('Rede inválida.');
      return NextResponse.json(await tryCommentPrompt(a.client, a.organizationId, { agentId: body.agentId, network, comment: body.comment, config: body.config }), fresh);
    } else throw Error('Ação inválida.');
    return NextResponse.json(await commentPromptView(a.client, a.organizationId, a.company.slug ?? null, a.canManage, body.shell === 'admin', body.agentId), fresh);
  } catch (error) { return socialFailure(error); }
}
