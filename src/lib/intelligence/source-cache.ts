import type { SupabaseClient } from '@supabase/supabase-js';
import { createHmac } from 'node:crypto';
import { encryptCredentialValue, decryptCredentialValue } from '@/lib/security/credentials-crypto';
import type { IntelligenceServiceDefinition } from './catalog';

function key(service: IntelligenceServiceDefinition, input: Record<string, unknown>) {
  const value = String(input[service.provider === 'brasilapi' ? 'cnpj' : 'cep'] ?? '').replace(/[. /-]/g, '').toUpperCase();
  return createHmac('sha256', process.env.CREDENTIAL_ENCRYPTION_KEY!).update(service.code + ':' + value).digest('hex');
}
const eligible = (s: IntelligenceServiceDefinition) => ['brasilapi', 'viacep'].includes(s.provider) && s.cacheTtlSeconds > 0;
export async function readSourceCache(client: SupabaseClient, org: string, service: IntelligenceServiceDefinition, input: Record<string, unknown>) {
  if (!eligible(service)) return null;
  const { data, error } = await client.from('intelligence_source_cache').select('response_cipher,checked_at').eq('organization_id', org).eq('cache_key', key(service, input)).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (error) throw new Error('INTELLIGENCE_UNAVAILABLE');
  return data ? { result: JSON.parse(decryptCredentialValue(data.response_cipher)) as Record<string, unknown>, checkedAt: data.checked_at as string } : null;
}
export async function writeSourceCache(client: SupabaseClient, org: string, service: IntelligenceServiceDefinition, input: Record<string, unknown>, result: Record<string, unknown> | null, checkedAt: string) {
  if (!eligible(service) || result === null) return;
  // Cache is an optimization; failure must not lose an already obtained result or charge twice.
  await client.from('intelligence_source_cache').upsert({ organization_id: org, cache_key: key(service, input), response_cipher: encryptCredentialValue(JSON.stringify(result)), checked_at: checkedAt, expires_at: new Date(Date.parse(checkedAt) + service.cacheTtlSeconds * 1000).toISOString() }, { onConflict: 'organization_id,cache_key' });
}
