import { NextResponse, type NextRequest } from 'next/server';
import { readLinkedinReviewAccess } from '@/lib/auth/linkedin-review-access';
import { readMetaReviewAccess } from '@/lib/auth/meta-review-access';
import { assertPublishingContract } from '@/lib/billing/publishing-service-access';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { socialAccess, SocialAccessError } from '@/lib/social/access';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';
import { createPhoneUpload, phoneUploadState } from '@/lib/social/phone-upload';
import { largeUploadsEnabled } from '@/lib/social/uploads';
export const runtime = 'nodejs';
const json = (data: unknown) => NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
async function access(request: NextRequest) {
  const shell = request.nextUrl.searchParams.get('shell');
  if (shell !== 'client' && shell !== 'admin') throw Error('Painel inválido.');
  const a = await socialAccess(shell, request.nextUrl.searchParams.get('companyId'), true, undefined, true);
  if (readMetaReviewAccess(a.workspace.user) || readLinkedinReviewAccess(a.workspace.user)) throw new SocialAccessError('A conta de avaliação não envia vídeos pelo celular.');
  await assertOrganicPublishingAccess(a.client, a.organizationId); await assertPublishingContract(a.organizationId, a.client);
  return a;
}
export async function GET(request: NextRequest) {
  try { const a = await access(request); return json(await phoneUploadState(a.client, a.organizationId, a.workspace.user.id, request.nextUrl.searchParams.get('id') ?? '')); } catch (e) { return socialFailure(e); }
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'social-phone-upload', maxPayloadBytes: 32000, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    if (!largeUploadsEnabled()) throw Error('O envio pelo celular está indisponível agora.');
    const a = await access(request);
    if (!request.body) throw Error('Requisição vazia.');
    return json(await createPhoneUpload(a.client, a.organizationId, a.workspace.user.id, JSON.parse((await boundedBytes(request.body, 32000)).toString())));
  } catch (e) { return socialFailure(e); }
}
