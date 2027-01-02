import { PGlite } from '@electric-sql/pglite';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
import { pgliteClient } from './helpers/pglite-client';
import * as model from '@/lib/social/comments-model';

const org = '11111111-1111-4111-8111-111111111111', link = '22222222-2222-4222-8222-222222222222', agent = '33333333-3333-4333-8333-333333333333', user = '44444444-4444-4444-8444-444444444444';
const force = 'https://www.googleapis.com/auth/youtube.force-ssl';
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
   create table social_connections(id uuid primary key,organization_id uuid,provider text,status text,scopes text[],accounts jsonb,selected_account_id text);`);
  await db.exec(`create table social_post_comments(network text constraint social_post_comments_network_check check(true));create table social_comment_promises(network text constraint social_comment_promises_network_check check(true));`);
  for (const f of ['0387_social_comments', '0397_tiktok_social']) await db.exec(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'));
}, 60000);
afterAll(() => db.close());
beforeEach(() => db.exec(`delete from organizations;delete from social_connections;insert into organizations values('${org}');
  insert into social_connections values('${link}','${org}','youtube','connected','{${force}}','[{"id":"canal","name":"Meu canal"}]','canal')`));

const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const comment = (id: string, extra: Partial<model.NetworkComment> = {}): model.NetworkComment => ({ id, postId: 'video01', postTitle: 'Meu vídeo', parentId: null, author: 'Ana', text: 'Qual o preço?', permalink: null, canReply: true, publishedAt: ago(1), ownerReply: null, ...extra });
class CommentNetworkError extends Error { constructor(m: string, public kind = 'refused') { super(m); } }
function setup(options: { read?: () => model.NetworkComment[]; send?: (id: string, text: string) => string; write?: (text: string) => unknown; account?: string; scopes?: string[]; off?: string[] } = {}) {
  const base = pgliteClient(db), client = { ...base, rpc: async (_n: string, a: { p_limit: number; p_lease: string }) => ({ data: (await db.query('select * from claim_social_comments($1,$2)', [a.p_limit, a.p_lease])).rows, error: null }) };
  const send = vi.fn(async (_n: string, _t: string, _a: string, c: { id: string }, text: string) => options.send ? options.send(c.id, text) : 'resposta1');
  const write = vi.fn(async (i: { comment: { text: string } }) => options.write ? options.write(i.comment.text) : { answer: true, text: 'Oi, Ana! O valor está no catálogo.' });
  const api = serverModuleHarness<typeof import('@/lib/social/comments')>('src/lib/social/comments.ts', {
    'node:crypto': crypto, './comments-model': model, '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: async () => {} },
    './comment-agent': { commentAgents: async () => [{ id: agent, name: 'Agente', persona_name: 'Bia' }], writeCommentReply: write },
    './comment-networks': { CommentNetworkError, readNetworkComments: async () => options.read?.() ?? [], sendCommentReply: send },
    './post-comments': { postsWithCommentsOff: async () => new Set(options.off ?? []) },
    './provider-availability': { socialCommentsEnabled: () => true },
    '@/lib/tiktok-social/comments': {}, '@/lib/tiktok-social/connection': { missingTikTokCommentScopes: () => [] },
    './publishers': { socialToken: async () => ({ token: 't', accountId: options.account ?? 'canal', connectionId: link, scopes: options.scopes ?? [force] }) },
  });
  return { api, client: client as never, send, write };
}
const rows = async () => (await db.query<Record<string, unknown>>('select * from social_comments order by comment_id')).rows;
const due = () => db.exec("update social_comment_settings set next_at=now()");
const on = async (s: ReturnType<typeof setup>, mode: string) => { await s.api.saveCommentSettings(s.client, org, user, 'youtube', { mode, agentId: agent, consent: mode === 'auto' }); await db.exec("update social_comment_settings set answer_since=now()-interval '10 minutes'"); };

it('automático só com autorização, só o que é novo e nunca duas vezes', async () => {
  const s = setup({ read: () => [comment('c1'), comment('c2', { publishedAt: ago(600) }), comment('c3', { parentId: 'c1' }), comment('c4', { ownerReply: { id: 'r', text: 'Já respondi', at: ago(1) } })] });
  await expect(s.api.saveCommentSettings(s.client, org, user, 'youtube', { mode: 'auto', agentId: agent })).rejects.toThrow(/Autorize/);
  await on(s, 'auto');
  expect(await s.api.runDueComments(s.client)).toEqual({ accounts: 1, answered: 1, drafts: 0, failed: 0 });
  expect((await rows()).map(r => [r.comment_id, r.state, r.reply_by])).toEqual([['c1', 'answered', 'agent'], ['c2', 'open', null], ['c3', 'open', null], ['c4', 'answered', 'network']]);
  await due(); await s.api.runDueComments(s.client);
  expect(s.send).toHaveBeenCalledTimes(1);
});
it('com aprovação espera a pessoa, e o envio aprovado sai uma vez', async () => {
  const s = setup({ read: () => [comment('c1')] }); await on(s, 'approve');
  expect(await s.api.runDueComments(s.client)).toMatchObject({ answered: 0, drafts: 1 });
  expect(s.send).not.toHaveBeenCalled(); expect((await rows())[0]).toMatchObject({ state: 'draft', reply_text: 'Oi, Ana! O valor está no catálogo.' });
  const both = await Promise.allSettled([s.api.replyAsPerson(s.client, org, 'youtube', 'c1', 'Oi!', 'u1'), s.api.replyAsPerson(s.client, org, 'youtube', 'c1', 'Oi!', 'u1')]);
  expect(both.filter(r => r.status === 'fulfilled')).toHaveLength(1); expect(s.send).toHaveBeenCalledTimes(1);
  expect((await rows())[0]).toMatchObject({ state: 'answered', reply_text: 'Oi!', reply_by: 'person' });
});
it('propaganda fica sem resposta e link do agente espera conferência', async () => {
  const s = setup({ read: () => [comment('c1', { text: 'ganhe dinheiro', publishedAt: ago(3) }), comment('c2')], write: t => t === 'ganhe dinheiro' ? { answer: false, reason: 'Propaganda' } : { answer: true, text: 'Veja em https://x.com', strange: true } }); await on(s, 'auto');
  expect(await s.api.runDueComments(s.client)).toMatchObject({ answered: 0, drafts: 1 }); expect(s.send).not.toHaveBeenCalled();
  expect((await rows()).map(r => [r.state, r.note])).toEqual([['skipped', 'Propaganda'], ['draft', 'A resposta tem um link que não é o seu: confira antes de enviar.']]);
});
it('sem confirmação da rede não repete; limite devolve para a fila', async () => {
  const s = setup({ read: () => [comment('c1')], send: () => { throw new CommentNetworkError('não respondeu', 'uncertain'); } }); await on(s, 'auto');
  expect(await s.api.runDueComments(s.client)).toMatchObject({ failed: 1 }); expect((await rows())[0].state).toBe('uncertain');
  await due(); await s.api.runDueComments(s.client); expect(s.send).toHaveBeenCalledTimes(1);
  await expect(s.api.replyAsPerson(s.client, org, 'youtube', 'c1', 'Oi', 'u1')).rejects.toThrow(/já pode ter saído/);
  // The next reading finds the answer on the network and settles it.
  const later = setup({ read: () => [comment('c1', { ownerReply: { id: 'r9', text: 'Oi, Ana!', at: ago(1) } })] }); await later.api.syncComments(later.client, org, 'youtube');
  expect((await rows())[0]).toMatchObject({ state: 'answered', reply_id: 'r9', reply_by: 'agent' });
});
it('respeita o limite diário', async () => {
  const s = setup({ read: () => [comment('c1')] }); await s.api.syncComments(s.client, org, 'youtube');
  await db.exec(`insert into social_comments(organization_id,network,comment_id,connection_id,account_id,post_id,published_at,state,reply_by,replied_at) select '${org}','youtube','z'||n,'${link}','canal','v',now()-interval '1 day','answered','agent',now() from generate_series(1,30) n`);
  await expect(s.api.replyAsPerson(s.client, org, 'youtube', 'c1', 'Oi', 'u1')).rejects.toThrow(/Limite de 30/); expect(s.send).not.toHaveBeenCalled();
});
it('trocar de canal apaga a autorização; desconectar apaga os comentários', async () => {
  const s = setup({ read: () => [comment('c1')] }); await on(s, 'auto'); await s.api.syncComments(s.client, org, 'youtube');
  const other = setup({ account: 'outro' }); await other.api.syncComments(other.client, org, 'youtube');
  expect((await db.query('select mode,account_id,consent_at from social_comment_settings')).rows).toEqual([{ mode: 'off', account_id: 'outro', consent_at: null }]); expect(await rows()).toEqual([]);
  await s.api.syncComments(s.client, org, 'youtube'); expect(await rows()).toHaveLength(1);
  await db.exec('delete from social_connections'); expect(await rows()).toEqual([]);
});
it('sem a permissão da rede pede para reconectar e nada é lido', async () => {
  const s = setup({ scopes: [] }); await expect(s.api.syncComments(s.client, org, 'youtube')).rejects.toThrow(/Reconecte o YouTube/);
});
it('desligar durante a escrita impede o envio', async () => {
  const s = setup({ read: () => [comment('c1')] }); await on(s, 'auto');
  s.write.mockImplementationOnce(async () => { await s.api.saveCommentSettings(s.client, org, user, 'youtube', { mode: 'off' }); return { answer: true, text: 'Oi!' }; });
  await s.api.runDueComments(s.client); expect(s.send).not.toHaveBeenCalled(); expect((await rows())[0].state).toBe('draft');
});

function networks(answer: (method: string, url: URL, body: Record<string, unknown> | null) => unknown) {
  const fetch = vi.fn(async (u: string, i: RequestInit) => { const r = answer(i.method!, new URL(u), i.body ? JSON.parse(String(i.body)) : null); return r instanceof Response ? r : Response.json(r); });
  return { api: serverModuleHarness<typeof import('@/lib/social/comment-networks')>('src/lib/social/comment-networks.ts', {}, [], { fetch, setTimeout }), fetch };
}
it('YouTube: lê, reconhece a resposta do canal e responde dentro da conversa', async () => {
  const snippet = (who: string, text: string) => ({ authorChannelId: { value: who }, authorDisplayName: who, textDisplay: text, publishedAt: ago(5) });
  const { api } = networks((method, url, body) => {
    if (method === 'POST') { expect(body).toEqual({ snippet: { parentId: 'topo1', textOriginal: 'Oi' } }); return { id: 'nova' }; }
    if (url.pathname.endsWith('/commentThreads')) return { items: [
      { snippet: { channelId: 'canal', videoId: 'video01', canReply: true, totalReplyCount: 7, topLevelComment: { id: 'topo1', snippet: snippet('ana', 'Oi') } }, replies: { comments: [{ id: 'topo1.a', snippet: snippet('beto', 'eu também') }] } },
      { snippet: { channelId: 'outro', videoId: 'video99', topLevelComment: { id: 'alheio', snippet: snippet('ana', 'x') } } }] };
    if (url.pathname.endsWith('/comments')) return { items: [{ id: 'topo1.a', snippet: snippet('beto', 'eu também') }, { id: 'topo1.b', snippet: snippet('canal', 'Obrigado!') }] };
    return { items: [{ id: 'video01', snippet: { title: 'Meu vídeo' } }] };
  });
  const read = await api.readNetworkComments('youtube', 't', 'canal', 0);
  expect(read.map(c => [c.id, c.parentId, c.ownerReply?.text ?? null, c.postTitle])).toEqual([['topo1', null, 'Obrigado!', 'Meu vídeo'], ['topo1.a', 'topo1', null, 'Meu vídeo']]);
  expect(await api.sendCommentReply('youtube', 't', 'canal', { id: 'topo1.a', parentId: 'topo1' }, 'Oi')).toBe('nova');
});
it('Threads: separa o próprio, as conversas e publica pela caixa pronta', async () => {
  let checks = 0;
  const { api } = networks((method, url, body) => {
    if (url.pathname.endsWith('/conversation')) return { data: [
      { id: '11', text: 'Lindo', username: 'ana', timestamp: ago(9), replied_to: { id: '1' } }, { id: '12', text: 'Valeu', timestamp: ago(8), is_reply_owned_by_me: true, replied_to: { id: '11' } },
      { id: '13', text: 'Concordo', username: 'beto', timestamp: ago(7), replied_to: { id: '11' } }, { id: '14', text: 'feio', username: 'z', timestamp: ago(7), replied_to: { id: '1' }, hide_status: 'HIDDEN' }] };
    if (method === 'POST' && url.pathname.endsWith('/threads')) { expect(body).toEqual({ media_type: 'TEXT', text: 'Oi', reply_to_id: '13' }); return { id: '900' }; }
    if (method === 'POST') { expect(body).toEqual({ creation_id: '900' }); return { id: '901' }; }
    if (url.pathname.endsWith('/900')) return { status: checks++ ? 'FINISHED' : 'IN_PROGRESS' };
    return { data: [{ id: '1', text: 'Post', timestamp: ago(60) }] };
  });
  expect((await api.readNetworkComments('threads', 't', '7', 0)).map(c => [c.id, c.parentId, c.ownerReply?.text ?? null])).toEqual([['11', null, 'Valeu'], ['13', '11', null]]);
  expect(await api.sendCommentReply('threads', 't', '7', { id: '13', parentId: '11' }, 'Oi', async () => {})).toBe('901');
});
it('separa falta de permissão, limite, recusa e envio sem confirmação', async () => {
  const kind = async (answer: () => unknown) => networks(answer).api.sendCommentReply('youtube', 't', 'canal', { id: 'topo1', parentId: null }, 'Oi').then(() => 'ok', (e: { kind: string }) => e.kind);
  const refused = (status: number, reason: string) => () => Response.json({ error: { code: status, errors: [{ reason }] } }, { status });
  expect(await kind(refused(403, 'quotaExceeded'))).toBe('retry'); expect(await kind(refused(403, 'insufficientPermissions'))).toBe('permission'); expect(await kind(refused(403, 'commentsDisabled'))).toBe('refused');
  expect(await kind(() => new Response('', { status: 503 }))).toBe('uncertain'); expect(await kind(() => { throw Error('rede'); })).toBe('uncertain');
});
it('não responde a publicação em que o dono desligou os comentários', async () => {
  const s = setup({ read: () => [comment('c1'), comment('c2', { postId: 'video02' })], off: ['video01'] }); await on(s, 'auto');
  expect(await s.api.runDueComments(s.client)).toMatchObject({ answered: 1 });
  expect((await rows()).map(r => [r.comment_id, r.state])).toEqual([['c1', 'open'], ['c2', 'answered']]);
});
