import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { pgliteClient } from './helpers/pglite-client';

vi.mock('server-only', () => ({}));
const org = '11111111-1111-4111-8111-111111111111', other = '99999999-9999-4999-8999-999999999999', user = '44444444-4444-4444-8444-444444444444', agent = '33333333-3333-4333-8333-333333333333';
vi.mock('@/lib/meta/organic-publishing-access', () => ({ assertOrganicPublishingAccess: async () => {} }));
vi.mock('@/lib/social/comment-agent', () => ({ commentAgents: async () => [{ id: '33333333-3333-4333-8333-333333333333', name: 'Agente', persona_name: 'Bia' }], writeCommentReply: async () => ({ answer: true, text: 'Oi! Chama a gente.' }) }));
vi.mock('@/lib/social/comment-care', () => ({ closePromise: vi.fn(), isPromised: async () => false, keepPromise: vi.fn(), talkWay: async () => null }));
vi.mock('@/lib/social/post-comments', () => ({ postsWithCommentsOff: async () => new Set() }));
vi.mock('@/lib/social/publishers', () => ({ socialToken: async () => { throw Error('não usa a conexão de publicar'); } }));
vi.mock('@/lib/client-os/guided-oauth', () => ({ getAppBaseUrl: () => 'https://painel.test' }));
vi.mock('@/lib/security/credentials-crypto', () => ({ encryptCredentialValue: (v: string) => `x${v}`, decryptCredentialValue: (v: string) => v.slice(1) }));

let db: PGlite, calls: { name: string; args: Record<string, unknown>; token: string }[] = [], forms: Record<string, string>[] = [], answer: (name: string, args: Record<string, unknown>) => unknown = () => ({});
let tokenStatus = 200;
const now = Date.now(), unix = (minutes: number) => String(Math.floor((now - minutes * 60000) / 1000));
const reply = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
beforeAll(async () => {
  process.env.TIKTOK_COMMENTS_ORGANIZATIONS = org;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/register')) return reply({ client_id: 'app-publico' });
    if (url.endsWith('/token')) { const form = Object.fromEntries(init.body as URLSearchParams); forms.push(form); return tokenStatus === 200 ? reply({ access_token: `acesso${forms.length}`, refresh_token: `renova${forms.length}`, expires_in: 86400, scope: 'comment.list comment.list.manage user.insights' }) : reply({ error: 'x' }, tokenStatus); }
    if (url.endsWith('/revoke')) return reply({});
    const body = JSON.parse(String(init.body)), { name, arguments: args } = body.params; calls.push({ name, args, token: String((init.headers as Record<string, string>).Authorization) });
    const made = answer(name, args); if (made instanceof Response) return made;
    return reply({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: typeof made === 'string' ? made : JSON.stringify({ code: 0, message: 'OK', data: made }) }] } });
  });
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
   create table social_connections(id uuid primary key,organization_id uuid,provider text,status text,scopes text[],accounts jsonb,selected_account_id text);create table maintenance_audit_logs(actor_id uuid,event_type text,target_table text,metadata jsonb);
   create table social_remote_posts(organization_id uuid,network text,account_id text,external_id text);
   create table social_post_comments(network text constraint social_post_comments_network_check check(network in ('instagram','facebook','youtube','threads')));
   create table social_comment_promises(organization_id uuid,network text constraint social_comment_promises_network_check check(network in ('instagram','facebook','youtube','threads')));`);
  for (const f of ['0387_social_comments', '0397_tiktok_social']) await db.exec(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'));
  await db.exec('alter table tiktok_social_connections alter scopes drop default, alter scopes type jsonb using to_jsonb(scopes), alter scopes set default \'[]\'');
}, 60000);
afterAll(() => { vi.unstubAllGlobals(); delete process.env.TIKTOK_COMMENTS_ORGANIZATIONS; return db.close(); });
beforeEach(async () => { calls = []; forms = []; tokenStatus = 200; answer = name => name === 'account_user_get' ? { username: 'minhaloja', display_name: 'Minha Loja' } : {}; await db.exec(`delete from organizations;delete from tiktok_social_apps;delete from social_remote_posts;insert into organizations values('${org}'),('${other}')`); });
const client = () => pgliteClient(db) as never;
const load = async () => ({ c: await import('@/lib/tiktok-social/connection'), m: await import('@/lib/social/comments'), x: await import('@/lib/tiktok-social/client'), n: await import('@/lib/tiktok-social/numbers') });
const connect = async () => { const { c } = await load(), { state } = await c.startTikTokSocial(client(), org, user, 'admin'), got = await c.claimTikTokSocialAttempt(client(), state, user); await c.finishTikTokSocial(client(), org, user, 'codigo', got.verifier); };
const video = { item_id: '7000000000000000001', create_time: unix(5000), caption: 'Meu vídeo', share_url: 'https://www.tiktok.com/@minhaloja/video/7000000000000000001', comments: 2 };

it('a autorização usa uma chave de uso único e só a empresa liberada pode começar', async () => {
  const { c } = await load();
  await expect(c.startTikTokSocial(client(), other, user, 'client')).rejects.toThrow(/liberados/);
  const { url, state } = await c.startTikTokSocial(client(), org, user, 'admin'), q = new URL(url).searchParams;
  expect([q.get('client_id'), q.get('code_challenge_method'), q.get('state'), q.get('redirect_uri')]).toEqual(['app-publico', 'S256', state, 'https://painel.test/api/dashboard/social/tiktok-social/callback']);
  expect(JSON.stringify((await db.query('select * from tiktok_social_connections')).rows)).not.toContain(state);
  await expect(c.claimTikTokSocialAttempt(client(), state, agent)).rejects.toThrow(/expirada/);
  const got = await c.claimTikTokSocialAttempt(client(), state, user); expect(got.shell).toBe('admin');
  await expect(c.claimTikTokSocialAttempt(client(), state, user)).rejects.toThrow(/expirada/);
  await c.finishTikTokSocial(client(), org, user, 'codigo', got.verifier);
  expect(forms[0]).toMatchObject({ grant_type: 'authorization_code', code_verifier: got.verifier });
  expect(await c.tiktokSocialView(client(), org)).toMatchObject({ available: true, status: 'connected', account: '@minhaloja' });
  expect((await c.tiktokSocialView(client(), other)).available).toBe(false);
});
it('renova uma vez só mesmo com dois pedidos juntos, e pede nova conexão quando o TikTok recusa', async () => {
  const { c } = await load(); await connect();
  const expire = async () => { const r = (await db.query<{ encrypted_tokens: string }>('select encrypted_tokens from tiktok_social_connections')).rows[0], t = JSON.parse(r.encrypted_tokens.slice(1)); await db.query('update tiktok_social_connections set encrypted_tokens=$1', [`x${JSON.stringify({ ...t, expiresAt: Date.now() - 1000 })}`]); };
  await expire(); const both = await Promise.all([c.tiktokSocialToken(client(), org), c.tiktokSocialToken(client(), org)]);
  expect(forms.filter(f => f.grant_type === 'refresh_token')).toHaveLength(1); expect(both[0].token).toBe(both[1].token);
  await expire(); tokenStatus = 500; await expect(c.tiktokSocialToken(client(), org)).rejects.toMatchObject({ kind: 'retry' });
  expect((await c.tiktokSocialView(client(), org)).status).toBe('connected');
  tokenStatus = 400; await expect(c.tiktokSocialToken(client(), org)).rejects.toMatchObject({ kind: 'permission' });
  expect((await c.tiktokSocialView(client(), org)).status).toBe('reconnect');
}, 20000);
it('lê, responde na conversa certa e nunca repete um envio sem confirmação', async () => {
  const { m } = await load(); await connect();
  // As TikTok writes: numbers longer than JavaScript can hold.
  const list = `{"code":0,"message":"OK","data":{"comments":[{"comment_id":7100000000000000123,"video_id":7000000000000000001,"create_time":"${unix(3)}","text":"Quanto \\"custa\\" 7100000000000000999?","owner":false,"liked":false,"display_name":"Ana","replies":1,"reply_list":[{"comment_id":7100000000000000777,"create_time":"${unix(1)}","text":"Também quero","owner":false,"username":"leo"}]},
    {"comment_id":7100000000000000200,"video_id":7000000000000000001,"create_time":"${unix(4)}","text":"Lindo","owner":false,"liked":true,"username":"bia","replies":1,"reply_list":[{"comment_id":7100000000000000201,"create_time":"${unix(2)}","text":"Obrigado!","owner":true}]}],"has_more":false}}`;
  let send: unknown = { comment_id: '7200000000000000001' };
  answer = name => name === 'account_user_post_list_get' ? { videos: [video], has_more: false } : name === 'account_user_comment_list_get' ? list : name === 'account_user_comment_reply_create' ? send : {};
  await m.saveCommentSettings(client(), org, user, 'tiktok', { mode: 'approve', agentId: agent });
  expect(await m.syncComments(client(), org, 'tiktok')).toMatchObject({ read: 3, fresh: 3 });
  const view = await m.commentsOverview(client(), org, true), mine = (id: string) => view.comments.find(c => c.comment_id === id)!;
  expect(view.networks.find(n => n.network === 'tiktok')).toMatchObject({ status: 'ready', account: '@minhaloja', mode: 'approve' });
  expect(mine('7100000000000000123')).toMatchObject({ text_content: 'Quanto "custa" 7100000000000000999?', post_title: 'Meu vídeo', permalink: video.share_url, state: 'open' });
  expect(mine('7100000000000000200')).toMatchObject({ state: 'answered', reply_by: 'network', liked: true });
  await m.replyAsPerson(client(), org, 'tiktok', '7100000000000000777', 'Oi, Leo!', user);
  expect(calls.at(-1)).toMatchObject({ name: 'account_user_comment_reply_create', args: { video_id: '7000000000000000001', comment_id: '7100000000000000123', text: 'Oi, Leo!' } });
  send = new Response('', { status: 502 });
  await expect(m.replyAsPerson(client(), org, 'tiktok', '7100000000000000123', 'Oi!', user)).rejects.toThrow(/Confira na rede/);
  await expect(m.replyAsPerson(client(), org, 'tiktok', '7100000000000000123', 'Oi!', user)).rejects.toThrow(/já pode ter saído/);
  await m.markTikTokComment(client(), org, '7100000000000000200', 'hide'); expect(calls.at(-1)).toMatchObject({ args: { action: 'HIDE', comment_id: '7100000000000000200' } });
  expect((await db.query("select hidden,state from social_comments where comment_id='7100000000000000200'")).rows[0]).toEqual({ hidden: true, state: 'answered' });
  await expect(db.exec("update social_comments set tiktok_connection_id=null")).rejects.toThrow();
});
it('recusa, limite e queda viram avisos diferentes, sem mostrar chaves', async () => {
  const { x } = await load(), ask = (sending = false) => x.callTikTokSocial('t', 'tool', {}, sending).catch(e => [e.kind, e.message]) as Promise<string[]>;
  answer = () => '{"code":40100,"message":"Too many"}'; expect((await ask())[0]).toBe('retry');
  answer = () => '{"code":40105,"message":"Access token is incorrect"}'; expect((await ask())[0]).toBe('permission');
  answer = () => `{"code":40002,"message":"bad ${'k'.repeat(40)}"}`; const [kind, said] = await ask(); expect(kind).toBe('refused'); expect(said).not.toContain('kkkk');
  answer = () => new Response('', { status: 503 }); expect([(await ask())[0], (await ask(true))[0]]).toEqual(['retry', 'uncertain']);
  answer = () => new Response('event: message\ndata: {"result":{"content":[{"type":"text","text":"{\\"code\\":0,\\"data\\":{\\"a\\":1}}"}]}}\n\n'); expect(await ask()).toEqual({ a: 1 });
}, 20000);
it('os números só entram se um vídeo prova que é a mesma conta, e sem os dias ainda abertos', async () => {
  const { n } = await load(); await connect(); const day = (ago: number) => new Date(now - ago * 86400000).toISOString().slice(0, 10);
  answer = name => name === 'account_user_post_list_get' ? { videos: [video] } : { metrics: [{ date: day(1), video_views: 0 }, { date: day(3), video_views: 50, unique_video_views: 40, likes: 3, comments: 1, shares: 0, daily_new_followers: 2, daily_lost_followers: 1, followers_count: 90 }] };
  expect(await n.tiktokNumbersToken(client(), org, 'conta')).toBeNull();
  await db.exec(`insert into social_remote_posts values('${org}','tiktok','conta','${video.item_id}')`);
  const token = await n.tiktokNumbersToken(client(), org, 'conta'); expect(token).toBeTruthy();
  expect(await n.tiktokDays(token!)).toEqual([{ day: day(3), metrics: { views: 50, reach: 40, likes: 3, comments: 1, shares: 0, engagement: 4, gained: 2, lost: 1 }, followers: 90 }]);
});
it('desconectar retira a permissão e apaga o que veio do TikTok; cliente não lê a tabela', async () => {
  const { c, m } = await load(); await connect(); await m.saveCommentSettings(client(), org, user, 'tiktok', { mode: 'approve', agentId: agent });
  expect(await c.disconnectTikTokSocial(client(), org, user)).toEqual({ revoked: true });
  expect((await db.query('select 1 from social_comment_settings')).rows).toHaveLength(0);
  await db.exec('set role authenticated'); await expect(db.query('select * from tiktok_social_connections')).rejects.toThrow(); await db.exec('reset role');
});
