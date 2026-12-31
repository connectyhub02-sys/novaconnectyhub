import 'server-only';
import { createHash, createHmac } from 'node:crypto';
import type { SocialConfig, SocialTokens } from './providers';
import { hasSocialScopes, socialScopes, socialInsightScopes, socialCommentScopes, type SocialAccount } from './policy';

export const extendedProviders = ['threads', 'x', 'linkedin'] as const;
export type ExtendedProvider = typeof extendedProviders[number];
export const isExtendedProvider = (value: string): value is ExtendedProvider => extendedProviders.some(p => p === value);
export const linkedinHeaders = () => ({ 'LinkedIn-Version': process.env.LINKEDIN_API_VERSION || '202611', 'X-Restli-Protocol-Version': '2.0.0' });

/** Deterministic secret verifier: never derived from public state alone and never stored in plaintext. */
export function socialPkceVerifier(state: string) {
  const key = process.env.CREDENTIAL_ENCRYPTION_KEY;
  if (!key || !state) throw Error('Configuração OAuth incompleta.');
  return createHmac('sha256', key).update(`social-pkce-v1:${state}`).digest('base64url');
}
export function extendedAuthorizationUrl(config: SocialConfig, state: string, insights: boolean, comments = false) {
  const hosts = { threads: 'https://threads.com/oauth/authorize', x: 'https://x.com/i/oauth2/authorize', linkedin: 'https://www.linkedin.com/oauth/v2/authorization' };
  if (!isExtendedProvider(config.provider)) throw Error('Rede inválida.');
  const url = new URL(hosts[config.provider]);
  const scopes = [...socialScopes[config.provider], ...(insights ? socialInsightScopes[config.provider] : []), ...(comments ? socialCommentScopes[config.provider] ?? [] : [])];
  for (const [key,value] of Object.entries({ client_id: config.clientId, redirect_uri: config.redirectUri, response_type: 'code', state, scope: [...new Set(scopes)].join(config.provider === 'threads' ? ',' : ' ') })) url.searchParams.set(key,value);
  if (config.provider === 'x') {
    url.searchParams.set('code_challenge', createHash('sha256').update(socialPkceVerifier(state)).digest('base64url'));
    url.searchParams.set('code_challenge_method', 'S256');
  }
  return url.toString();
}
export class SocialProviderRequestError extends Error {
  constructor(public httpStatus: number, public providerCode: number | null, public operation: string) {
    super(`A rede recusou a consulta (HTTP ${httpStatus}). Confira permissões, saldo e conexão.`);
  }
}
export async function extendedJson(url: string | URL, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000) });
  // Threads returns user_id as a JSON number larger than Number.MAX_SAFE_INTEGER.
  // Node 24 exposes the original primitive source before numeric rounding.
  const raw = await r.text();
  let data;
  try {
    data = JSON.parse(raw, (key: string, value: unknown, context?: { source?: string }) => {
      if (key !== 'user_id' || typeof value !== 'number') return value;
      if (!context?.source || !/^[1-9]\d*$/.test(context.source)) throw Error('Identificador inválido.');
      return context.source;
    });
  } catch { throw new SocialProviderRequestError(r.status, null, 'response_parse'); }
  if (!r.ok || !data || data.error || data.errors?.length) {
    const path = new URL(url).pathname;
    const operation = path.endsWith('/oauth/access_token') ? 'token_exchange' : path.endsWith('/debug_token') ? 'token_debug' : path.endsWith('/access_token') ? 'token_extend' : 'query';
    throw new SocialProviderRequestError(r.status, Number.isSafeInteger(data?.error?.code) ? data.error.code : null, operation);
  }
  return data;
}
export async function exchangeExtendedTokens(config: SocialConfig, code: string, previous?: SocialTokens, state?: string): Promise<SocialTokens> {
  if (config.provider === 'threads') {
    let data;
    let subject = previous?.subject ?? null;
    if (previous) {
      const url = new URL('https://graph.threads.com/refresh_access_token');
      url.search = new URLSearchParams({ grant_type: 'th_refresh_token', access_token: previous.accessToken }).toString();
      data = await extendedJson(url);
    } else {
      const short = await extendedJson('https://graph.threads.com/oauth/access_token', { method: 'POST', body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, grant_type: 'authorization_code', redirect_uri: config.redirectUri, code }) });
      subject = String(short.user_id ?? '');
      const url = new URL('https://graph.threads.com/access_token');
      url.search = new URLSearchParams({ grant_type: 'th_exchange_token', client_secret: config.clientSecret, access_token: short.access_token }).toString();
      data = await extendedJson(url);
    }
    if (!data.access_token || !Number.isFinite(data.expires_in) || data.expires_in <= 0 || !subject) throw Error('Autorização Threads incompleta.');
    const debugUrl=new URL('https://graph.threads.com/v1.0/debug_token');
    debugUrl.search=new URLSearchParams({input_token:data.access_token,access_token:`TH|${config.clientId}|${config.clientSecret}`}).toString();
    const debug=(await extendedJson(debugUrl)).data;
    if(!debug?.is_valid || String(debug.user_id)!==subject)throw Error('Token Threads inválido.');
    const scopes: string[] = Array.isArray(debug.scopes)?debug.scopes.filter((v:unknown):v is string=>typeof v==='string'):[];
    if (!hasSocialScopes('threads',scopes)) throw Error('Autorize perfil e publicação no Threads.');
    return { accessToken: data.access_token, refreshToken: '', expiresAt: Date.now()+data.expires_in*1000, refreshExpiresAt: null, subject, scopes };
  }
  const x = config.provider === 'x';
  if (previous && !previous.refreshToken) throw Error('Reconecte esta conta para renovar a autorização.');
  const form = new URLSearchParams({ grant_type: previous ? 'refresh_token' : 'authorization_code' });
  const headers: Record<string,string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (x) headers.Authorization = `Basic ${Buffer.from(`${encodeURIComponent(config.clientId)}:${encodeURIComponent(config.clientSecret)}`).toString('base64')}`;
  else { form.set('client_id',config.clientId); form.set('client_secret',config.clientSecret); }
  if (previous) form.set('refresh_token',previous.refreshToken);
  else { form.set('code',code); form.set('redirect_uri',config.redirectUri); if (x) form.set('code_verifier',socialPkceVerifier(state ?? '')); }
  const data = await extendedJson(x ? 'https://api.x.com/2/oauth2/token' : 'https://www.linkedin.com/oauth/v2/accessToken', { method:'POST', headers, body:form });
  if(!x && typeof data.scope!=='string') {
    const inspected=await extendedJson('https://www.linkedin.com/oauth/v2/introspectToken',{method:'POST',body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,token:data.access_token})});
    if(inspected.active!==true || (inspected.client_id && inspected.client_id!==config.clientId))throw Error('Autorização LinkedIn inválida.');
    data.scope=inspected.scope;
  }
  const scopes: string[] = typeof data.scope === 'string' ? data.scope.split(/[\s,]+/).filter(Boolean) : previous?.scopes ?? [];
  if (!data.access_token || !Number.isFinite(data.expires_in) || data.expires_in <= 0 || !hasSocialScopes(config.provider, scopes)) throw Error('Autorização incompleta. Reconecte com as permissões solicitadas.');
  const refreshToken = data.refresh_token || previous?.refreshToken || '';
  if (x && !refreshToken) throw Error('O X não concedeu acesso para renovação.');
  return { accessToken:data.access_token, refreshToken, expiresAt:Date.now()+data.expires_in*1000, refreshExpiresAt:Number.isFinite(data.refresh_token_expires_in)?Date.now()+data.refresh_token_expires_in*1000:previous?.refreshExpiresAt??null, scopes, subject:previous?.subject??null };
}
export async function extendedAccounts(provider: ExtendedProvider, tokens: SocialTokens): Promise<SocialAccount[]> {
  const headers = { Authorization:`Bearer ${tokens.accessToken}` };
  if (provider === 'threads') {
    const user = await extendedJson('https://graph.threads.com/v1.0/me?fields=id,username,name', {headers});
    if (!user.id || (tokens.subject && tokens.subject !== String(user.id))) throw Error('Perfil Threads diferente da autorização.');
    return [{id:String(user.id),name:user.name||user.username||'Threads'}];
  }
  if (provider === 'x') {
    const {data} = await extendedJson('https://api.x.com/2/users/me', {headers});
    if (!data?.id || (tokens.subject && tokens.subject !== data.id)) throw Error('Perfil X diferente da autorização.');
    tokens.subject = data.id;
    return [{id:data.id,name:data.name||data.username||'X'}];
  }
  // Community Management app: discover authorized Pages without requiring a separate OpenID product.
  const auth = {...headers,...linkedinHeaders()};
  const result = await extendedJson('https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED&count=100', {headers:auth});
  const accounts: SocialAccount[] = [];
  for (const acl of result.elements ?? []) {
    const urn = String(acl.organization ?? '');
    if (!/^urn:li:organization:\d+$/.test(urn)) continue;
    const org = await extendedJson(`https://api.linkedin.com/rest/organizations/${urn.split(':').pop()}`,{headers:auth});
    accounts.push({id:urn,name:org.localizedName || urn});
  }
  if (!accounts.length) throw Error('Nenhuma Página administrada foi autorizada pelo LinkedIn.');
  return accounts;
}
export async function revokeExtendedTokens(config: SocialConfig, tokens: SocialTokens) {
  if (config.provider === 'linkedin') return false; // Local disconnect is authoritative; instruct external removal.
  if (config.provider === 'threads') return false; // No documented revocation endpoint; local erasure plus external settings.
  const r=await fetch('https://api.x.com/2/oauth2/revoke',{method:'POST',headers:{Authorization:`Basic ${Buffer.from(`${encodeURIComponent(config.clientId)}:${encodeURIComponent(config.clientSecret)}`).toString('base64')}`,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:tokens.refreshToken||tokens.accessToken,token_type_hint:tokens.refreshToken?'refresh_token':'access_token'}),redirect:'error',signal:AbortSignal.timeout(20000)});
  return r.ok;
}
