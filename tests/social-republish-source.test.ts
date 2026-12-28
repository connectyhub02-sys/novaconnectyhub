import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const m = vi.hoisted(() => ({ state: vi.fn(), inbox: vi.fn(), threads: vi.fn(), extended: vi.fn(), facts: vi.fn(), history: vi.fn(), check: vi.fn(), media: vi.fn(), upload: vi.fn(), picture: vi.fn(), inspect: vi.fn(), brand: vi.fn(), frames: vi.fn(), scene: vi.fn(), stamp: vi.fn() }));
vi.mock('../src/lib/social/republish-state', () => ({ contentState: m.state }));
vi.mock('../src/lib/meta/inbox-content', () => ({ loadInboxContext: vi.fn(async () => ({})), readInboxPost: m.inbox }));
vi.mock('../src/lib/meta/organic-publishing', () => ({ uploadClientMetaOrganicMedia: m.picture }));
vi.mock('../src/lib/social/extended-content', () => ({ readThreadsPost: m.threads, readExtendedPost: m.extended }));
vi.mock('../src/lib/social/provider-content', () => ({ readVideoFacts: m.facts }));
vi.mock('../src/lib/social/history-scan', () => ({ readHistory: m.history }));
vi.mock('../src/lib/social/media', async () => ({ checkStoredVideo: m.check, socialMedia: m.media, uploadSocialVideo: m.upload, inspectVideo: m.inspect, socialVideoBytes: vi.fn(async () => Buffer.from('x')), maxVideoBytes: 1e8, boundedBytes: async (b: ReadableStream) => Buffer.from(await new Response(b).arrayBuffer()) }));
vi.mock('../src/lib/social/video-frames', () => ({ brandCheck: m.brand, videoFrames: m.frames, sameScene: m.scene }));
vi.mock('../src/lib/social/frame-analysis', () => ({ jumpingStamp: m.stamp }));
import { republishSource } from '../src/lib/social/republish-source';
import { republishDestinations } from '../src/lib/social/republish-check';
import type { Target, VideoCheck } from '../src/lib/social/publishing-policy';

const org = 'org', user = 'user', text = 'A inteligência artificial está avançando mais rápido do que muitas pessoas imaginavam.', when = '2026-08-14T17:37:29.000Z';
const check: VideoCheck = { version: 2, duration: 30, width: 1080, height: 1920, fps: 30, videoCodec: 'h264', audioCodec: 'aac', sha256: 'a'.repeat(64), warnings: [] };
let turn = 0;
/** Each test uses its own ids: what a network said is remembered for five minutes. */
const ref = (network: Target) => ({ network, accountId: 'conta', id: network === 'youtube' ? `vid${String(turn).padStart(8, '0')}` : network === 'facebook' ? `1_${turn}` : network === 'linkedin' ? `urn:li:share:${turn}` : String(turn) });
type Tables = Record<string, Record<string, unknown>[]>;
function db(tables: Tables = {}) {
  const from = (table: string) => { const q: Record<string, unknown> = {}; let linked = false; const rows = () => (tables[table] ?? []).filter(r => table !== 'content_pipeline_items' || Boolean(r.copy) === linked);
    for (const k of ['select', 'eq', 'in', 'neq', 'not', 'order', 'limit', 'is', 'range']) q[k] = () => q;
    q.maybeSingle = async () => ({ data: rows()[0] ?? null, error: null });
    q.contains = (_: string, v: Record<string, unknown>) => { linked = 'source_post_id' in v; return q; };
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok); return q; };
  return { from } as never;
}
const video = (url: string | null) => ({ caption: text, timestamp: when, media: [{ type: 'video', url, thumbnail: 'https://a.fbcdn.net/c.jpg' }] });
const entry = (network: Target, caption = text, timestamp = when) => ({ ...ref(network), title: '', caption, timestamp, kind: network === 'linkedin' ? 'unknown' : 'video' });
const history = (entries: object[] = [], lacking: Target[] = []) => m.history.mockImplementation(async (_c, _o, networks: Target[]) => ({ entries: entries.filter(e => networks.includes((e as { network: Target }).network)), reading: false, history: networks.map(network => ({ network, state: lacking.includes(network) ? 'partial' : 'complete' })) }));
const served = (type = 'video/mp4') => vi.stubGlobal('fetch', vi.fn(async () => new Response('bytes', { headers: { 'content-type': type } })));
const find = (network: Target, client = db()) => republishSource(client, org, user, { origin: [ref(network)] });
beforeEach(() => {
  turn++; vi.clearAllMocks(); served(); history();
  m.state.mockImplementation(async (_c, _o, origin) => ({ refs: origin, targets: origin.map((r: { network: Target }) => ({ target: r.network, state: 'published' })), posts: [] }));
  m.check.mockResolvedValue(check); m.inspect.mockResolvedValue(check); m.media.mockResolvedValue({ url: 'https://r2/v.mp4', check }); m.upload.mockResolvedValue({ id: 'copy' });
  m.brand.mockResolvedValue({ state: 'not_found' }); m.frames.mockResolvedValue([]); m.stamp.mockReturnValue(false); m.scene.mockResolvedValue(true);
  m.inbox.mockResolvedValue(video('https://v.fbcdn.net/a.mp4')); m.threads.mockResolvedValue(video('https://v.cdninstagram.com/a.mp4')); m.extended.mockResolvedValue(video('https://video.twimg.com/a.mp4'));
  m.facts.mockResolvedValue({ title: '', caption: text, timestamp: when, duration: 30, covers: ['https://p16.tiktokcdn.com/c.jpg'] });
});

describe('any network as the origin', () => {
  it.each(['instagram', 'facebook', 'threads', 'x', 'linkedin'] as const)('%s: downloads from the network itself', async network => {
    expect(await find(network)).toMatchObject({ kind: 'video', mediaId: 'copy', from: expect.stringContaining('Arquivo da publicação') });
    expect(m.upload.mock.calls[0][6]).toMatchObject({ network, index: 0 }); expect(m.history).not.toHaveBeenCalled();
  });
  it.each(['tiktok', 'youtube'] as const)('%s alone: explains the limit and never tries to download it', async network => {
    const r = await find(network); expect(r.kind).toBe('missing');
    if (r.kind === 'missing') expect(r.tried?.find(t => t.network === network)?.reason).toContain('não entrega o arquivo');
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['tiktok', 'youtube', 'instagram', 'facebook', 'threads', 'x', 'linkedin'] as const)('%s: the original of the library comes first', async network => {
    const client = db({ social_deliveries: [{ target: network, provider_id: ref(network).id, account_id: 'conta', post_id: 'p' }], social_posts: [{ id: 'p', draft: { mediaId: 'original', mediaIds: { [network]: 'corte' } } }] });
    expect(await find(network, client)).toMatchObject({ mediaId: 'original', from: 'Arquivo original enviado pela ConnectyHub' }); expect(fetch).not.toHaveBeenCalled();
  });
  it('uses a proven copy of another network for TikTok, comparing the picture and the length', async () => {
    history([entry('facebook')]);
    expect(await find('tiktok')).toMatchObject({ kind: 'video', from: 'Cópia do mesmo vídeo no Facebook, reconhecida pela imagem' });
    turn++; history([entry('facebook')]); m.inspect.mockResolvedValue({ ...check, duration: 90 });
    const r = await find('tiktok'); expect(r).toMatchObject({ kind: 'missing', tried: expect.arrayContaining([{ network: 'facebook', reason: expect.stringContaining('duração diferente') }]) });
  });
  it('needs more than an equal opening scene: real videos of one owner share it', async () => {
    const loose = db({ content_pipeline_items: [{ id: 'solto', title: 'gravacao', metadata: { social_video_check: check } }] });
    expect(await find('tiktok', loose)).toMatchObject({ kind: 'missing', tried: expect.arrayContaining([{ reason: expect.stringContaining('não deu para comprovar') }]) });
    turn++; m.inbox.mockImplementation(async (_c, network) => video(network === 'instagram' ? null : 'https://v.fbcdn.net/b.mp4')); history([entry('facebook', 'Outro assunto publicado no mesmo minuto')]);
    expect(await find('instagram')).toMatchObject({ kind: 'missing', candidates: [{ network: 'facebook' }] });
  });
  it('finds an unlinked video of the library for TikTok by its name, length and picture', async () => {
    const client = db({ content_pipeline_items: [{ id: 'solto', title: 'A-inteligência-artificial-está-avançando.mp4', metadata: { social_video_check: check } }, { id: 'outro', title: 'x', metadata: { social_video_check: { ...check, duration: 200 } } }] });
    expect(await find('tiktok', client)).toMatchObject({ mediaId: 'solto' });
  });
});
describe('the Instagram case of 14/08 (18096043250573063)', () => {
  it('tells that Instagram withheld the file, never a broken connection, and offers the phone', async () => {
    m.inbox.mockResolvedValue(video(null));
    const r = await find('instagram');
    expect(r).toMatchObject({ kind: 'missing', candidates: [] });
    if (r.kind !== 'missing') return;
    expect(r.tried?.find(t => t.network === 'instagram')?.reason).toBe('O Instagram não liberou o arquivo deste vídeo. Isso pode acontecer por causa da música ou de direitos autorais.');
    expect(r.tried?.[0].reason).toContain('Foi postado direto no Instagram'); expect(r.message).toContain('envie o seu vídeo'); expect(fetch).not.toHaveBeenCalled();
  });
  it('still finds a clean copy elsewhere when there is one', async () => {
    m.inbox.mockImplementation(async (_c, network) => video(network === 'instagram' ? null : 'https://v.fbcdn.net/b.mp4')); history([entry('facebook')]);
    expect(await find('instagram')).toMatchObject({ kind: 'video', from: expect.stringContaining('Facebook') });
  });
});
describe('what is refused', () => {
  it('skips the copy with the TikTok stamp and takes the clean one', async () => {
    m.stamp.mockReturnValueOnce(true); m.state.mockResolvedValue({ refs: [ref('instagram'), ref('facebook')], targets: [], posts: [] });
    expect(await find('instagram')).toMatchObject({ kind: 'video', from: 'Arquivo da publicação no Facebook' }); expect(m.upload).toHaveBeenCalledOnce();
  });
  it('shows the only copy even with the stamp and marks it, so the owner decides', async () => {
    m.stamp.mockReturnValue(true); m.brand.mockResolvedValue({ state: 'marked' });
    expect(await find('instagram')).toMatchObject({ kind: 'video', mediaId: 'copy', marked: true });
    expect(await republishSource(db(), org, user, { mediaId: 'v' })).toMatchObject({ kind: 'video', marked: true });
    turn++; history([entry('facebook')]); m.stamp.mockReturnValueOnce(true).mockReturnValue(false); m.brand.mockResolvedValue({ state: 'not_found' });
    const r = await find('instagram'); expect(r).toMatchObject({ kind: 'video', from: expect.stringContaining('Facebook') }); expect(r).not.toHaveProperty('marked');
  });
  it('refuses low resolution and never takes the same text as proof', async () => {
    m.inspect.mockResolvedValue({ ...check, width: 360, height: 640 }); expect(await find('instagram')).toMatchObject({ tried: expect.arrayContaining([{ network: 'instagram', reason: expect.stringContaining('resolução é baixa') }]) });
    turn++; m.inspect.mockResolvedValue(check); m.scene.mockResolvedValue(false); history([entry('facebook')]);
    expect(await find('tiktok')).toMatchObject({ kind: 'missing', candidates: [{ network: 'facebook', id: `1_${turn}` }] }); expect(m.upload).not.toHaveBeenCalled();
  });
  it('separates timeout, permission, expired login and an expired address, which is renewed once', async () => {
    const reason = async (error: unknown) => { turn++; m.inbox.mockRejectedValue(error); const r = await find('instagram'); return r.kind === 'missing' ? r.tried?.find(t => t.network === 'instagram')?.reason : ''; };
    expect(await reason(new DOMException('x', 'TimeoutError'))).toContain('demorou demais'); expect(await reason(Error('x', { cause: { status: 400, code: 190 } }))).toContain('Reconecte'); expect(await reason(Error('x', { cause: { status: 403 } }))).toContain('permissão');
    turn++; m.inbox.mockResolvedValue(video('https://v.fbcdn.net/a.mp4'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('', { status: 403 })).mockResolvedValueOnce(new Response('ok', { headers: { 'content-type': 'video/mp4' } })));
    expect((await find('instagram')).kind).toBe('video'); expect(m.inbox.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
  it('two clicks share one search and one copy in the library', async () => { const [a, b] = await Promise.all([find('instagram'), find('instagram')]); expect(a).toBe(b); expect(m.upload).toHaveBeenCalledOnce(); });
});
describe('which networks are really missing', () => {
  const all: Target[] = ['instagram', 'facebook', 'youtube', 'tiktok', 'threads', 'x', 'linkedin'];
  const ask = async (origin: Target[], extra: object = {}, client = db()) => (await republishDestinations(client, org, { origin: origin.map(ref), networks: all, ...extra })).destinations;
  const kinds = (d: Awaited<ReturnType<typeof ask>>) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v!.state]));
  it('Instagram alone and TikTok + YouTube + Threads', async () => {
    expect(kinds(await ask(['instagram']))).toEqual({ instagram: 'published', facebook: 'free', youtube: 'free', tiktok: 'free', threads: 'free', linkedin: 'free', x: 'doubt' });
    turn++; expect(kinds(await ask(['tiktok', 'youtube', 'threads']))).toEqual({ tiktok: 'published', youtube: 'published', threads: 'published', instagram: 'free', facebook: 'free', linkedin: 'free', x: 'doubt' });
  });
  it('all networks: nothing is offered and nothing is searched', async () => { expect(new Set(Object.values(kinds(await ask(all))))).toEqual(new Set(['published'])); expect(m.history).not.toHaveBeenCalled(); });
  it('counts queue, schedule, uncertain and drafts of the whole group', async () => {
    m.state.mockResolvedValue({ refs: [ref('instagram'), ref('facebook')], posts: [], targets: [{ target: 'instagram', state: 'published' }, { target: 'facebook', state: 'published' }, { target: 'tiktok', state: 'scheduled' }, { target: 'youtube', state: 'uncertain' }, { target: 'threads', state: 'processing' }, { target: 'linkedin', state: 'draft' }] });
    expect(kinds(await ask(['instagram']))).toEqual({ instagram: 'published', facebook: 'published', tiktok: 'pending', youtube: 'pending', threads: 'pending', linkedin: 'pending', x: 'doubt' });
  });
  it('blocks a network with the same text or time until the owner answers about that very post', async () => {
    history([entry('facebook'), entry('threads', 'Outro texto completamente diferente', when), entry('linkedin', 'Nada a ver com isso', '2026-01-01T00:00:00Z')]);
    const d = await ask(['instagram']); expect(kinds(d)).toMatchObject({ facebook: 'doubt', threads: 'doubt', linkedin: 'free' }); expect(d.facebook?.ids).toEqual([`1_${turn}`]);
    expect(kinds(await ask(['instagram'], { cleared: { facebook: [`1_${turn}`], threads: ['999'] } }))).toMatchObject({ facebook: 'free', threads: 'doubt' });
  });
  it('closes the network the chosen file came from, even with no group and no doubt', async () => {
    const client = db({ content_pipeline_items: [{ metadata: { source_network: 'facebook', source_post_id: '9' } }] });
    expect(kinds(await ask(['tiktok'], { mediaId: 'v' }, client))).toMatchObject({ facebook: 'published', instagram: 'free' });
    expect(kinds(await ask(['tiktok'], { use: ref('threads') }))).toMatchObject({ threads: 'published', facebook: 'free' });
  });
  it('does not call a profile it could not read free', async () => { history([], ['tiktok']); expect((await ask(['instagram'])).tiktok).toMatchObject({ state: 'doubt', ids: ['unread'] }); });
  it('a standard description used in many videos does not make them the same video', async () => {
    history([entry('facebook', undefined, '2026-01-01T00:00:00Z')]);
    const saved = (n: number) => db({ social_remote_posts: Array.from({ length: n }, (_, i) => ({ external_id: `y${i}`, title: `Vídeo número ${i}`, caption: entry('facebook').caption })) });
    expect((await ask(['instagram'], {}, saved(2))).facebook).toMatchObject({ state: 'doubt' });
    turn++; history([entry('facebook', undefined, '2026-01-01T00:00:00Z')]);
    expect((await ask(['instagram'], {}, saved(3))).facebook).toMatchObject({ state: 'free' });
  });
  it('answers about X from what the panel keeps, without reading the network', async () => {
    const now = new Date().toISOString(), sync = [{ account_id: 'c', connection_id: 'k', full_at: now, completed_at: now }], post = (caption: string, posted_at = '2025-01-01T00:00:00Z') => [{ external_id: '77', account_id: 'c', title: '', caption, posted_at }];
    expect((await ask(['instagram'], {}, db({ social_sync_state: sync, social_remote_posts: post('Nada a ver com isso') }))).x).toMatchObject({ state: 'free' });
    expect((await ask(['instagram'], {}, db({ social_sync_state: sync, social_remote_posts: post('Outro texto completamente diferente', when) }))).x).toMatchObject({ state: 'doubt', ids: ['77'] });
    for (const bad of [{ full_at: null }, { completed_at: '2026-01-01T00:00:00Z' }]) expect((await ask(['instagram'], {}, db({ social_sync_state: [{ ...sync[0], ...bad }], social_remote_posts: [] }))).x).toMatchObject({ state: 'doubt', ids: ['unread'] });
    for (const [networks] of m.history.mock.calls.map(c => [c[2] as Target[]])) expect(networks).not.toContain('x');
  });
  it('sees a post of the panel with the same file or text and no link to the content', async () => {
    const client = db({ social_posts: [{ id: 'solto', state: 'approved', created_at: when, scheduled_for: when, draft: { title: 'x', caption: 'nada', targets: ['tiktok'], mediaId: 'v' } }], social_deliveries: [{ post_id: 'solto', target: 'tiktok', status: 'queued', provider_id: null }] });
    expect((await ask(['instagram'], { mediaId: 'v' }, client)).tiktok).toMatchObject({ state: 'doubt', ids: ['post:solto'] });
  });
});
