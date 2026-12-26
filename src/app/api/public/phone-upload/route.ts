import { after, NextResponse, type NextRequest } from 'next/server';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';
import { completePhoneUpload, openPhoneUpload, startPhoneUpload, writePhoneUploadPart } from '@/lib/social/phone-upload';
import { socialUploadPartBytes } from '@/lib/social/upload-policy';
import { inspectSocialUpload, largeUploadsEnabled } from '@/lib/social/uploads';
import { createServiceClient } from '@/lib/supabase/service';
export const runtime = 'nodejs';
export const maxDuration = 120;
const json = (data: unknown) => NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
/** The phone has no login here: the code made in the panel is the only key, and it opens a single upload. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  if (!largeUploadsEnabled()) return NextResponse.json({ error: 'O envio pelo celular está indisponível agora.' }, { status: 503 });
  const query = request.nextUrl.searchParams, part = query.get('action') === 'part';
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: part ? 'phone-upload-part' : 'phone-upload', maxPayloadBytes: part ? socialUploadPartBytes : 32000, rateLimit: { limit: part ? 120 : 30, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    if (!request.body) throw Error('Requisição vazia.');
    const client = createServiceClient(), token = request.headers.get('x-upload-code');
    if (part) return json(await writePhoneUploadPart(client, token, query.get('id'), Number(query.get('part')), await boundedBytes(request.body, socialUploadPartBytes)));
    const body = JSON.parse((await boundedBytes(request.body, 32000)).toString());
    if (body.action === 'open') return json(await openPhoneUpload(client, token));
    if (body.action === 'start') return json(await startPhoneUpload(client, token, body));
    if (body.action === 'complete') {
      const { org, upload } = await completePhoneUpload(client, token, body.id);
      // The owner is waiting in front of the screen. If this does not run, the queue does it within a minute.
      if (upload.status === 'processing') after(() => inspectSocialUpload(client, org, upload.id).catch(() => undefined));
      return json(upload);
    }
    throw Error('Ação inválida.');
  } catch (e) { return socialFailure(e); }
}
