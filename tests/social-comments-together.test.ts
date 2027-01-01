import { PGlite } from '@electric-sql/pglite';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeAgentChannelConfig } from '@/lib/agents/multichannel';
import * as automations from '@/lib/meta/comment-automations';
import * as model from '@/lib/social/comments-model';
import * as choice from '@/lib/social/post-comments-model';
import { facebookNumbers } from '@/lib/social/content-groups-model';
import { serverModuleHarness } from './helpers/server-module-harness';
import { pgliteClient } from './helpers/pglite-client';

const org = '11111111-1111-4111-8111-111111111111', post = '55555555-5555-4555-8555-555555555555', bia = 'bia', leo = 'leo';
type Agent = { id: string; name: string; status: string; updated_at: string; metadata: Record<string, unknown> };
let agents: Agent[];
const everything = { available: true, reason: '', dispatchReady: true }, available = () => ({ instagram_comments: { ...everything }, facebook_comments: { ...everything }, instagram_direct: { ...everything }, facebook_messenger: { ...everything } });
let ready: ReturnType<typeof available>;
/** agent_registry in memory, with the same protection against two people saving at once. */
const registry = { from: () => { let values: Record<string, unknown> = {}; const where: Record<string, unknown> = {}; const q = { update: (v: Record<string, unknown>) => { values = v; return q; }, eq: (k: string, v: unknown) => { where[k] = v; return q; }, select: () => q,
  maybeSingle: async () => { const a = agents.find(x => x.id === where.id && x.updated_at === where.updated_at); if (a) Object.assign(a, values, { updated_at: a.updated_at + 'x' }); return { data: a ? { id: a.id } : null, error: null }; } }; return q; } };
const agentModule = { companyAgents: async () => structuredClone(agents), commentAgents: async () => structuredClone(agents.filter(a => a.status === 'active')) };
const availability = { loadAgentChannelAvailability: async () => ready };
const rules = serverModuleHarness<typeof import('@/lib/social/comment-rules')>('src/lib/social/comment-rules.ts', { './comment-agent': agentModule, './comments-model': model, '@/lib/meta/comment-automations': automations, '@/lib/agents/multichannel': { normalizeAgentChannelConfig }, '@/lib/agents/channel-availability-server': availability });
const rulesOf = (id: string) => automations.normalizeSocialAutomations(agents.find(a => a.id === id)!.metadata.social_automations).rules;
const enabled = (id: string, channel: 'instagram_comments' | 'facebook_comments') => normalizeAgentChannelConfig(agents.find(a => a.id === id)!.metadata.multichannel_config).channels[channel].enabled;
const want = { keywords: ['quero'], offer: 'o catálogo', text: 'Aqui está o catálogo.', buttonTitle: '', buttonUrl: '', publicReply: true, publicText: '', continueWithAgent: false, requireApproval: false };

beforeEach(() => { ready = available(); agents = [bia, leo].map(id => ({ id, name: id, status: 'active', updated_at: '1', metadata: { keep: 'isto' } })); });

describe('resposta automática da rede', () => {
  it('tem um agente só: trocar de agente leva a rede junto e não mexe nas automações', async () => {
    await rules.saveCommentRule(registry as never, org, bia, { ...want, id: 'r1', name: 'Catálogo', enabled: true, platform: 'instagram', trigger: 'keyword', postIds: [], action: 'private_message' });
    await expect(rules.saveNetworkMode(registry as never, org, 'instagram', { mode: 'auto', agentId: bia })).rejects.toThrow(/Autorize/);
    await rules.saveNetworkMode(registry as never, org, 'instagram', { mode: 'auto', agentId: bia, instruction: 'Seja breve', consent: true });
    await rules.saveNetworkMode(registry as never, org, 'instagram', { mode: 'approve', agentId: leo });
    expect(rulesOf(bia).map(r => r.id)).toEqual(['r1']); expect(rulesOf(leo).map(r => [r.id, r.requireApproval])).toEqual([['rede-instagram', true]]);
    const view = await rules.commentRules(registry as never, org);
    expect(view.networks[0]).toMatchObject({ network: 'instagram', mode: 'approve', agentId: leo, status: 'ready' }); expect(view.networks[1]).toMatchObject({ network: 'facebook', mode: 'off' });
    expect(view.rules.map(r => [r.id, r.agentId])).toEqual([['r1', bia]]);
    expect(agents[0].metadata.keep).toBe('isto');
    await rules.saveNetworkMode(registry as never, org, 'instagram', { mode: 'off' });
    expect(enabled(leo, 'instagram_comments')).toBe(false); expect(enabled(bia, 'instagram_comments')).toBe(true);
  });
  it('regra pública que já existia aparece como resposta da rede', async () => {
    agents[0].metadata.social_automations = { rules: [{ id: 'antiga', name: 'IA responde', enabled: true, platform: 'facebook', trigger: 'any_comment', action: 'public_ai', text: 'Oi', requireApproval: false }] };
    expect((await rules.commentRules(registry as never, org)).networks[1]).toMatchObject({ mode: 'auto', agentId: bia, instruction: 'Oi' });
  });
  it('não liga sem conexão, sem autorização de envio nem com o direct do agente desligado', async () => {
    const rule = { ...want, id: 'r', name: 'x', enabled: true, platform: 'instagram', trigger: 'keyword', action: 'private_message' };
    await expect(rules.saveCommentRule(registry as never, org, bia, { ...rule, continueWithAgent: true })).rejects.toThrow(/Instagram Direct/);
    ready.instagram_comments.dispatchReady = false; await expect(rules.saveCommentRule(registry as never, org, bia, rule)).rejects.toThrow(/Autorize as respostas/);
    ready.instagram_comments = { available: false, reason: 'Conclua a conexão.', dispatchReady: false }; await expect(rules.saveNetworkMode(registry as never, org, 'instagram', { mode: 'approve', agentId: bia })).rejects.toThrow('Conclua a conexão.');
    expect(rulesOf(bia)).toEqual([]);
  });
});

describe('um comentário, um tratamento', () => {
  const rule = (r: object) => ({ ...want, id: 'x', name: 'x', enabled: true, platform: 'facebook', trigger: 'keyword', postIds: [], action: 'private_message', ...r });
  const config = { rules: [rule({ id: 'rede', trigger: 'any_comment', action: 'public_ai' }), rule({ id: 'video', postIds: ['900'] })] };
  const match = (text: string, extra = {}) => automations.matchCommentAutomation(config, { channel: 'facebook_comments', text, postId: '1_2', ...extra })?.id;
  it('a resposta pedida naquele vídeo vence; o resto segue a rede; o outro número do vídeo também vale', () => {
    expect(match('QUERO!!', { postAliases: ['900'] })).toBe('video'); expect(match('lindo', { postAliases: ['900'] })).toBe('rede'); expect(match('quero')).toBe('rede');
    expect(facebookNumbers('https://www.facebook.com/reel/900/')).toEqual(['900']);
  });
  it('a parte pública não leva a mensagem nem o botão do direct', () => {
    const r = rule({ buttonTitle: 'Ver', buttonUrl: 'https://x.com/', publicText: 'Convide' });
    expect(automations.storedCommentAutomation(r, 'public')).toMatchObject({ action: 'public_ai', text: 'Convide', buttonUrl: '', continueWithAgent: false });
    expect(automations.storedCommentAutomation(r)).toMatchObject({ action: 'private_message', publicReply: true, buttonUrl: 'https://x.com/' });
  });
});

describe('escolha feita ao publicar', () => {
  let db: PGlite; let listed: string | null = null;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
     create table social_deliveries(organization_id uuid,post_id uuid,target text,status text,provider_id text,account_id text);create table content_pipeline_items(id uuid,organization_id uuid,metadata jsonb);`);
    await db.exec(readFileSync('supabase/migrations/0388_social_post_comments.sql', 'utf8'));
  }, 60000);
  afterAll(() => db.close());
  beforeEach(async () => { listed = null; await db.exec(`delete from organizations;delete from social_deliveries;delete from content_pipeline_items;insert into organizations values('${org}')`); });
  const posts = () => serverModuleHarness<typeof import('@/lib/social/post-comments')>('src/lib/social/post-comments.ts', { './comment-agent': agentModule, './comments-model': model, './post-comments-model': choice, './comment-rules': { ...rules, saveCommentRule: (_c: unknown, o: string, a: unknown, r: unknown) => rules.saveCommentRule(registry as never, o, a, r) },
    './facebook-identity': { listedFacebookPost: async () => listed }, '@/lib/agents/channel-availability-server': availability });
  const client = () => pgliteClient(db) as never;
  const published = (target: string, id: string) => db.query('insert into social_deliveries values($1,$2,$3,$4,$5,$6)', [org, post, target, 'published', id, 'conta']);
  const automation = { mode: 'automation', agentId: bia, ...want } as const;

  it('a automação espera a rede aceitar e vale só naquele vídeo, uma vez', async () => {
    const api = posts(); await api.keepPostComments(client(), org, post, 'Promoção', ['instagram', 'youtube'], automation);
    expect(await api.applyPostComments(client())).toEqual({ applied: 0 }); expect(rulesOf(bia)).toEqual([]);
    await published('instagram', '777'); expect(await api.applyPostComments(client())).toEqual({ applied: 1 }); expect(await api.applyPostComments(client())).toEqual({ applied: 0 });
    expect(rulesOf(bia)).toMatchObject([{ name: 'Promoção', platform: 'instagram', postIds: ['777'], keywords: ['quero'], publicReply: true, enabled: true }]);
  });
  it('desligado vale em todas as redes do post e pode ser religado', async () => {
    const api = posts(); await api.keepPostComments(client(), org, post, 'Vídeo', ['instagram', 'youtube', 'instagram_story'], { mode: 'off' });
    await published('youtube', 'yt1'); await api.applyPostComments(client());
    expect([...await api.postsWithCommentsOff(client(), org, 'youtube')]).toEqual(['yt1']); expect((await api.postCommentsView(client(), org)).off).toEqual([{ network: 'youtube', postId: 'yt1', title: 'Vídeo' }]);
    await api.setPostComments(client(), org, 'youtube', 'yt1', '', false); expect((await api.postsWithCommentsOff(client(), org, 'youtube')).size).toBe(0);
  });
  it('o vídeo do Facebook ganha o segundo número quando a Página é lida', async () => {
    const api = posts(); await api.keepPostComments(client(), org, post, 'Reel', ['facebook'], automation); await published('facebook', '900'); await api.applyPostComments(client());
    expect(rulesOf(bia)[0].postIds).toEqual(['900']); listed = '1_2'; await api.applyPostComments(client()); expect(rulesOf(bia)).toMatchObject([{ postIds: ['900', '1_2'] }]);
  });
  it('foto publicada pelo outro caminho também conta', async () => {
    const api = posts(); await api.keepPostComments(client(), org, post, 'Foto', ['instagram'], { mode: 'off' });
    await db.query('insert into content_pipeline_items values($1,$2,$3)', [post, org, JSON.stringify({ deliveries: [{ surface: 'instagram_feed', phase: 'published', id: '88', accountId: 'c' }] })]);
    await api.applyPostComments(client()); expect([...await api.postsWithCommentsOff(client(), org, 'instagram')]).toEqual(['88']);
  });
  it('não deixa publicar com uma automação que não funcionaria e mostra o que falhou depois', async () => {
    const api = posts(); ready.instagram_comments.dispatchReady = false;
    await expect(api.keepPostComments(client(), org, post, 'P', ['instagram'], automation)).rejects.toThrow(/Autorize/);
    ready = available(); await api.keepPostComments(client(), org, post, 'P', ['instagram'], automation); agents[0].status = 'paused'; await published('instagram', '7'); await api.applyPostComments(client());
    expect((await api.postCommentsView(client(), org)).problems[0]).toMatch(/^P: ./);
  });
  it('voltar para Normal antes de publicar apaga a escolha', async () => {
    const api = posts(); await api.keepPostComments(client(), org, post, 'P', ['instagram'], { mode: 'off' }); await api.keepPostComments(client(), org, post, 'P', ['instagram']);
    expect((await db.query('select 1 from social_post_comments')).rows).toHaveLength(0);
  });
  it('só aceita a escolha onde ela tem efeito', () => {
    expect(choice.parsePostComments(automation, ['youtube'])).toBeUndefined(); expect(choice.parsePostComments({ mode: 'off' }, ['instagram_story'])).toBeUndefined();
    expect(() => choice.parsePostComments({ ...automation, text: '' }, ['instagram'])).toThrow(); expect(() => choice.parsePostComments({ mode: 'outra' }, ['instagram'])).toThrow();
    expect(choice.parsePostComments({ ...automation, enabled: false, action: 'public_ai' }, ['instagram'])).toEqual(automation);
  });
});

describe('caixa de entrada: Instagram e Facebook', () => {
  const inbox = serverModuleHarness<typeof import('@/lib/social/meta-comments')>('src/lib/social/meta-comments.ts', { 'node:crypto': crypto, './comments-model': model, './comment-agent': agentModule, '@/lib/client-os/social-approvals': {}, '@/lib/meta/inbox-content': {}, '@/lib/meta/inbox-reply': {}, '@/lib/meta/social-agent-queue': { stableCommentRunId: vi.fn() } });
  const run = (run_status: string, metadata: object = {}) => ({ id: 'r', run_status, error_message: null, metadata: { comment_automation: { action: 'private_message' }, social_suggested_reply_text: 'Texto', ...metadata } });
  const sent = { meta_dispatch_status: 'sent', meta_dispatched_at: '2026-12-31T10:00:00Z' };
  it('mostra o direct e a resposta pública como partes do mesmo comentário', () => {
    expect(inbox.commentAnswer(undefined, undefined, undefined, false).state).toBe('open');
    expect(inbox.commentAnswer(run('completed', sent), undefined, undefined, false)).toMatchObject({ state: 'answered', direct_text: 'Texto', reply_text: null });
    expect(inbox.commentAnswer(run('completed', sent), run('completed', { ...sent, social_suggested_reply_text: 'Te mandei!' }), undefined, false)).toMatchObject({ state: 'answered', direct_text: 'Texto', reply_text: 'Te mandei!', reply_by: 'agent' });
    expect(inbox.commentAnswer(run('needs_approval'), undefined, undefined, false)).toMatchObject({ state: 'draft', private: true, reply_text: 'Texto' });
    expect(inbox.commentAnswer(run('completed', sent), run('failed'), undefined, false)).toMatchObject({ state: 'failed', note: expect.stringContaining('direct') });
  });
  it('a resposta da pessoa manda, e a que a rede não confirmou não se repete', () => {
    const manual = (delivery_status: string) => ({ conversation_id: 'c', text_content: 'Oi', occurred_at: '2026-12-31T10:00:00Z', payload: { delivery_status } });
    expect(inbox.commentAnswer(undefined, undefined, manual('sent'), false)).toMatchObject({ state: 'answered', reply_by: 'person' }); expect(inbox.commentAnswer(undefined, undefined, manual('uncertain'), false).state).toBe('uncertain'); expect(inbox.commentAnswer(undefined, undefined, manual('failed'), false).state).toBe('open');
    expect(inbox.commentAnswer(run('cancelled'), undefined, undefined, true).state).toBe('skipped');
  });
});
