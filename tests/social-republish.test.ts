import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const m = vi.hoisted(() => ({ save: vi.fn(), review: vi.fn(), approve: vi.fn(), groups: vi.fn(), confirm: vi.fn(), create: vi.fn(), approveMeta: vi.fn(), publishMeta: vi.fn(), archive: vi.fn(), source: vi.fn(), places: vi.fn(), overview: vi.fn(), cover: vi.fn(), chosen: vi.fn() }));
vi.mock('../src/lib/social/republish-cover', () => ({ republishCover: m.cover, chosenCover: m.chosen }));
vi.mock('../src/lib/social/publishing', () => ({ saveSocialDraft: m.save, reviewSocialDestinations: m.review, approveSocialPost: m.approve }));
vi.mock('../src/lib/social/republish-source', () => ({ republishSource: m.source }));
vi.mock('../src/lib/social/republish-check', () => ({ republishDestinations: m.places }));
vi.mock('../src/lib/social/whatsapp-delivery', () => ({ listWhatsappPublishingOverview: m.overview }));
vi.mock('../src/lib/social/content-groups', () => ({ readContentGroups: m.groups, confirmContentGroup: m.confirm }));
vi.mock('../src/lib/meta/organic-publishing', () => ({ createClientMetaOrganicDraft: m.create, approveClientMetaOrganicPost: m.approveMeta, publishClientMetaOrganicPost: m.publishMeta, archiveClientMetaOrganicPost: m.archive, uploadClientMetaOrganicMedia: vi.fn() }));
import { republishContent, removeDraft } from '../src/lib/social/republish';
import { duplicateMessage } from '../src/lib/social/republish-state';
import { joinOriginGroup, joinPendingOrigins } from '../src/lib/social/origin-group';
import { adaptCaption, republishNetworks, republishOptions, republishTimes, republishTitle, scheduleIssue } from '../src/lib/social/republish-plan';
import { captionIssue, parseSocialDraft, type VideoCheck } from '../src/lib/social/publishing-policy';

const short: VideoCheck = { version: 2, duration: 30, width: 1080, height: 1920, fps: 30, videoCodec: 'h264', audioCodec: 'aac', sha256: 'a'.repeat(64), warnings: [], sizeBytes: 5_000_000 };
const org = 'org', user = 'user', ig = { network: 'instagram' as const, id: '111', accountId: 'a1' }, yt = { network: 'youtube' as const, id: 'abcdefghijk', accountId: 'c1' };
/** Answers every query of one table with the same rows. */
function db(tables: Record<string, unknown[]> = {}, rpc: unknown = true) {
  const from = (table: string) => {
    const result = { data: tables[table] ?? [], error: null };
    const q: Record<string, unknown> = { maybeSingle: async () => ({ data: result.data[0] ?? null, error: null }), then: (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok) };
    for (const k of ['select', 'eq', 'in', 'neq', 'not', 'contains', 'limit', 'is', 'like', 'update', 'gte', 'order']) q[k] = () => q;
    return q;
  };
  return { from, rpc: vi.fn(async () => ({ data: rpc, error: null })) } as never;
}
const text = (target: string) => ({ target, title: 'Título', caption: 'Legenda' });
beforeEach(() => {
  vi.clearAllMocks();
  m.source.mockResolvedValue({ kind: 'video', mediaId: 'v', url: 'https://x/v.mp4', check: short, from: '' });
  m.places.mockImplementation(async (_c, _o, b) => ({ destinations: Object.fromEntries(b.networks.map((n: string) => [n, { state: 'free', note: '' }])) })); m.groups.mockResolvedValue([]);
  m.save.mockImplementation(async () => ({ id: `p${m.save.mock.calls.length}`, revision: 1 })); m.review.mockResolvedValue(['conta']); m.create.mockResolvedValue({ id: 'meta1' }); m.publishMeta.mockResolvedValue({ lastError: null });
});

describe('what each network accepts', () => {
  it('takes photos and carousels to every network that has them, never to the video-only ones nor out of the ones already published', () => {
    const o = republishOptions({ media: { kind: 'carousel', items: [{ type: 'image' }, { type: 'image' }] }, published: ['instagram'], networks: republishNetworks, facebookVideo: true });
    expect(Object.fromEntries(o.map(x => [x.target, x.state]))).toEqual({ instagram: 'published', facebook: 'ready', youtube: 'blocked', tiktok: 'blocked', threads: 'ready', x: 'ready', linkedin: 'ready', whatsapp_channel: 'ready' });
    const many = republishOptions({ media: { kind: 'carousel', items: Array.from({ length: 6 }, () => ({ type: 'image' as const })) }, published: [], networks: ['x', 'linkedin'], facebookVideo: true });
    expect(many[0]).toMatchObject({ state: 'ready', warning: true, note: expect.stringContaining('4 primeiras das 6') }); expect(many[1].warning).toBeUndefined();
    expect(republishOptions({ media: { kind: 'carousel', items: [{ type: 'image' }, { type: 'video' }] }, published: [], networks: ['linkedin'], facebookVideo: true })[0].state).toBe('blocked');
    expect(republishOptions({ media: { kind: 'carousel', items: [{ type: 'image' }, { type: 'video' }] }, published: ['instagram'], networks: ['facebook'], facebookVideo: true })[0].state).toBe('blocked');
  });
  it('offers a Short everywhere, and refuses what has a draft or no account', () => {
    const o = republishOptions({ media: { kind: 'video', check: short }, published: ['youtube'], pending: ['tiktok'], networks: republishNetworks, facebookVideo: true, accounts: { threads: { ready: false } } });
    expect(Object.fromEntries(o.map(x => [x.target, x.state]))).toMatchObject({ instagram: 'ready', facebook: 'ready', youtube: 'published', tiktok: 'blocked', threads: 'blocked', x: 'ready', linkedin: 'ready' });
    expect(o.find(x => x.target === 'facebook')?.facebookFormat).toBe('reel');
  });
  it('sends a long landscape video to Facebook as a full video, never cut to a Reel', () => {
    const o = republishOptions({ media: { kind: 'video', check: { ...short, duration: 400, width: 1920, height: 1080 } }, published: [], networks: ['facebook'], facebookVideo: true })[0];
    expect(o).toMatchObject({ state: 'ready', facebookFormat: 'video' });
  });
  it('cuts captions only when needed and always fits', () => {
    const long = 'palavra '.repeat(900);
    for (const t of republishNetworks) { expect(captionIssue(t, adaptCaption(t, long))).toBeNull(); expect(adaptCaption(t, 'curta')).toBe('curta'); }
    expect(adaptCaption('threads', long).endsWith('palavra…')).toBe(true);
    expect(republishTitle('', `<b>${'nome '.repeat(40)}`).length).toBeLessThanOrEqual(100);
  });
  it('spaces the batch and stays inside the 28 days', () => {
    const now = Date.parse('2026-12-26T12:00:00Z'), start = now + 3600000;
    expect(republishTimes(start, 3, 60)).toEqual([start, start + 3600000, start + 7200000]);
    expect(scheduleIssue(republishTimes(start, 3, 60), now)).toBeNull();
    expect(scheduleIssue(republishTimes(start, 5, 10080), now)).toContain('28 dias');
    expect(scheduleIssue([now - 1], now)).toContain('passou');
    expect(scheduleIssue([NaN], now)).toContain('Escolha');
  });
});
describe('republishing', () => {
  it('creates one publication per network, with its own text and the origin, and never approves a draft', async () => {
    const r = await republishContent(db(), org, user, { origin: [yt], mediaId: 'v', reviewed: short.sha256, mode: 'draft', networks: [text('instagram'), text('threads')] }, 'client');
    expect(r.results.map(x => x.state)).toEqual(['draft', 'draft']);
    expect(m.save.mock.calls.map(c => c[3].targets)).toEqual([['instagram'], ['threads']]);
    expect(m.save.mock.calls[0][3].origin).toEqual([yt]);
    expect(m.approve).not.toHaveBeenCalled();
  });
  it('leaves the other networks alone when one is refused, saying which stayed as a draft', async () => {
    m.approve.mockRejectedValueOnce(Error('Conta pausada.'));
    const when = new Date(Date.now() + 3600000).toISOString();
    const r = await republishContent(db(), org, user, { origin: [yt], mediaId: 'v', reviewed: short.sha256, mode: 'schedule', scheduledFor: when, networks: [text('instagram'), text('threads')] }, 'client');
    expect(r.results).toEqual([{ target: 'instagram', state: 'draft', message: 'Ficou em rascunho: Conta pausada.', postId: 'p1' }, { target: 'threads', state: 'scheduled', message: 'Agendada.', postId: 'p2' }]);
    expect(m.approve.mock.calls[1][5]).toBe(when);
  });
  it('sends to the only channel of the company, and asks which one when there are more', async () => {
    const channel = (id: string) => ({ id, instanceId: 'w1', type: 'newsletter', name: id }), group = { id: 'g', instanceId: 'w1', type: 'group', name: 'Grupo' };
    const send = (extra = {}) => republishContent(db(), org, user, { origin: [yt], mediaId: 'v', reviewed: short.sha256, mode: 'draft', networks: [text('whatsapp_channel')], ...extra }, 'client');
    m.overview.mockResolvedValue({ instances: [], targets: [group, channel('c1')] });
    expect((await send()).results[0]).toMatchObject({ target: 'whatsapp_channel', state: 'draft' });
    expect(m.save.mock.calls[0][3]).toMatchObject({ targets: ['whatsapp_channel'], whatsapp: { channelIds: ['c1'] }, origin: [yt] });
    m.overview.mockResolvedValue({ instances: [], targets: [group, channel('c1'), channel('c2')] });
    await expect(send()).rejects.toThrow('Escolha em qual canal');
    await expect(send({ channelId: 'g' })).rejects.toThrow('Escolha em qual canal');
    await send({ channelId: 'c2' });
    expect(m.save.mock.calls[1][3].whatsapp.channelIds).toEqual(['c2']);
    m.overview.mockResolvedValue({ instances: [], targets: [group] });
    await expect(send()).rejects.toThrow('Nenhum canal');
    expect(m.save).toHaveBeenCalledTimes(2);
  });
  it('refuses a file nobody looked at, or another file than the one confirmed', async () => {
    for (const reviewed of [undefined, true, 'b'.repeat(64)]) await expect(republishContent(db(), org, user, { origin: [yt], mediaId: 'v', reviewed, mode: 'now', networks: [text('instagram')] }, 'client')).rejects.toThrow('Confira a prévia');
    m.source.mockResolvedValue({ kind: 'missing', message: 'marca do TikTok' });
    await expect(republishContent(db(), org, user, { origin: [yt], mediaId: 'v', reviewed: short.sha256, mode: 'now', networks: [text('instagram')] }, 'client')).rejects.toThrow('marca do TikTok');
    expect(m.save).not.toHaveBeenCalled();
  });
  it('never sends to a network that is published, on its way, in doubt or not for the client', async () => {
    m.places.mockResolvedValue({ destinations: { instagram: { state: 'published', note: 'Já publicado nesta rede.' }, threads: { state: 'pending', note: 'Já está agendado para esta rede.' }, facebook: { state: 'doubt', note: 'Encontrei uma publicação parecida nesta rede.' }, x: { state: 'free', note: '' } } });
    const r = await republishContent(db(), org, user, { origin: [yt], mediaId: 'v', reviewed: short.sha256, mode: 'now', networks: ['instagram', 'threads', 'facebook', 'x', 'linkedin'].map(text) }, 'client');
    expect(r.results.map(x => x.state)).toEqual(Array(5).fill('skipped')); expect(m.save).not.toHaveBeenCalled();
  });
  it('answers a repeated request with the first publication, even while two arrive together', async () => {
    const requestId = '99999999-9999-4999-8999-999999999999', input = { origin: [yt], mediaId: 'v', reviewed: short.sha256, requestId, mode: 'now', networks: [text('instagram')] };
    await republishContent(db(), org, user, input, 'client'); await republishContent(db(), org, user, input, 'client');
    const ids = m.save.mock.calls.map(c => c[7]); expect(ids[0]).toMatch(/^[a-f0-9-]{36}$/); expect(ids[1]).toBe(ids[0]);
    m.save.mockClear(); m.approve.mockClear(); m.places.mockResolvedValue({ destinations: { instagram: { state: 'pending', note: 'Na fila' } } });
    const again = await republishContent(db({ social_posts: [{ state: 'approved', scheduled_for: null }] }), org, user, input, 'client');
    expect(again.results).toEqual([{ target: 'instagram', state: 'queued', message: expect.stringContaining('Nada foi repetido'), postId: ids[0] }]);
    expect(m.save).not.toHaveBeenCalled(); expect(m.approve).not.toHaveBeenCalled();
  });
  it('drops its own draft when another request takes the network first', async () => {
    m.approve.mockRejectedValueOnce(Error(duplicateMessage)); const client = db();
    const r = await republishContent(client, org, user, { origin: [yt], mediaId: 'v', reviewed: short.sha256, mode: 'now', networks: [text('instagram'), text('threads')] }, 'client');
    expect(r.results.map(x => x.state)).toEqual(['skipped', 'queued']); expect(r.results[0]).not.toHaveProperty('postId');
    expect((client as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith('archive_social_draft', { p_org: org, p_id: 'p1', p_actor: user });
  });
  it('sends a carousel to Facebook in the same order and only calls it published when Facebook says so', async () => {
    m.source.mockResolvedValue({ kind: 'carousel', from: '', items: [{ id: 'm0', url: 'https://s/0.jpg', type: 'image' }, { id: 'm1', url: 'https://s/1.jpg', type: 'image' }] });
    const go = (reviewed: string) => republishContent(db(), org, user, { origin: [ig], reviewed, mode: 'now', networks: [text('facebook'), text('youtube')] }, 'client');
    m.publishMeta.mockResolvedValueOnce({ lastError: null, status: 'published' });
    expect((await go('m0,m1')).results.map(x => x.state)).toEqual(['published', 'skipped']);
    expect((await go('m0,m1')).results[0].state).toBe('processing');
    expect(m.create.mock.calls[0][0]).toMatchObject({ format: 'carousel', surfaces: ['facebook_page'], media: [{ url: 'https://s/0.jpg' }, { url: 'https://s/1.jpg' }], origin: [ig] });
    await expect(go('m1,m0')).rejects.toThrow('Confira a prévia');
  });
  it('sends a carousel to LinkedIn and Threads by the queue, and never to X', async () => {
    vi.stubEnv('LINKEDIN_OAUTH_ENABLED', 'true');
    const items = [0, 1, 2, 3, 4].map(i => ({ id: `${i}`.repeat(8) + '-1111-4111-8111-111111111111', url: `https://s/${i}.jpg`, type: 'image' })), reviewed = items.map(i => i.id).join(',');
    m.source.mockResolvedValue({ kind: 'carousel', from: '', items });
    const r = await republishContent(db(), org, user, { origin: [ig], reviewed, mode: 'now', networks: [text('x'), text('linkedin'), text('threads')] }, 'admin');
    expect(r.results.map(x => x.state)).toEqual(['skipped', 'queued', 'queued']); expect(m.create).not.toHaveBeenCalled(); expect(m.approve).toHaveBeenCalledTimes(2);
    expect(m.save.mock.calls.map(c => [c[3].targets[0], c[3].mediaId, c[3].gallery.length])).toEqual([['linkedin', items[0].id, 4], ['threads', items[0].id, 4]]);
    expect(parseSocialDraft(m.save.mock.calls[0][3]).gallery).toHaveLength(4);
    expect(() => parseSocialDraft({ ...m.save.mock.calls[0][3], targets: ['x'] })).toThrow('não cabem');
    m.save.mockClear(); const draft = await republishContent(db(), org, user, { origin: [ig], reviewed, mode: 'draft', networks: [text('x')] }, 'admin');
    expect(draft.results[0].state).toBe('skipped'); expect(m.save).not.toHaveBeenCalled();
  });
});
describe('calling a group to the network instead of sending the video', () => {
  const g1 = '11111111-1111-4111-8111-111111111111', own = '22222222-2222-4222-8222-222222222222', extra = { kind: 'buttons', buttons: [{ type: 'link', label: 'Ver no Instagram', value: 'https://www.instagram.com/reel/abc/' }] };
  const ask = (more: object) => republishContent(db(), org, user, { origin: [ig], reviewed: short.sha256, mode: 'now', networks: [text('whatsapp_groups')], whatsapp: { targetIds: [g1], extra }, ...more }, 'admin');
  beforeEach(() => { m.overview.mockResolvedValue({ instances: [], targets: [{ id: g1, type: 'group' }] }); m.cover.mockResolvedValue({ id: own, url: 'https://s/c.jpg' }); m.chosen.mockImplementation(async (_c, _o, id) => ({ id, url: '' })); });
  const draft = () => m.save.mock.calls[0][3];
  it('sends the cover with the button, without looking for the video', async () => {
    expect((await ask({ invite: { show: 'cover' }, reviewed: '' })).results).toMatchObject([{ target: 'whatsapp_groups', state: 'queued' }]);
    expect(m.source).not.toHaveBeenCalled(); expect(draft()).toMatchObject({ mediaId: own, targets: ['whatsapp_groups'], whatsapp: { targetIds: [g1], extra } });
  });
  it('sends only the text, or the cover the owner chose', async () => {
    await ask({ invite: { show: 'text' } }); expect(draft()).toMatchObject({ mediaId: '', caption: 'Legenda' }); expect(m.cover).not.toHaveBeenCalled();
    m.save.mockClear(); await ask({ invite: { show: 'cover', coverId: own } }); expect(draft().mediaId).toBe(own); expect(m.cover).not.toHaveBeenCalled();
  });
  it('keeps the video for the other places and for who did not ask for an invitation', async () => {
    await ask({ invite: { show: 'cover' }, networks: [text('threads'), text('whatsapp_groups')] });
    expect(m.save.mock.calls.map(c => [c[3].targets[0], c[3].mediaId])).toEqual([['threads', 'v'], ['whatsapp_groups', own]]);
    m.save.mockClear(); await ask({}); expect(draft()).toMatchObject({ mediaId: 'v', whatsapp: { extra } });
  });
  it('says why when the cover fails, never sending something else', async () => {
    m.cover.mockRejectedValue(Error('Nenhuma rede entregou a capa.'));
    expect((await ask({ invite: { show: 'cover' } })).results[0]).toMatchObject({ state: 'failed', message: 'Nenhuma rede entregou a capa.' }); expect(m.save).not.toHaveBeenCalled();
    await expect(ask({ invite: { show: 'outro' } })).rejects.toThrow('capa ou só o texto');
  });
});
describe('removing a draft', () => {
  it('only archives drafts, and says no to anything that was sent', async () => {
    const ok = db(); await expect(removeDraft(ok, org, user, 'p1')).resolves.toHaveProperty('message');
    expect((ok as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith('archive_social_draft', { p_org: org, p_id: 'p1', p_actor: user });
    await expect(removeDraft(db({}, false), org, user, 'p1')).rejects.toThrow('nunca foi enviado');
  });
  it('protects Meta posts with any delivery or failed attempt', async () => {
    await removeDraft(db({ content_pipeline_items: [{ status: 'draft', metadata: {} }] }), org, user, 'meta:1'); expect(m.archive).toHaveBeenCalledOnce();
    for (const row of [{ status: 'published', metadata: {} }, { status: 'review', metadata: { publish_error: 'x' } }, { status: 'draft', metadata: { deliveries: [{ id: '1' }] } }])
      await expect(removeDraft(db({ content_pipeline_items: [row] }), org, user, 'meta:1')).rejects.toThrow('nunca foi enviado');
    expect(m.archive).toHaveBeenCalledOnce();
  });
});
describe('grouping the new publication with its origin', () => {
  const input = { organizationId: org, userId: user, origin: [yt], published: ig };
  it('starts a group or only adds to the existing one', async () => {
    await joinOriginGroup(db(), input); expect(m.confirm).toHaveBeenLastCalledWith(expect.anything(), org, user, [yt, ig], undefined);
    const fb = { network: 'facebook' as const, id: '1_2', accountId: 'p' };
    m.groups.mockResolvedValue([{ id: 'g', members: [yt, fb] }]);
    await joinOriginGroup(db(), input); expect(m.confirm).toHaveBeenLastCalledWith(expect.anything(), org, user, [yt, fb, ig], { id: 'g', expected: [yt, fb] });
  });
  it('never replaces a member, and a failure does not reach the delivery', async () => {
    m.groups.mockResolvedValue([{ id: 'g', members: [yt, { ...ig, id: '999' }] }]);
    expect(await joinOriginGroup(db(), input)).toBe(false); expect(m.confirm).not.toHaveBeenCalled();
    m.groups.mockResolvedValue([]); m.confirm.mockRejectedValue(Error('rede fora')); expect(await joinOriginGroup(db(), input)).toBe(false); expect(m.confirm).toHaveBeenCalledTimes(3);
  });
  it('reads the group again when another copy enters it at the same moment', async () => {
    const fb = { network: 'facebook' as const, id: '1_2', accountId: 'p' };
    m.confirm.mockReset(); m.confirm.mockRejectedValueOnce(Error('group changed')).mockResolvedValue('g');
    m.groups.mockResolvedValueOnce([{ id: 'g', members: [yt] }]).mockResolvedValue([{ id: 'g', members: [yt, fb] }]);
    expect(await joinOriginGroup(db(), input)).toBe(true); expect(m.confirm.mock.calls[1][3]).toEqual([yt, fb, ig]);
  });
  it('joins a Facebook video by the number of its post, and waits while the Page was not read', async () => {
    m.confirm.mockReset(); m.confirm.mockResolvedValue('g'); const now = Date.parse('2026-12-27T20:00:00Z');
    const sent = [{ target: 'facebook', provider_id: '1816302049434868', account_id: 'p', updated_at: '2026-12-27T19:30:00Z', social_posts: { draft: { origin: [yt] }, created_by: user } }];
    expect(await joinPendingOrigins(db({ social_deliveries: sent, social_remote_posts: [{ external_id: 'p_9', permalink: 'https://www.facebook.com/reel/18163020494348681/' }] }), org, now)).toEqual({ joined: 0, waiting: true });
    expect(m.confirm).not.toHaveBeenCalled();
    expect(await joinPendingOrigins(db({ social_deliveries: sent, social_remote_posts: [{ external_id: 'p_9', permalink: 'https://www.facebook.com/reel/1816302049434868/' }] }), org, now)).toEqual({ joined: 1, waiting: false });
    expect(m.confirm.mock.calls[0][3]).toEqual([yt, { network: 'facebook', id: 'p_9', accountId: 'p' }]);
  });
  it('gives a group saved with the number of the video the number of the post, keeping every other member', async () => {
    m.confirm.mockReset(); m.confirm.mockResolvedValue('g');
    const reel = { network: 'facebook' as const, id: '2518399435579512', accountId: 'p' }, tables = (link: string) => ({ social_content_groups: [{ created_by: user }], social_remote_posts: [{ external_id: 'p_9', permalink: link }] });
    m.groups.mockResolvedValue([{ id: 'g', members: [yt, reel, ig] }]);
    await joinPendingOrigins(db(tables('https://www.facebook.com/reel/99/')), org); expect(m.confirm).not.toHaveBeenCalled();
    await joinPendingOrigins(db(tables('https://www.facebook.com/reel/2518399435579512/')), org);
    expect(m.confirm).toHaveBeenCalledExactlyOnceWith(expect.anything(), org, user, [yt, { ...reel, id: 'p_9' }, ig], { id: 'g', expected: [yt, reel, ig] });
  });
  it('checks only the copies that are out of a group', async () => {
    m.confirm.mockReset(); m.groups.mockResolvedValue([{ id: 'g', members: [yt, ig] }]);
    const sent = [{ target: 'instagram', provider_id: ig.id, account_id: ig.accountId, updated_at: '2026-12-27T19:30:00Z', social_posts: { draft: { origin: [yt] }, created_by: user } }];
    expect(await joinPendingOrigins(db({ social_deliveries: sent }), org)).toEqual({ joined: 0, waiting: false }); expect(m.confirm).not.toHaveBeenCalled();
  });
});
it('keeps the origin through the draft and refuses an invalid one', () => {
  const base = { mediaId: '11111111-1111-4111-8111-111111111111', title: 'a', caption: 'b', targets: ['threads'], captions: {}, timezone: 'America/Sao_Paulo' };
  expect(parseSocialDraft({ ...base, origin: [yt] }).origin).toEqual([yt]);
  expect(parseSocialDraft(base).origin).toBeUndefined();
  expect(() => parseSocialDraft({ ...base, origin: [{ network: 'youtube', id: '<script>', accountId: 'x' }] })).toThrow();
});
