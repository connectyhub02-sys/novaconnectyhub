import 'server-only';

/** TikTok Social MCP: the official door for AI systems to the owner's TikTok account. Each question is one call; TikTok knows the account by the token.
 * https://business-api.tiktok.com/portal/docs/tiktok-social-mcp-server/v1.3 */
const server = 'https://business-api.tiktok.com/open_mcp/tt-ads-mcp-organic-social';
export type Row = Record<string, unknown>;
export const record = (v: unknown): Row => v && typeof v === 'object' && !Array.isArray(v) ? v as Row : {};
export const rows = (v: unknown) => Array.isArray(v) ? v.map(record) : [];
export const text = (v: unknown) => typeof v === 'string' ? v : typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : '';

/** refused: TikTok answered no. retry: nothing happened. uncertain: it may have happened. */
export class TikTokSocialError extends Error {
  constructor(message: string, public kind: 'refused' | 'retry' | 'uncertain' | 'permission' = 'refused') { super(message); }
}
/** TikTok writes some identifiers as numbers larger than JavaScript can hold: they become text before being read. */
export function readJson(raw: string): unknown {
  return JSON.parse(raw.replace(/"(?:[^"\\]|\\.)*"|-?\d{16,}(?![\d.eE])/g, found => found.startsWith('"') ? found : `"${found}"`));
}
const paused = [40016, 40100, 40132, 40133], lostAccess = [40001, 40102, 40104, 40105, 40106, 40113, 40119];
const clean = (t: string) => t.replace(/[\w.-]{32,}/g, '…').replace(/\s+/g, ' ').trim().slice(0, 200);

/** Some servers answer in one event of a stream instead of plain JSON. */
const body = (raw: string) => { const event = raw.split(/\r?\n/).filter(l => l.startsWith('data:')).at(-1); return readJson(event ? event.slice(5).trim() : raw); };

/** TikTok accepts six calls per second of each tool: they leave one at a time, a little apart. */
const turns = new Map<string, number>();
async function turn(key: string) {
  const now = Date.now(), at = Math.max(now, (turns.get(key) ?? 0) + 200);
  turns.set(key, at); if (turns.size > 500) for (const [k, v] of turns) if (v < now - 1000) turns.delete(k);
  if (at > now) await new Promise(ok => setTimeout(ok, at - now));
}

export async function callTikTokSocial(token: string, name: string, args: Row = {}, sending = false): Promise<Row> {
  const lost = () => new TikTokSocialError(sending ? 'O TikTok não respondeu. Confira na rede se saiu.' : 'O TikTok não respondeu. Tentaremos de novo.', sending ? 'uncertain' : 'retry');
  let response: Response, answer: Row;
  await turn(`${token.slice(-24)}:${name}`);
  try {
    response = await fetch(server, { method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  } catch { throw lost(); }
  if (response.status === 401 || response.status === 403) throw new TikTokSocialError('A autorização do TikTok venceu ou foi retirada. Conecte a conta de novo em Contas conectadas.', 'permission');
  if (response.status === 429) throw new TikTokSocialError('O TikTok pediu uma pausa. Tente de novo em alguns minutos.', 'retry');
  try { answer = record(body(await response.text())); } catch { throw response.status >= 400 && response.status < 500 ? new TikTokSocialError('O TikTok não aceitou o pedido.') : lost(); }
  if (answer.error) throw response.status >= 500 ? lost() : new TikTokSocialError(`O TikTok não aceitou: ${clean(text(record(answer.error).message)) || 'sem explicação'}`);
  const result = record(answer.result), said = text(rows(result.content).find(c => c.type === 'text')?.text); let inside: Row;
  try { inside = record(readJson(said)); } catch { throw result.isError ? new TikTokSocialError(`O TikTok não aceitou: ${clean(said) || 'sem explicação'}`) : lost(); }
  const code = Number(inside.code);
  if (code === 0 && !result.isError) return record(inside.data);
  if (paused.includes(code)) throw new TikTokSocialError('O TikTok pediu uma pausa. Tente de novo em alguns minutos.', 'retry');
  if (lostAccess.includes(code)) throw new TikTokSocialError('O TikTok não autorizou esta conta. Conecte de novo em Contas conectadas.', 'permission');
  if (code >= 50000 || !Number.isFinite(code)) throw lost();
  throw new TikTokSocialError(`O TikTok não aceitou: ${clean(text(inside.message)) || `erro ${code}`}`);
}

/** Registration, authorization, renewal and end of the access. */
const oauth = `${server}/oauth/tiktok`;
export const tiktokSocialAuthorizeUrl = (clientId: string, redirectUri: string, state: string, challenge: string) => {
  const url = new URL(`${oauth}/authorize`);
  for (const [k, v] of Object.entries({ response_type: 'code', resource: server, client_id: clientId, redirect_uri: redirectUri, state, code_challenge: challenge, code_challenge_method: 'S256' })) url.searchParams.set(k, v);
  return url.toString();
};
export async function registerTikTokSocialApp(redirectUri: string) {
  const response = await fetch(`${oauth}/register`, { method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_name: 'ConnectyHub', redirect_uris: [redirectUri], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }) }).catch(() => null);
  const id = text(record(await response?.json().catch(() => null)).client_id);
  if (!response?.ok || !id || id.length > 500) throw Error('O TikTok não registrou a conexão. Tente de novo em alguns minutos.');
  return id;
}
export type TikTokSocialTokens = { accessToken: string; refreshToken: string; expiresAt: number; scopes: string[]; openId: string };
export async function tiktokSocialTokens(fields: Record<string, string>, before?: TikTokSocialTokens): Promise<TikTokSocialTokens> {
  const response = await fetch(`${oauth}/token`, { method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields) }).catch(() => null);
  if (!response || response.status === 429 || response.status >= 500) throw new TikTokSocialError('O TikTok não respondeu. Tente de novo em alguns minutos.', 'retry');
  const data = record(await response.json().catch(() => null)), accessToken = text(data.access_token), refreshToken = text(data.refresh_token) || before?.refreshToken || '', seconds = Number(data.expires_in);
  if (!response.ok || !accessToken || !refreshToken) throw new TikTokSocialError('O TikTok não entregou a autorização. Conecte a conta de novo.', 'permission');
  return { accessToken, refreshToken, expiresAt: Date.now() + (seconds > 0 ? seconds : 3600) * 1000, scopes: text(data.scope).split(/[\s,]+/).filter(Boolean).slice(0, 50), openId: text(data.open_id) || before?.openId || '' };
}
export const revokeTikTokSocial = (clientId: string, token: string, hint: 'access_token' | 'refresh_token') => fetch(`${oauth}/revoke`, { method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token, token_type_hint: hint, client_id: clientId }) }).then(r => r.ok, () => false);
