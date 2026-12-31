import { NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { assertContractAccess } from '@/lib/billing/contract-access';
import { boundedBytes } from '@/lib/social/media';
import { parseWhatsappChoice } from '@/lib/social/whatsapp-extra';
import { photoPlaces, publishNewPost } from '@/lib/social/photo-post';
import { normalizeOrganicMedia } from '@/lib/meta/organic-publishing-policy';
import { parsePostComments } from '@/lib/social/post-comments-model';
import { inngest } from '@/lib/inngest/client';

export const runtime = 'nodejs';

/** One content, now or at a chosen time, to Instagram, Facebook, Stories and the WhatsApp numbers, groups and channels chosen. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  }
  const guard = validatePublicWriteRequest({
    headers: request.headers,
    requestUrl: request.url,
    routeKey: 'social-post',
    maxPayloadBytes: 32000,
    rateLimit: { limit: 20, windowMs: 60000 },
  });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });

  try {
    const body = JSON.parse((await boundedBytes(request.body!, 32000)).toString()) as {
      shell?: string; companyId?: string; places?: unknown; media?: unknown; text?: unknown; link?: unknown; whatsapp?: unknown; scheduledFor?: unknown; timezone?: unknown; requestId?: unknown; comments?: unknown;
    };
    if (body.shell !== 'client' && body.shell !== 'admin') throw Error('Painel inválido.');
    const access = await socialAccess(body.shell, body.companyId ?? null, true);
    await assertOrganicPublishingAccess(access.client, access.organizationId);
    await assertContractAccess(access.organizationId, access.client);
    if (typeof body.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.requestId)) throw Error('Pedido inválido.');
    const places = Array.isArray(body.places) ? photoPlaces.filter(p => (body.places as unknown[]).includes(p)) : [], when = typeof body.scheduledFor === 'string' && body.scheduledFor ? body.scheduledFor : null;
    if (when !== null && !(Date.parse(when) > Date.now() + 60000)) throw Error('Escolha um horário futuro.');
    const results = await publishNewPost(access.client, access.organizationId, access.workspace.user.id, body.shell, {
      places, media: normalizeOrganicMedia(body.media ?? []), text: typeof body.text === 'string' ? body.text : '', link: typeof body.link === 'string' && body.link ? body.link : undefined,
      whatsapp: parseWhatsappChoice(body.whatsapp, []), when, timezone: typeof body.timezone === 'string' ? body.timezone : undefined, requestId: body.requestId, comments: parsePostComments(body.comments, places),
    });
    if (!when && results.some(r => r.places.includes('whatsapp') && r.state !== 'failed')) try { await inngest.send({ name: 'connectyhub/social.delivery.requested', data: {} }); } catch { console.warn('Social delivery wake-up unavailable; scheduled recovery remains active.'); }
    return NextResponse.json({ results }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return socialFailure(error);
  }
}
