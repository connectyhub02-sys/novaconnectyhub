import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/supabase/admin-auth';
import { selectedOperationUnit } from '@/lib/admin/operation-units';
import { createServiceClient } from '@/lib/supabase/service';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
import { panelAccess, readJson, errorResponse, IntelligenceError } from '@/lib/intelligence/access';
import { getIntelligenceWalletSummary } from '@/lib/intelligence/wallet';
import { isCompanyPhoneReport } from '@/lib/intelligence/phone-companies';
import { publicCompanySearch } from '@/lib/intelligence/company-phone-index';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) throw new IntelligenceError('INTELLIGENCE_ORIGIN_DENIED', 403);
    const body = await readJson(request);
    const code = String(body.serviceCode);
    if (!isCompanyPhoneReport(code)) throw new IntelligenceError('INTELLIGENCE_INPUT_INVALID', 400);
    let client, actor;
    if (body.internal === true) {
      const auth = await requirePlatformAdmin();
      if (auth instanceof NextResponse) return auth;
      const unit = await selectedOperationUnit();
      if (body.unitId !== unit.id) throw new IntelligenceError('INTELLIGENCE_WORKSPACE_REQUIRED', 409);
      client = createServiceClient();
      actor = auth.userId;
    } else {
      const access = await panelAccess(request, true);
      if (body.unitId !== access.organizationId)
        throw new IntelligenceError('INTELLIGENCE_WORKSPACE_REQUIRED', 409);
      client = access.client;
      actor = access.workspace.user.id;
      const wallet = await getIntelligenceWalletSummary(access.organizationId, client);
      // A customer can only refresh the supplement attached to an existing report.
      // Standalone lookups must pass through the metered gateway.
      if (!wallet.hasAccess || !wallet.allowedServiceCodes.includes(code) || body.requestId === undefined)
        throw new IntelligenceError('INTELLIGENCE_SERVICE_NOT_INCLUDED', 403);
    }
    const { error: rate } = await client.rpc('take_intelligence_rate', { p_key: actor, p_limit: 12 });
    if (rate) throw new IntelligenceError('INTELLIGENCE_RATE_LIMIT', 429);
    let phone = body.phone;
    if (body.requestId !== undefined) {
      // Reopen only this workspace's real report. Never accept a replacement number.
      if (typeof body.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.requestId))
        throw new IntelligenceError('INTELLIGENCE_INPUT_INVALID', 400);
      const { data: saved, error: missing } = await client
        .from('intelligence_requests')
        .select('response_cipher,expires_at')
        .eq('id', body.requestId)
        .eq('organization_id', body.unitId)
        .eq('channel', body.internal === true ? 'admin_internal' : 'panel')
        .eq('service_code', code)
        .eq('status', 'completed')
        .maybeSingle();
      if (missing || !saved?.response_cipher || !(Date.parse(saved.expires_at) > Date.now()))
        throw new IntelligenceError('INTELLIGENCE_REQUEST_NOT_FOUND', 404);
      const receipt = JSON.parse(decryptCredentialValue(saved.response_cipher));
      if (receipt.sandbox || receipt.serviceCode !== code || receipt.requestId !== body.requestId)
        throw new IntelligenceError('INTELLIGENCE_REQUEST_NOT_FOUND', 404);
      const record = receipt.result;
      const number = String(record?.entrada?.celular ?? record?.telefone ?? '');
      phone = number.replace(/\D/g, '').length <= 9 ? String(record?.ddd ?? '') + number : number;
    } else if (
      body.authorizationGranted !== true ||
      typeof body.purpose !== 'string' ||
      !body.purpose.trim()
    ) {
      throw new IntelligenceError('INTELLIGENCE_AUTHORIZATION_REQUIRED', 403);
    }
    return NextResponse.json(await publicCompanySearch(client, phone), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
