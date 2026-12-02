import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { assertContractAccess } from '@/lib/billing/contract-access';
import { boundedBytes } from '@/lib/social/media';
import { advanceWhatsappSocialDelivery, listWhatsappPublishingOverview } from '@/lib/social/whatsapp-delivery';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const shell = request.nextUrl.searchParams.get('shell');
    if (shell !== 'client' && shell !== 'admin') throw Error('Painel inválido.');
    const access = await socialAccess(shell, request.nextUrl.searchParams.get('companyId'));
    await assertOrganicPublishingAccess(access.client, access.organizationId);
    const whatsapp = await listWhatsappPublishingOverview(access.client, access.organizationId, shell);
    return NextResponse.json({ whatsapp }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return socialFailure(error);
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  }
  const guard = validatePublicWriteRequest({
    headers: request.headers,
    requestUrl: request.url,
    routeKey: 'social-whatsapp-share',
    maxPayloadBytes: 32000,
    rateLimit: { limit: 20, windowMs: 60000 },
  });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });

  try {
    const raw = await boundedBytes(request.body!, 32000);
    const body = JSON.parse(raw.toString()) as {
      shell?: string;
      companyId?: string;
      instanceId?: string;
      sendStatus?: boolean;
      targetIds?: string[];
      mediaUrl?: string;
      mediaType?: 'image' | 'video';
      caption?: string;
    };
    if (body.shell !== 'client' && body.shell !== 'admin') throw Error('Painel inválido.');
    const access = await socialAccess(body.shell, body.companyId ?? null, true);
    await assertOrganicPublishingAccess(access.client, access.organizationId);
    await assertContractAccess(access.organizationId, access.client);

    const mediaUrl = typeof body.mediaUrl === 'string' ? body.mediaUrl.trim() : '';
    if (!/^https:\/\//i.test(mediaUrl)) throw Error('Informe uma mídia válida para publicar no WhatsApp.');
    const mediaType = body.mediaType === 'video' ? 'video' : 'image';
    const caption = typeof body.caption === 'string' ? body.caption.slice(0, 2200) : '';
    const sendStatus = Boolean(body.sendStatus);
    const targetIds = Array.isArray(body.targetIds)
      ? [...new Set(body.targetIds.filter((id): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id)))].slice(0, 50)
      : [];

    if (!sendStatus && !targetIds.length) {
      throw Error('Marque Status ou selecione pelo menos um grupo/canal do WhatsApp.');
    }

    const overview = await listWhatsappPublishingOverview(access.client, access.organizationId, body.shell);
    const instance = body.instanceId
      ? overview.instances.find(i => i.id === body.instanceId)
      : overview.instances[0];
    if (!instance) throw Error('Conecte uma instância WhatsApp antes de publicar.');

    const batchId = randomUUID();
    const sentParts: string[] = [];

    if (sendStatus) {
      await advanceWhatsappSocialDelivery({
        client: access.client,
        organizationId: access.organizationId,
        target: 'whatsapp_status',
        instanceId: instance.id,
        mediaUrl,
        mediaType,
        caption,
        postId: batchId,
        progress: { phase: 'ready' },
        save: async () => {},
        allowPlatformAdminInstance: body.shell === 'admin',
      });
      sentParts.push('Status');
    }

    if (targetIds.length) {
      await advanceWhatsappSocialDelivery({
        client: access.client,
        organizationId: access.organizationId,
        target: 'whatsapp_groups',
        instanceId: instance.id,
        targetIds,
        mediaUrl,
        mediaType,
        caption,
        postId: batchId,
        progress: { phase: 'ready' },
        save: async () => {},
        allowPlatformAdminInstance: body.shell === 'admin',
      });
      sentParts.push(`${targetIds.length} grupo(s)/canal(is)`);
    }

    return NextResponse.json(
      { message: `Publicado no WhatsApp (${sentParts.join(' e ')}).` },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return socialFailure(error);
  }
}
