import { NextResponse, type NextRequest } from 'next/server';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { socialAccess } from '@/lib/social/access';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';
import { disconnectTikTokSocial, startTikTokSocial, tiktokSocialCookie } from '@/lib/tiktok-social/connection';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
/** Connects and disconnects the TikTok account whose comments and numbers the panel reads. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'tiktok-social', maxPayloadBytes: 1000, rateLimit: { limit: 10, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    if (!request.body) throw Error('Informe a ação.');
    const body = JSON.parse((await boundedBytes(request.body, 1000)).toString());
    if (body.shell !== 'admin' && body.shell !== 'client') throw Error('Painel inválido.');
    const a = await socialAccess(body.shell, body.companyId, true, 'tiktok'), user = a.workspace.user.id, cookie = tiktokSocialCookie();
    if (body.action === 'connect') {
      const { url, state } = await startTikTokSocial(a.client, a.organizationId, user, body.shell);
      const response = NextResponse.json({ url }, { headers: { 'Cache-Control': 'private, no-store' } }); response.cookies.set(cookie.name, state, cookie); return response;
    }
    if (body.action === 'disconnect') {
      const { revoked } = await disconnectTikTokSocial(a.client, a.organizationId, user);
      return NextResponse.json({ message: revoked ? 'TikTok desconectado e dados apagados.' : 'Dados apagados aqui. Para garantir, remova a ConnectyHub também em Segurança e permissões, no aplicativo do TikTok.' }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    throw Error('Ação inválida.');
  } catch (error) { return socialFailure(error); }
}
