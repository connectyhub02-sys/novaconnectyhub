import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { encryptCredentialValue, decryptCredentialValue } from '@/lib/security/credentials-crypto';
import { COMPANY_PHONE_SERVICE } from './phone-companies';
import { companySearchOutput } from './company-phone-index';
import { getConsultationCatalog } from './availability';
import { executeIntelligenceQuery, requestFingerprint } from './gateway';
import { executeLocalService } from './local-services';
import { executeProvider, ProviderUncertainError } from './providers/execute';
import { ApiBrasilRejectedError } from './providers/apibrasil-http';

// Only the admin endpoint may invoke this path. It has no wallet debit or sale.
export async function executeInternalConsultation(
  actor: string,
  body: Record<string, unknown>,
  unitId: string,
) {
  const client = createServiceClient();
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('is_platform_admin')
    .eq('id', actor)
    .single();
  if (profileError || !profile?.is_platform_admin) throw Error('INTELLIGENCE_ADMIN_REQUIRED');
  const { error: limit } = await client.rpc('take_intelligence_rate', { p_key: actor, p_limit: 10 });
  if (limit) throw Error('INTELLIGENCE_RATE_LIMIT');
  const service = (await getConsultationCatalog(client)).find((s) => s.code === body.serviceCode);
  if (!service) throw Error('INTELLIGENCE_SERVICE_NOT_FOUND');
  if (!body.input || typeof body.input !== 'object' || Array.isArray(body.input))
    throw Error('INTELLIGENCE_INPUT_INVALID');
  const input = body.input as Record<string, unknown>,
    purpose = String(body.purpose ?? '');
  // Reuse the non-billable validation path; never silently replace a live result.
  const preview = await executeIntelligenceQuery(
    {
      walletOrganizationId: '',
      executorOrganizationId: '',
      channel: 'panel',
      serviceCode: service.code,
      input,
      purpose,
      sandbox: true,
    },
    client,
  );
  if (body.sandbox === true) return preview;
  if (!service.executable) throw Error('INTELLIGENCE_SERVICE_UNAVAILABLE');
  if (!purpose.trim() || (service.requiresAuthorization && body.authorizationGranted !== true))
    throw Error('INTELLIGENCE_AUTHORIZATION_REQUIRED');
  if (typeof body.maxCostBrl !== 'number' || !Number.isFinite(body.maxCostBrl) || body.maxCostBrl < 0)
    throw Error('INTELLIGENCE_PRICE_CHANGED');
  if (typeof body.idempotencyKey !== 'string' || !/^[-a-f0-9]{36}$/.test(body.idempotencyKey))
    throw Error('INTELLIGENCE_IDEMPOTENCY_REQUIRED');
  // The authenticated route resolves this unit from the platform switcher.
  if (!unitId) throw Error('INTELLIGENCE_WORKSPACE_REQUIRED');
  const fingerprint = requestFingerprint({
    actor,
    service: service.code,
    input,
    purpose,
    authorized: body.authorizationGranted,
    maxCost: body.maxCostBrl,
  });
  const { data: record, error: claim } = await client.rpc('claim_intelligence_request', {
    p_org: unitId,
    p_key: 'internal:' + actor + ':' + body.idempotencyKey,
    p_fingerprint: fingerprint,
    p_service: service.code,
    p_channel: 'admin_internal',
  });
  if (claim) throw Error(claim.message);
  if (!record.fresh) {
    if (Date.parse(record.expires_at) <= Date.now()) throw Error('INTELLIGENCE_RESULT_EXPIRED');
    if (record.response_cipher) return JSON.parse(decryptCredentialValue(record.response_cipher));
    throw Error(record.status === 'failed' ? record.error_code : 'INTELLIGENCE_REQUEST_PENDING');
  }
  let dispatched = false;
  try {
    const { error: audit } = await client
      .from('maintenance_audit_logs')
      .insert({
        actor_id: actor,
        event_type: 'intelligence.internal_use',
        target_table: 'intelligence_requests',
        target_id: record.id,
        metadata: { serviceCode: service.code },
      });
    if (audit) throw Error('INTELLIGENCE_UNAVAILABLE');
    const local = service.code === COMPANY_PHONE_SERVICE
      ? await companySearchOutput(client, input.phone)
      : executeLocalService(service.code, input);
    let output: {
      result: Record<string, unknown> | null;
      warnings: string[];
      actualCostBrl?: number;
      costWaived?: boolean;
    };
    if (local) output = local;
    else {
      const { error: reserve } = await client.rpc('reserve_intelligence_supplier', {
        p_request: record.id,
        p_provider: service.provider,
      });
      if (reserve) throw Error(reserve.message);
      const { data: usage, error: read } = await client
        .from('intelligence_supplier_usage')
        .select('estimated_cost_brl')
        .eq('request_id', record.id)
        .single();
      if (read || !usage || Number(usage.estimated_cost_brl) > body.maxCostBrl)
        throw Error('INTELLIGENCE_PRICE_CHANGED');
      output = await executeProvider(
        service,
        input,
        () => {
          dispatched = true;
        },
        String(record.id),
      );
      const { error: consumed } = await client
        .from('intelligence_supplier_usage')
        .update({
          status: 'consumed',
          ...(output.actualCostBrl !== undefined
            ? { actual_cost_brl: output.actualCostBrl }
            : output.costWaived
              ? { actual_cost_brl: 0 }
              : {}),
          reconciliation_note: 'Uso interno administrativo.',
        })
        .eq('request_id', record.id);
      if (consumed) throw new ProviderUncertainError();
    }
    const response = {
      costBrl: output.actualCostBrl ?? (local || output.costWaived ? 0 : body.maxCostBrl),
      costEstimated: !local && !output.costWaived && output.actualCostBrl === undefined,
      requestId: record.id,
      serviceCode: service.code,
      status: 'completed',
      sandbox: false,
      internalUse: true,
      sourceCheckedAt: new Date().toISOString(),
      creditsCharged: 0,
      amountBrl: 0,
      result: output.result,
      warnings: output.warnings,
    };
    const { error: completed } = await client
      .from('intelligence_requests')
      .update({ status: 'completed', response_cipher: encryptCredentialValue(JSON.stringify(response)) })
      .eq('id', record.id);
    if (completed) throw new ProviderUncertainError();
    return response;
  } catch (error) {
    const uncertain =
      !(error instanceof ApiBrasilRejectedError) && (dispatched || error instanceof ProviderUncertainError);
    const code =
      error instanceof Error && /^INTELLIGENCE_[A-Z_]+$/.test(error.message)
        ? error.message
        : 'INTELLIGENCE_EXECUTION_FAILED';
    await client
      .from('intelligence_requests')
      .update({ status: uncertain ? 'uncertain' : 'failed', error_code: code })
      .eq('id', record.id);
    await client
      .from('intelligence_supplier_usage')
      .update({ status: uncertain ? 'uncertain' : 'released' })
      .eq('request_id', record.id);
    throw Error(uncertain ? 'INTELLIGENCE_REQUEST_PENDING' : code);
  }
}
