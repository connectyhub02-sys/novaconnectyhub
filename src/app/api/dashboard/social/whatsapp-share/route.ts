import { NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { listWhatsappPublishingOverview } from '@/lib/social/whatsapp-delivery';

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
