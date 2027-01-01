import { beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
vi.mock('server-only', () => ({}));
const m = vi.hoisted(() => ({ token: vi.fn(), meta: vi.fn(), graph: vi.fn(), grant: vi.fn() }));
vi.mock('@/lib/social/publishers', () => ({ socialToken: m.token }));
vi.mock('@/lib/meta/inbox-content', () => ({ loadInboxContext: m.meta, inboxGraph: m.graph, graphId: (v: string) => /^\d+(_\d+)?$/.test(v) }));
vi.mock('@/lib/social/insights-storage', () => ({ insightAuthorization: m.grant }));
import { removeFromNetworks } from '../src/lib/social/content-removal';
const org = '11111111-1111-4111-8111-111111111111', user = 'u';
const db = (known: string[]) => { const writes: [string, object][] = []; return { writes, from: (table: string) => { let id = ''; const q = { select: () => q, match: (v: { external_id: string }) => { id = v.external_id; return q; }, is: () => q, limit: async () => ({ data: known.includes(id) ? [{ external_id: id }] : [], error: null }), update: (v: object) => { writes.push([table, v]); return { match: async () => ({ error: null }) }; }, insert: async (v: object) => { writes.push([table, v]); return { error: null }; } }; return q; } }; };
const yt = { network: 'youtube' as const, id: 'abcdefghijk', accountId: 'c' }, fb = { network: 'facebook' as const, id: '10_20', accountId: '10' };
const call = (client: unknown, posts: object[]) => removeFromNetworks(client as never, org, user, posts as never);
beforeEach(() => { vi.clearAllMocks(); m.token.mockResolvedValue({ token: 't', accountId: 'c', scopes: ['https://www.googleapis.com/auth/youtube.force-ssl'] }); m.meta.mockResolvedValue({ scopes: ['pages_manage_posts'], token: 'user', pageToken: 'page' });
  m.grant.mockImplementation(async (_c, _o, n) => ({ account: n === 'facebook' ? '10' : 'c' })); m.graph.mockResolvedValue({ success: true }); vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 }))); });

it('deletes only the post asked, on its own network, and takes it out of the list', async () => {
  const c = db([yt.id, fb.id]);
  expect((await call(c, [yt, fb])).map(r => r.removed)).toEqual([true, true]);
  expect(vi.mocked(fetch).mock.calls).toHaveLength(1); expect(vi.mocked(fetch).mock.calls[0]).toMatchObject(['https://www.googleapis.com/youtube/v3/videos?id=abcdefghijk', { method: 'DELETE' }]);
  expect(m.graph).toHaveBeenCalledWith(expect.anything(), 'facebook', '10_20', {}, 'DELETE');
  expect(c.writes.filter(w => w[0] === 'social_remote_posts')).toHaveLength(2);
});
it('touches nothing that is not of the connected account, was not read from it or has no permission', async () => {
  expect((await call(db([]), [yt]))[0].removed).toBe(false);
  expect((await call(db([yt.id]), [{ ...yt, accountId: 'other' }]))[0].removed).toBe(false);
  m.token.mockResolvedValue({ token: 't', accountId: 'c', scopes: [] }); expect((await call(db([yt.id]), [yt]))[0].removed).toBe(false);
  expect((await call(db(['1']), [{ network: 'tiktok', id: '1', accountId: 'c' }]))[0].removed).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
it('keeps in the list what the network refused', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 403 })); const c = db([yt.id]);
  expect((await call(c, [yt]))[0]).toMatchObject({ removed: false }); expect(c.writes).toEqual([]);
});
it('guards the choices of the list from the browser roles', async () => {
  const p = new PGlite(); await p.exec(`create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);insert into organizations values('${org}')`);
  await p.exec(readFileSync('supabase/migrations/0391_social_list_choices.sql', 'utf8'));
  await p.exec(`set role service_role`).catch(() => undefined); await p.exec('reset role;set role authenticated'); await expect(p.query('select * from social_list_choices')).rejects.toThrow('permission denied'); await p.exec('reset role');
  await p.query("insert into social_list_choices(organization_id,kind,item_key) values($1,'hidden','post:1')", [org]); await expect(p.query("insert into social_list_choices(organization_id,kind,item_key) values($1,'x','post:1')", [org])).rejects.toThrow(); await p.close();
}, 30000);
