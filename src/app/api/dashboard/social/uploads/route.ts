import { after, NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { assertPublishingContract } from '@/lib/billing/publishing-service-access';
import { boundedBytes } from '@/lib/social/media';
import { socialUploadPartBytes } from '@/lib/social/upload-policy';
import { largeUploadsEnabled, socialUploadOverview, startSocialUpload, writeSocialUploadPart, completeSocialUpload, cancelSocialUpload, inspectSocialUpload } from '@/lib/social/uploads';
export const runtime = 'nodejs';
export const maxDuration = 120;
async function access(request: NextRequest, write = false) {
  const shell = request.nextUrl.searchParams.get('shell');
  if (shell !== 'client' && shell !== 'admin') throw Error('Painel inválido.');
  const a = await socialAccess(shell, request.nextUrl.searchParams.get('companyId'), write, undefined, true);
  await assertOrganicPublishingAccess(a.client, a.organizationId);
  if (write) await assertPublishingContract(a.organizationId, a.client);
  return a;
}
const json = (data: unknown) => NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
export async function GET(request: NextRequest) {
  try { const a = await access(request); return json(await socialUploadOverview(a.client, a.organizationId)); } catch (e) { return socialFailure(e); }
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  if (!largeUploadsEnabled()) return NextResponse.json({ error: 'Upload retomável ainda não habilitado.' }, { status: 503 });
  const part = request.nextUrl.searchParams.get('action') === 'part';
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'social-uploads', maxPayloadBytes: part ? socialUploadPartBytes : 32000, rateLimit: { limit: 90, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    const a = await access(request, true), { client, organizationId: org } = a;
    if (!largeUploadsEnabled(org)) return NextResponse.json({ error: 'Upload retomável ainda não habilitado para esta empresa.' }, { status: 503 });
    if (!request.body) throw Error('Requisição vazia.');
    if (part) return json(await writeSocialUploadPart(client, org, request.nextUrl.searchParams.get('id') ?? '', Number(request.nextUrl.searchParams.get('part')), await boundedBytes(request.body, socialUploadPartBytes)));
    const body = JSON.parse((await boundedBytes(request.body, 32000)).toString());
    if (body.action === 'start') return json(await startSocialUpload(client, org, a.workspace.user.id, body));
    if (body.action === 'complete') {
      const upload = await completeSocialUpload(client, org, body.id);
      // The person is waiting on screen: check now. The minute worker stays as the safety net; the lease keeps them from overlapping.
      if (upload.status === 'processing') after(() => inspectSocialUpload(client, org, upload.id).catch(() => undefined));
      return json(upload);
    }
    if (body.action === 'cancel') return json(await cancelSocialUpload(client, org, body.id));
    throw Error('Ação inválida.');
  } catch (e) { return socialFailure(e); }
}
