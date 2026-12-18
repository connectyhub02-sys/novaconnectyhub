import 'server-only';
import {consultationErrorMessage} from './messages';
import { randomBytes, createHash } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { ensureStarterOrganization } from '@/lib/supabase/profile';
import { assertAccountComplete } from '@/lib/account/signup-completion';
import { readMetaReviewAccess } from '@/lib/auth/meta-review-access';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';

export class IntelligenceError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}
export function errorResponse(error: unknown) {
  if (error instanceof IntelligenceError) return Response.json({ error: error.code }, { status: error.status });
  const message = error instanceof Error ? error.message : '';
  const safe = /^INTELLIGENCE_[A-Z_]+$/.test(message) ? message : 'INTELLIGENCE_UNAVAILABLE';
  return Response.json({ error: safe, message: consultationErrorMessage(safe) }, { status: safe==='INTELLIGENCE_SERVICE_NOT_INCLUDED' ? 403 : safe==='INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT'||safe==='INTELLIGENCE_PROVIDER_ACCESS_DENIED' ? 503 : safe.includes('BALANCE') ? 402 : /PENDING|CONFLICT|PRICE_CHANGED|TERMS_CHANGED|STATE/.test(safe) ? 409 : /NOT_FOUND/.test(safe) ? 404 : ['INTELLIGENCE_UNAVAILABLE','INTELLIGENCE_SERVICE_UNAVAILABLE','INTELLIGENCE_PROVIDER_UNAVAILABLE','INTELLIGENCE_SUPPLIER_QUOTA_EXHAUSTED'].includes(safe) ? 503 : 400 });
}
export async function panelAccess(request?: Request, manage = false) {
  if (request && request.method !== 'GET' && !isSameOriginRequest(request)) throw new IntelligenceError('INTELLIGENCE_ORIGIN_DENIED', 403);
  const workspace = await getOperationWorkspace({ allowRestricted: true, account: true });
  if (!workspace || readMetaReviewAccess(workspace.user)) throw new IntelligenceError('INTELLIGENCE_LOGIN_REQUIRED', 401);
  const client = createServiceClient();
  await assertAccountComplete({ userId: workspace.user.id, client });
  const organization = workspace.organization ?? await ensureStarterOrganization();
  if (!organization) throw new IntelligenceError('INTELLIGENCE_WORKSPACE_REQUIRED', 409);
  await assertOrganizationAvailable(organization.id, client);
  const {error:rate}=await client.rpc('take_intelligence_rate',{p_key:organization.id,p_limit:240});if(rate)throw new IntelligenceError('INTELLIGENCE_RATE_LIMIT',429);
  if (manage && !workspace.profile.isPlatformAdmin && !['owner', 'admin'].includes(organization.role)) throw new IntelligenceError('INTELLIGENCE_ADMIN_REQUIRED', 403);
  return { client, workspace, organizationId: organization.id };
}
export async function assertOrganizationAvailable(org: string, client = createServiceClient()) {
  const { data, error } = await client.from('organizations').select('status').eq('id', org).single();
  if (error || !data || ['blocked', 'suspended', 'archived', 'paused'].includes(data.status)) throw new IntelligenceError('INTELLIGENCE_ACCOUNT_BLOCKED', 403);
}
export async function assertConsultationAccess(org: string, client = createServiceClient()) {
  await assertOrganizationAvailable(org, client);
  const { data, error } = await client.from('intelligence_entitlements').select('status').eq('organization_id', org).maybeSingle();
  if (error) throw new IntelligenceError('INTELLIGENCE_UNAVAILABLE', 503);
  if (data?.status !== 'active') throw new IntelligenceError('INTELLIGENCE_PRODUCT_REQUIRED', 403);
}
export const consultationScopes = ['consultations:read', 'consultations:execute', 'batches:write'] as const;
export function newConsultationKey() {
  const token = 'chi_' + randomBytes(32).toString('hex');
  return { token, hash: createHash('sha256').update(token).digest('hex'), prefix: token.slice(0, 12) };
}
export async function apiAccess(request: Request, scope: typeof consultationScopes[number]) {
  const token = request.headers.get('authorization')?.match(/^Bearer (chi_[a-f0-9]{64})$/)?.[1];
  if (!token) throw new IntelligenceError('INTELLIGENCE_KEY_REQUIRED', 401);
  const client = createServiceClient();
  const { data: key, error } = await client.from('intelligence_api_keys').select('*').eq('key_hash', createHash('sha256').update(token).digest('hex')).maybeSingle();
  if (error || !key || key.revoked_at || (key.expires_at && Date.parse(key.expires_at) <= Date.now())) throw new IntelligenceError('INTELLIGENCE_KEY_INVALID', 401);
  if (!key.scopes.includes(scope)) throw new IntelligenceError('INTELLIGENCE_SCOPE_DENIED', 403);
  await assertOrganizationAvailable(key.organization_id, client);
  const { error: rateError } = await client.rpc('take_intelligence_rate', { p_key: key.id, p_limit: 60 });
  const orgRate=await client.rpc('take_intelligence_rate',{p_key:key.organization_id,p_limit:240});
  if (rateError||orgRate.error) throw new IntelligenceError('INTELLIGENCE_RATE_LIMIT', 429);
  return { client, organizationId: key.organization_id as string, keyId: key.id as string, maxCreditsPerDay: Number(key.max_daily_credits) };
}
export async function readJson(request: Request) {
  if (!request.body) throw new IntelligenceError('INTELLIGENCE_INPUT_REQUIRED');
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 64 * 1024) { await reader.cancel(); throw new IntelligenceError('INTELLIGENCE_INPUT_TOO_LARGE', 413); } chunks.push(value); }
  const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new IntelligenceError('INTELLIGENCE_INPUT_INVALID');
  return body as Record<string, unknown>;
}
