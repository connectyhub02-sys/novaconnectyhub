import 'server-only';
import { loadConsultationCredentials } from './credentials';

// Account API does not execute a search. Return only operational quota, never the key or account identity.
export async function getSerpAccount(key?: string) {
  const apiKey = key ?? (await loadConsultationCredentials('serpapi')).SERPAPI_API_KEY;
  if (!apiKey) throw new Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
  const url = new URL('https://serpapi.com/account.json');
  url.searchParams.set('api_key', apiKey);
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) }).catch(() => { throw new Error('INTELLIGENCE_PROVIDER_UNAVAILABLE'); });
  if (!response.ok) throw new Error('INTELLIGENCE_PROVIDER_UNAVAILABLE');
  const data = await response.json();
  const remaining = Number(data.total_searches_left);
  const hourlyLimit = Number(data.account_rate_limit_per_hour);
  if (!Number.isFinite(remaining) || !Number.isFinite(hourlyLimit)) throw new Error('INTELLIGENCE_PROVIDER_UNAVAILABLE');
  return { plan: String(data.plan_name ?? ''), remaining, hourlyLimit, monthlyLimit: Number(data.searches_per_month ?? 0), checkedAt: new Date().toISOString() };
}
