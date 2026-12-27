import { PGlite } from '@electric-sql/pglite';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
import { pgliteClient } from './helpers/pglite-client';
import * as model from '@/lib/social/stories-model';
import type { ContentDelivery, ContentPost } from '@/lib/social/content-view';

const org = '11111111-1111-4111-8111-111111111111', meta = '33333333-3333-4333-8333-333333333333', wa = '44444444-4444-4444-8444-444444444444', post = '55555555-5555-4555-8555-555555555555', HOUR = 3600000;
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
   create table organization_integrations(id uuid primary key,organization_id uuid,provider_id text,status text,metadata jsonb);create table whatsapp_instances(id uuid primary key);
   create table whatsapp_outbound_deliveries(id uuid primary key default gen_random_uuid(),organization_id uuid,whatsapp_instance_id uuid,path text,status text,message_type text,text_content text,provider_message_id text,created_at timestamptz default now());
   create table social_deliveries(post_id uuid,organization_id uuid,target text,provider_id text,progress jsonb);`);
  await db.exec(readFileSync('supabase/migrations/0370_social_story_stats.sql', 'utf8'));
}, 60000);
afterAll(() => db.close());
beforeEach(() => db.exec(`delete from organizations;delete from organization_integrations;delete from whatsapp_instances;delete from whatsapp_outbound_deliveries;delete from social_deliveries;
  insert into organizations values('${org}');insert into whatsapp_instances values('${wa}');insert into organization_integrations values('${meta}','${org}','meta-ads','connected','{"facebook_page_id":"1","instagram_business_id":"2"}');`).then(() => undefined));

const readInsightValues = (v: { data: { name: string; values: { value: number }[] }[] }) => Object.fromEntries(v.data.map(r => [r.name, r.values[0].value]));
const refused = (code: number) => Object.assign(Error('não'), { cause: { code } });
function setup(graph: (path: string) => unknown, sent: unknown[] = []) {
  const real = pgliteClient(db) as { from: (n: string) => unknown; rpc?: unknown };
  const canned = (data: unknown[]) => { const q: Record<string, unknown> = {}; for (const k of ['select', 'eq', 'gte']) q[k] = () => q; q.limit = async () => ({ data, error: null }); return q; };
  const client = { from: (n: string) => n === 'social_deliveries' ? canned(sent) : n === 'content_pipeline_items' ? canned([]) : real.from(n),
    rpc: async (name: string, a?: { p_limit: number; p_lease: string }) => ({ data: name === 'refresh_status_stories' ? (await db.query<{ n: number }>('select refresh_status_stories() n')).rows[0].n : (await db.query('select * from claim_social_stories($1,$2)', [a!.p_limit, a!.p_lease])).rows, error: null }) } as never;
  const api = serverModuleHarness<typeof import('@/lib/social/stories')>('src/lib/social/stories.ts', {
    'node:crypto': crypto,
    '@/lib/meta/inbox-content': { graphId: (v: unknown) => typeof v === 'string' && /^\d+$/.test(v), inboxAsset: (_: unknown, n: string) => n === 'facebook' ? '1' : '2', loadInboxContext: async () => ({}), inboxGraph: async (_c: unknown, _n: string, path: string) => { const v = graph(path); if (v instanceof Error) throw v; return v; } },
    '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: async () => {} }, '@/lib/meta/content-metrics': { readInsightValues }, '@/lib/meta/ads-leads-context': { selectedMetaAsset: (m: Record<string, string>, k: string) => m[k] ?? '' },
    './insights-storage': { insightAuthorization: async (_: unknown, __: string, n: string) => ({ account: n === 'facebook' ? '1' : '2', integration: meta, connection: null }) },
    './performance-collect': { networkDay: () => '2026-12-27', shiftDay: (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10) }, './stories-model': model,
  });
  return { api, client };
}
const rows = async () => (await db.query<Record<string, unknown>>('select * from social_stories order by target,published_at')).rows;
const values = (o: Record<string, number>) => ({ data: Object.entries(o).map(([name, value]) => ({ name, values: [{ value }] })) });

it('lê o que está no ar, liga cada parte à publicação e guarda a evolução', async () => {
  const at = Math.floor(Date.now() / 1000) - 7200; let views = 12;
  const { api, client } = setup(path => path === '1/stories' ? { data: [{ post_id: '901', media_id: '801', status: 'published', creation_time: String(at), media_type: 'video' }, { post_id: '902', media_id: '802', status: 'published', creation_time: String(at + 60) }, { post_id: '900', media_id: '800', status: 'archived', creation_time: '1712021982' }] }
    : path === '901/insights' ? values({ story_media_view: views, story_total_media_view_unique: 9 }) : path === '902/insights' ? values({ story_media_view: 4 }) : path === '2/stories' ? { data: [{ id: '701', media_type: 'VIDEO', timestamp: new Date(at * 1000).toISOString() }] } : refused(10),
    [{ post_id: post, provider_id: '801', parts: { ids: ['801', '802'], total: 2 }, social_posts: { draft: { title: 'Meu vídeo' } } }]);
  expect(await api.runDueStories(client)).toMatchObject({ profiles: 2, live: 3, failed: 0 });
  let all = await rows();
  expect(all.map(r => [r.target, r.story_id, r.part, r.parts, r.state, r.metrics])).toEqual([
    ['facebook_story', '801', 1, 2, 'ready', { views: 12, reach: 9 }], ['facebook_story', '802', 2, 2, 'ready', { views: 4 }],
    // Hidden by Instagram because few people saw it: known, and never a zero.
    ['instagram_story', '701', 1, 1, 'few', {}]]);
  expect(all[0]).toMatchObject({ post_id: post, title: 'Meu vídeo' }); expect(all[2].post_id).toBeNull();
  // Nobody is due before its hour.
  expect(await api.runDueStories(client)).toMatchObject({ profiles: 0 });
  views = 30; await db.exec("update social_story_state set next_at=now()"); await api.runDueStories(client); all = await rows();
  expect(all[0].metrics).toEqual({ views: 30, reach: 9 }); expect((all[0].curve as unknown[]).length).toBe(2);
});
it('uma falha não apaga o que já se sabia e tenta de novo', async () => {
  const at = new Date(Date.now() - HOUR).toISOString(); let ok = true;
  const { api, client } = setup(path => path === '1/stories' ? { data: [] } : path === '2/stories' ? { data: [{ id: '701', timestamp: at }] } : ok ? values({ views: 20 }) : refused(190));
  await api.runDueStories(client); ok = false; await db.exec('update social_story_state set next_at=now()'); await api.runDueStories(client);
  expect((await rows())[0]).toMatchObject({ state: 'ready', metrics: { views: 20 } });
});
it('volta em uma hora, ou pouco antes de o Story sair do ar', () => {
  const { api } = setup(() => ({})), now = Date.parse('2026-12-27T12:00:00Z'), after = (iso: string | null) => (Date.parse(api.nextStoryReading(iso, now)) - now) / 60000;
  expect([after(null), after('2026-12-28T10:00:00Z'), after('2026-12-27T12:40:00Z'), after('2026-12-27T12:14:00Z')]).toEqual([60, 60, 28, 5]);
});

it('conta cada pessoa uma vez no Status e liga as partes', async () => {
  const { api, client } = setup(() => ({ data: [] })), instance = { id: wa, organization_id: org };
  await db.exec(`insert into whatsapp_outbound_deliveries(organization_id,whatsapp_instance_id,path,status,text_content,provider_message_id) values('${org}','${wa}','/send/status','sent','Oi','AAAA1111'),('${org}','${wa}','/send/status','sent','','AAAA2222'),('${org}','${wa}','/send/status','failed','','AAAA3333');
    insert into social_deliveries values('${post}','${org}','whatsapp_status','AAAA1111','{"parts":{"ids":["AAAA1111","AAAA2222"],"cuts":[0,20,40]}}');`);
  const receipt = (sender: string, id: string, Type = 'Read') => api.readStatusReceipt({ event: { Chat: 'status@broadcast', Type, IsFromMe: false, sender_pn: sender, MessageIDs: [id] } })!;
  for (const [who, id] of [['551@s.whatsapp.net', 'AAAA1111'], ['551:12@s.whatsapp.net', 'AAAA1111'], ['552@s.whatsapp.net', 'AAAA1111'], ['551@s.whatsapp.net', 'AAAA2222']]) await api.recordStatusReceipt(client, instance, receipt(who, id));
  await api.recordStatusReceipt(client, instance, receipt('559@s.whatsapp.net', 'AAAA1111', 'Delivered'));
  await api.runDueStories(client); await api.runDueStories(client);
  expect((await rows()).map(r => [r.story_id, r.post_id, r.part, r.parts, (r.metrics as { views?: number }).views]).sort()).toEqual([['AAAA1111', post, 1, 2, 2], ['AAAA2222', post, 2, 2, 1]]);
  expect((await db.query<{ viewer: string }>('select viewer from whatsapp_status_viewers')).rows.every(r => /^[a-f0-9]{64}$/.test(r.viewer))).toBe(true);
});
it('só trata como visto de Status o que é de Status', () => {
  const { api } = setup(() => ({}));
  expect(api.readStatusReceipt({ event: { Chat: '551@s.whatsapp.net', Type: 'Read', MessageIDs: ['AAAA1111'] } })).toBeNull();
  expect(api.readStatusReceipt({ event: { chatid: 'status@broadcast', Receipts: [{ state: 'Read', participant: '5@lid', participant_pn: '551@s.whatsapp.net' }, { state: 'Delivered', participant: '552@s.whatsapp.net' }], MessageIDs: ['AAAA1111'] } })).toEqual({ ids: ['AAAA1111'], viewers: ['551@s.whatsapp.net'] });
});
it('guarda o Status postado à mão no celular', async () => {
  const { api, client } = setup(() => ({}));
  const message = { fromMe: true, messageid: 'BBBB1111', messageTimestamp: Date.now() - HOUR, messageType: 'ImageMessage', text: 'Promo' };
  await api.recordOwnStatus(client, { id: wa, organization_id: org }, message); await api.recordOwnStatus(client, { id: wa, organization_id: org }, { ...message, fromMe: false, messageid: 'BBBB2222' });
  expect((await rows()).map(r => [r.story_id, r.title, r.post_id])).toEqual([['BBBB1111', 'Promo', null]]);
});
it('ninguém além do servidor lê as fichas', async () => {
  for (const t of ['social_stories', 'social_story_state', 'whatsapp_status_viewers']) for (const r of ['anon', 'authenticated']) expect((await db.query<{ ok: boolean }>(`select has_table_privilege('${r}','${t}','select') ok`)).rows[0].ok).toBe(false);
});

const story = (o: Partial<model.StoryRow>): model.StoryRow => ({ target: 'facebook_story', account_id: '1', story_id: Math.random().toString(), post_id: post, title: 'Vídeo', part: 1, parts: 1, published_at: '2026-12-20T15:00:00.000Z', expires_at: '2026-12-21T15:00:00.000Z', state: 'ready', metrics: {}, read_at: null, ...o });
it('soma por rede, por parte e por dia, sem inventar número', () => {
  const s = model.summarizeStories([
    story({ part: 1, parts: 2, metrics: { views: 100, reach: 80, replies: 3 } }), story({ part: 2, parts: 2, metrics: { views: 60 } }),
    story({ target: 'instagram_story', state: 'few' }), story({ published_at: '2026-11-20T15:00:00.000Z', metrics: { views: 40 } }),
    // A part without a number leaves the content out of the comparison.
    story({ post_id: 'x', part: 1, parts: 2, metrics: { views: 500 }, title: 'Outro' }), story({ post_id: 'x', part: 2, parts: 2, state: 'waiting' }),
  ], '2026-12-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z', '2026-11-20T15:00:00.000Z');
  expect(s.networks).toEqual([{ target: 'instagram_story', stories: 1, views: null, before: null, reach: null, interactions: null, silent: 1 }, { target: 'facebook_story', stories: 4, views: 660, before: 40, reach: 80, interactions: 3, silent: 1 }]);
  expect(s.parts.facebook_story).toEqual([{ part: 1, views: 100, contents: 1 }, { part: 2, views: 60, contents: 1 }]);
  expect(s.days).toEqual([{ date: '2026-12-20', views: { facebook_story: 660 } }]);
  expect(s.top.map(t => [t.title, t.views])).toEqual([['Outro', 500], ['Vídeo', 100]]);
  expect(model.storiesForMax(s).redes[0]).toMatchObject({ lugar: 'Stories do Instagram', visualizacoes: null });
});
it('mostra na publicação de origem onde ela está no ar', () => {
  const now = Date.parse('2026-12-21T00:00:00Z'), origin = [{ network: 'instagram', accountId: '2', id: '9' }];
  const posts = [{ id: post, draft: { origin, targets: [] } }, { id: 'other', draft: { targets: [] } }] as unknown as ContentPost[], row = { post: null, refs: [{ key: 'instagram:2:9' }] };
  const sent = (target: string, updated_at: string) => ({ id: target, post_id: post, target, status: 'published', updated_at, parts: { index: 3, total: 4 } }) as unknown as ContentDelivery;
  const live = model.liveMoments(row, posts, [sent('whatsapp_status', '2026-12-20T20:00:00Z'), sent('facebook_story', '2026-12-20T15:00:00Z'), sent('instagram_story', '2026-12-18T15:00:00Z')], [story({ metrics: { views: 7 } }), story({ part: 2, metrics: { views: 5 } }), story({ post_id: 'other', metrics: { views: 99 } })], now);
  expect(live.map(l => [l.target, l.parts, l.views])).toEqual([['facebook_story', 2, 12], ['whatsapp_status', 4, null]]);
  expect(model.liveMoments({ ...row, refs: [{ key: 'instagram:2:8' }] }, posts, [], [story({})], now)).toEqual([]);
});
it('mostra em quantas horas as visualizações chegam, só com leituras próximas', () => {
  const born = Date.parse('2026-12-20T15:00:00.000Z') / 1000, at = (hours: number, views: number | null): [number, number | null] => [born + hours * 3600, views];
  const pace = (curve: [number, number | null][]) => model.summarizeStories([story({ metrics: { views: 1 }, curve })], '2026-12-01T00:00:00.000Z', null, null).pace?.map(p => p.views);
  expect(pace([at(1, 10), at(2, 30), at(4, 40), at(5, null), at(6.5, 45)])).toEqual([30, 10, 5, 0]);
  expect(pace([at(10, 50), at(11, 60)])).toEqual([0, 0, 10, 0]);
  expect(pace([])).toEqual([]);
});
