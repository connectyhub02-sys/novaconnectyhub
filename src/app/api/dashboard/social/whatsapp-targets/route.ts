import { NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { boundedBytes } from '@/lib/social/media';
import { syncWhatsappPublishingTargets } from '@/lib/social/whatsapp-delivery';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  }
  const guard = validatePublicWriteRequest({
    headers: request.headers,
    requestUrl: request.url,
    routeKey: 'social-whatsapp-targets',
    maxPayloadBytes: 8192,
    rateLimit: { limit: 30, windowMs: 60000 },
  });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });

  try {
    const raw = await boundedBytes(request.body!, 8192);
    const body = JSON.parse(raw.toString()) as { shell?: string; companyId?: string; instanceId?: string };
    if (body.shell !== 'client' && body.shell !== 'admin') throw Error('Painel inválido.');
    const instanceId = typeof body.instanceId === 'string' ? body.instanceId.trim() : '';
    if (!/^[a-f0-9-]{36}$/i.test(instanceId)) throw Error('Instância WhatsApp inválida.');

    const access = await socialAccess(body.shell, body.companyId ?? null);
    await assertOrganicPublishingAccess(access.client, access.organizationId);

    const synced = await syncWhatsappPublishingTargets(
      access.client,
      access.organizationId,
      instanceId,
      body.shell === 'admin',
    );

    return NextResponse.json(synced, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return socialFailure(error);
  }
}
