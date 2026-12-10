import 'server-only';
import {createHash} from 'node:crypto';
import {loadConsultationCredentials} from './credentials';

type Account = {balance: number; checkedAt: string};
const cache = new Map<string, {expires: number; value: Promise<Account>}>();
export async function getApiBrasilAccount(key?: string, refresh = false): Promise<Account> {
  const bearer = key ?? (await loadConsultationCredentials('apibrasil_fipe')).APIBRASIL_BEARER_TOKEN;
  if (!bearer) throw Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
  const fingerprint = createHash('sha256').update(bearer).digest('hex');
  const existing = cache.get(fingerprint);
  if (!refresh && existing && existing.expires > Date.now()) return existing.value;
  const value = (async () => {
    const response = await fetch('https://gateway.apibrasil.io/api/v2/balance', {
      headers: {Authorization: 'Bearer ' + bearer, Accept: 'application/json'}, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403) throw Error('INTELLIGENCE_PROVIDER_ACCESS_DENIED');
    const body = await response.json();
    const balance = /^(?:\d+)(?:[.,]\d{1,6})?$/.test(String(body?.balance)) ? Number(String(body.balance).replace(',', '.')) : NaN;
    // The live gateway returns HTTP 402 + balance 0 even for this read-only endpoint.
    if ((!response.ok || body.error !== false) && !(response.status === 402 && body.error === true && balance === 0) || !Number.isFinite(balance)) throw Error('INTELLIGENCE_PROVIDER_UNAVAILABLE');
    return {balance, checkedAt: new Date().toISOString()};
  })();
  cache.clear(); cache.set(fingerprint, {expires: Date.now() + 60000, value});
  try {return await value;} catch (error) {cache.delete(fingerprint); throw error;}
}
