import { NextResponse, type NextRequest } from 'next/server';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { socialAccess } from '@/lib/social/access';
import { commentsOverview, replyAsPerson, saveCommentSettings, setCommentAside, suggestReply, syncComments } from '@/lib/social/comments';
import { isCommentNetwork } from '@/lib/social/comments-model';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';

const fresh = { headers: { 'Cache-Control': 'private, no-store' } };
/** Comments kept from YouTube and Threads. Opening it asks nothing to the networks. */
export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams, shell = query.get('shell');
    if (shell !== 'admin' && shell !== 'client') throw Error('Painel inválido.');
    const a = await socialAccess(shell, query.get('companyId'));
    await assertOrganicPublishingAccess(a.client, a.organizationId);
    return NextResponse.json(await commentsOverview(a.client, a.organizationId, a.canManage), fresh);
  } catch (error) { return socialFailure(error); }
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'social-comments', maxPayloadBytes: 8000, rateLimit: { limit: 30, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    if (!request.body) throw Error('Informe a ação.');
    const body = JSON.parse((await boundedBytes(request.body, 8000)).toString());
    if (body.shell !== 'admin' && body.shell !== 'client') throw Error('Painel inválido.');
    if (!isCommentNetwork(body.network)) throw Error('Rede inválida.');
    const a = await socialAccess(body.shell, body.companyId, true, body.network), org = a.organizationId, network = body.network;
    await assertOrganicPublishingAccess(a.client, org);
    if (body.action === 'suggest') return NextResponse.json({ text: await suggestReply(a.client, org, network, body.id, body.agentId) }, fresh);
    if (body.action === 'sync') await syncComments(a.client, org, network);
    else if (body.action === 'settings') await saveCommentSettings(a.client, org, a.workspace.user.id, network, { mode: body.mode, agentId: body.agentId, instruction: body.instruction, consent: body.consent });
    else if (body.action === 'reply') await replyAsPerson(a.client, org, network, body.id, body.text);
    else if (body.action === 'skip') await setCommentAside(a.client, org, network, body.id, true);
    else if (body.action === 'reopen') await setCommentAside(a.client, org, network, body.id, false);
    else throw Error('Ação inválida.');
    return NextResponse.json(await commentsOverview(a.client, org, a.canManage), fresh);
  } catch (error) { return socialFailure(error); }
}
