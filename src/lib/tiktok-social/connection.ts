import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getAppBaseUrl } from '@/lib/client-os/guided-oauth';
import { createMetaOAuthState, hashMetaOAuthState, META_OAUTH_STATE_TTL_SECONDS } from '@/lib/meta/oauth-state';
import { decryptCredentialValue, encryptCredentialValue } from '@/lib/security/credentials-crypto';
import { socialCommentsEnabled } from '@/lib/social/provider-availability';
import { callTikTokSocial, registerTikTokSocialApp, revokeTikTokSocial, text, TikTokSocialError, tiktokSocialAuthorizeUrl, tiktokSocialTokens, type TikTokSocialTokens } from './client';

const table = 'tiktok_social_connections';
export type TikTokSocialView = { available: boolean; status: 'disconnected' | 'connected' | 'reconnect'; account: string | null; connectedAt: string | null };
/** What the owner must leave checked at TikTok. Some answers come without the list: then the first reading tells. */
export const missingTikTokCommentScopes = (granted: string[]) => granted.length ? ['comment.list', 'comment.list.manage'].filter(s => !granted.includes(s)) : [];
/** Open to everyone with TIKTOK_COMMENTS_ENABLED=true; before that, only to the companies listed for the real test. */
export const tiktokSocialAvailable = (org: string) => socialCommentsEnabled('tiktok', org);
export const tiktokSocialRedirect = () => `${getAppBaseUrl()}/api/dashboard/social/tiktok-social/callback`;
export const tiktokSocialCookie = () => { const secure = new URL(getAppBaseUrl()).protocol === 'https:'; return { name: `${secure ? '__Host-' : ''}tiktok-social-oauth`, httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: META_OAUTH_STATE_TTL_SECONDS }; };
const stamp = (after = 0) => new Date(Date.now() + after).toISOString(), wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms));

/** The public number TikTok gave to our application for this return address. Asked only once. */
async function appId(client: SupabaseClient, redirect: string) {
  const known = () => client.from('tiktok_social_apps').select('client_id').eq('redirect_uri', redirect).maybeSingle(), found = await known();
  if (found.error) throw Error('Não foi possível preparar a conexão com o TikTok.');
  if (found.data) return String(found.data.client_id);
  const made = await registerTikTokSocialApp(redirect);
  await client.from('tiktok_social_apps').upsert({ redirect_uri: redirect, client_id: made }, { onConflict: 'redirect_uri', ignoreDuplicates: true });
  const kept = await known();
  if (kept.error || !kept.data) throw Error('Não foi possível guardar a conexão com o TikTok.');
  return String(kept.data.client_id);
}
export async function tiktokSocialView(client: SupabaseClient, org: string): Promise<TikTokSocialView> {
  const available = tiktokSocialAvailable(org), row = available ? await client.from(table).select('status,account_name,connected_at').eq('organization_id', org).maybeSingle() : null;
  if (row?.error) return { available: false, status: 'disconnected', account: null, connectedAt: null };
  return { available, status: row?.data?.status ?? 'disconnected', account: row?.data?.account_name ?? null, connectedAt: row?.data?.connected_at ?? null };
}
export async function startTikTokSocial(client: SupabaseClient, org: string, user: string, shell: 'client' | 'admin') {
  if (!tiktokSocialAvailable(org)) throw Error('Os comentários do TikTok ainda não foram liberados para esta empresa.');
  const redirect = tiktokSocialRedirect(), id = await appId(client, redirect), state = createMetaOAuthState(), verifier = randomBytes(48).toString('base64url');
  const saved = await client.from(table).upsert({ organization_id: org, state_hash: hashMetaOAuthState(state), encrypted_verifier: encryptCredentialValue(verifier), state_user: user, state_shell: shell, state_expires_at: stamp(META_OAUTH_STATE_TTL_SECONDS * 1000), updated_at: stamp() }, { onConflict: 'organization_id' });
  if (saved.error) throw Error('Não foi possível iniciar a conexão.');
  return { url: tiktokSocialAuthorizeUrl(id, redirect, state, createHash('sha256').update(verifier).digest('base64url')), state };
}
/** The attempt this browser started. It is used once: a second return with the same address finds nothing. */
export async function claimTikTokSocialAttempt(client: SupabaseClient, state: string, user: string) {
  const hash = hashMetaOAuthState(state), found = await client.from(table).select('organization_id,state_shell,encrypted_verifier').eq('state_hash', hash).eq('state_user', user).gt('state_expires_at', stamp()).maybeSingle();
  if (found.error || !found.data?.encrypted_verifier) throw Error('Autorização expirada.');
  const taken = await client.from(table).update({ state_hash: null, encrypted_verifier: null }).eq('state_hash', hash).select('organization_id').maybeSingle();
  if (taken.error || !taken.data) throw Error('Autorização expirada.');
  return { organizationId: String(found.data.organization_id), shell: found.data.state_shell === 'admin' ? 'admin' as const : 'client' as const, verifier: decryptCredentialValue(found.data.encrypted_verifier) };
}
export async function finishTikTokSocial(client: SupabaseClient, org: string, user: string, code: string, verifier: string) {
  const redirect = tiktokSocialRedirect(), id = await appId(client, redirect);
  const tokens = await tiktokSocialTokens({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect, client_id: id });
  const profile = await callTikTokSocial(tokens.accessToken, 'account_user_get', { fields: ['username', 'display_name'] }), handle = text(profile.username), account = tokens.openId || handle;
  if (!account) throw Error('O TikTok não informou qual é a conta.');
  const saved = await client.from(table).update({ status: 'connected', encrypted_tokens: encryptCredentialValue(JSON.stringify(tokens)), expires_at: new Date(tokens.expiresAt).toISOString(), scopes: tokens.scopes, account_id: account.slice(0, 200), account_name: (handle ? `@${handle}` : text(profile.display_name) || 'Conta do TikTok').slice(0, 200), connected_by: user, connected_at: stamp(), renewing_until: null, updated_at: stamp() })
    .eq('organization_id', org).select('organization_id').maybeSingle();
  if (saved.error || !saved.data) throw Error('Não foi possível guardar a conexão.');
  await client.from('maintenance_audit_logs').insert({ actor_id: user, event_type: 'tiktok_social_connect', target_table: table, metadata: { organization_id: org } });
}
/** Takes the permission back at TikTok and erases the key, the comments and the authorization to answer here. */
export async function disconnectTikTokSocial(client: SupabaseClient, org: string, user: string) {
  const row = await client.from(table).select('encrypted_tokens').eq('organization_id', org).maybeSingle();
  if (row.error) throw Error('Não foi possível desconectar.');
  const app = await client.from('tiktok_social_apps').select('client_id').eq('redirect_uri', tiktokSocialRedirect()).maybeSingle(); let revoked = false;
  if (row.data?.encrypted_tokens && app.data) { const t = JSON.parse(decryptCredentialValue(row.data.encrypted_tokens)) as TikTokSocialTokens, id = String(app.data.client_id); revoked = (await Promise.all([revokeTikTokSocial(id, t.refreshToken, 'refresh_token'), revokeTikTokSocial(id, t.accessToken, 'access_token')])).some(Boolean); }
  const gone = await client.from(table).delete().eq('organization_id', org);
  if (gone.error) throw Error('Não foi possível desconectar.');
  const promises = await client.from('social_comment_promises').delete().eq('organization_id', org).eq('network', 'tiktok');
  if (promises.error) throw Error('A conta foi desconectada, mas as promessas do TikTok não foram apagadas. Tente de novo.');
  await client.from('maintenance_audit_logs').insert({ actor_id: user, event_type: 'tiktok_social_disconnect', target_table: table, metadata: { organization_id: org, revoked } });
  return { revoked };
}

/** A working key. The renewal happens in one place at a time, because TikTok may replace the renewal key. */
export async function tiktokSocialToken(client: SupabaseClient, org: string) {
  if (!tiktokSocialAvailable(org)) throw Error('Os comentários do TikTok ainda não foram liberados para esta empresa.');
  for (let turn = 0; turn < 10; turn++) {
    const found = await client.from(table).select('id,status,encrypted_tokens,expires_at,account_id,scopes').eq('organization_id', org).maybeSingle(), row = found.data;
    if (found.error) throw new TikTokSocialError('Não foi possível ler a conexão do TikTok.', 'retry');
    if (!row || row.status === 'disconnected' || !row.encrypted_tokens) throw new TikTokSocialError('Conecte o TikTok em Contas conectadas.', 'permission');
    if (row.status === 'reconnect') throw new TikTokSocialError('A autorização do TikTok venceu. Conecte a conta de novo em Contas conectadas.', 'permission');
    const tokens = JSON.parse(decryptCredentialValue(row.encrypted_tokens)) as TikTokSocialTokens, left = tokens.expiresAt - Date.now();
    const ready = { token: tokens.accessToken, accountId: String(row.account_id), connectionId: String(row.id), scopes: row.scopes as string[] };
    if (left > 30 * 60000) return ready;
    const mine = await client.from(table).update({ renewing_until: stamp(60000) }).eq('id', row.id).eq('encrypted_tokens', row.encrypted_tokens).or(`renewing_until.is.null,renewing_until.lt.${stamp()}`).select('id').maybeSingle();
    if (mine.error) throw new TikTokSocialError('Não foi possível renovar o acesso ao TikTok.', 'retry');
    if (!mine.data) { if (left > 60000) return ready; await wait(1500); continue; }
    const keep = (values: Record<string, unknown>) => client.from(table).update({ ...values, renewing_until: null, updated_at: stamp() }).eq('id', row.id).eq('encrypted_tokens', row.encrypted_tokens);
    try {
      const fresh = await tiktokSocialTokens({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken, client_id: await appId(client, tiktokSocialRedirect()) }, tokens);
      const saved = await keep({ encrypted_tokens: encryptCredentialValue(JSON.stringify(fresh)), expires_at: new Date(fresh.expiresAt).toISOString() });
      if (saved.error) throw new TikTokSocialError('Não foi possível guardar o acesso renovado.', 'retry');
      return { ...ready, token: fresh.accessToken };
    } catch (error) {
      await keep(error instanceof TikTokSocialError && error.kind === 'permission' ? { status: 'reconnect' } : {});
      throw error;
    }
  }
  throw new TikTokSocialError('O acesso ao TikTok está sendo renovado. Tente de novo em instantes.', 'retry');
}
