import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const m = vi.hoisted(() => ({ company: vi.fn(), start: vi.fn(), part: vi.fn(), complete: vi.fn(), write: vi.fn() }));
vi.mock('../src/lib/meta/company-access', () => ({ requireMetaCompanyAccess: m.company }));
vi.mock('../src/lib/meta/organic-publishing-access', () => ({ assertOrganicPublishingAccess: vi.fn() }));
vi.mock('../src/lib/billing/publishing-service-access', () => ({ assertPublishingContract: vi.fn(), assertPublishingWrite: m.write }));
vi.mock('../src/lib/social/uploads', () => ({ startSocialUpload: m.start, writeSocialUploadPart: m.part, completeSocialUpload: m.complete }));
import { completePhoneUpload, createPhoneUpload, openPhoneUpload, phoneUploadState, startPhoneUpload, writePhoneUploadPart } from '../src/lib/social/phone-upload';
import { qrCode } from '../src/lib/ui/qr-code';

type Row = Record<string, unknown>;
const org = 'org', user = 'user', origin = [{ network: 'instagram', accountId: 'a', id: '1' }], file = (c: string) => ({ action: 'start', name: 'v.mp4', size: 100, hashes: [c.repeat(64)] });
let rows: Row[], uploads: Row[];
/** Just enough of the query builder to apply the same conditions the database would. */
const client = { from: (table: string) => {
  const list = () => table === 'social_uploads' ? uploads : rows, tests: ((r: Row) => boolean)[] = []; let patch: Row | null = null, made: Row | null = null;
  const run = () => { if (made) return [made]; const hit = list().filter(r => tests.every(t => t(r))); if (patch) for (const r of hit) Object.assign(r, patch); return hit; };
  const q: Record<string, unknown> = {
    select: () => q, update: (v: Row) => { patch = v; return q; }, insert: (v: Row) => { made = { id: `c${rows.length}`, fingerprint: null, upload_id: null, opened_at: null, expires_at: new Date(Date.now() + 600000).toISOString(), ...v }; rows.push(made); return q; },
    eq: (k: string, v: unknown) => { tests.push(r => r[k] === v); return q; }, is: (k: string, v: unknown) => { tests.push(r => r[k] === v); return q; }, gt: (k: string, v: string) => { tests.push(r => String(r[k]) > v); return q; },
    or: (text: string) => { const wanted = text.split('eq.')[1]; tests.push(r => r.fingerprint === null || r.fingerprint === wanted); return q; },
    single: async () => ({ data: run()[0] ?? null, error: null }), maybeSingle: async () => ({ data: run()[0] ?? null, error: null }), then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok) };
  return q;
} } as never;
beforeEach(() => {
  vi.clearAllMocks(); rows = []; uploads = []; m.company.mockResolvedValue({ role: 'owner' });
  m.start.mockImplementation(async () => { uploads.push({ id: 'up', organization_id: org, status: 'uploading', size_bytes: 100, parts: [], error_message: null }); return { id: 'up', status: 'uploading' }; });
});
const make = () => createPhoneUpload(client, org, user, { origin, title: 'Um vídeo' });
describe('sending by phone', () => {
  it('keeps only the hash of the code, and a new code closes the unused one', async () => {
    const a = await make(); expect(JSON.stringify(rows)).not.toContain(a.token); expect(rows[0].token_hash).toBe(createHash('sha256').update(a.token).digest('hex'));
    const b = await make(); await expect(openPhoneUpload(client, a.token)).rejects.toThrow('venceu'); expect(await openPhoneUpload(client, b.token)).toEqual({ title: 'Um vídeo' });
  });
  it('refuses invented, malformed and expired codes', async () => {
    const { token } = await make();
    for (const t of [null, '', 'x', 'A'.repeat(32), `${token}x`]) await expect(openPhoneUpload(client, t)).rejects.toThrow('venceu');
    rows[0].expires_at = new Date(Date.now() - 1000).toISOString(); await expect(startPhoneUpload(client, token, file('a'))).rejects.toThrow('venceu'); expect(m.start).not.toHaveBeenCalled();
  });
  it('receives one video only, resumes the same one and always stores it as temporary', async () => {
    const { token } = await make(); await startPhoneUpload(client, token, { ...file('a'), keepFile: true });
    expect(m.start).toHaveBeenCalledWith(client, org, user, expect.objectContaining({ keepFile: false }));
    await expect(startPhoneUpload(client, token, file('b'))).rejects.toThrow('já recebeu outro vídeo'); await startPhoneUpload(client, token, file('a')); expect(m.start).toHaveBeenCalledTimes(2);
  });
  it('writes and finishes only its own upload', async () => {
    const { token } = await make(); await expect(writePhoneUploadPart(client, token, 'outro', 1, Buffer.from('x'))).rejects.toThrow('não pertence');
    await startPhoneUpload(client, token, file('a')); await expect(completePhoneUpload(client, token, 'outro')).rejects.toThrow('não pertence');
    await writePhoneUploadPart(client, token, 'up', 1, Buffer.from('x')); expect(m.part).toHaveBeenCalledWith(client, org, 'up', 1, expect.anything());
  });
  it('a refused file leaves the code free for another one', async () => {
    const { token } = await make(); m.start.mockRejectedValueOnce(Error('O vídeo ultrapassa o limite')); await expect(startPhoneUpload(client, token, file('a'))).rejects.toThrow('limite');
    await startPhoneUpload(client, token, file('b')); expect(rows[0].upload_id).toBe('up');
  });
  it('stops when who made the code lost the access', async () => { const { token } = await make(); m.company.mockResolvedValue({ role: 'member' }); await expect(openPhoneUpload(client, token)).rejects.toThrow('não pode mais'); });
  it('tells the computer each moment, and nothing to another person or company', async () => {
    const { id, token } = await make(), see = () => phoneUploadState(client, org, user, id);
    expect(await see()).toEqual({ state: 'waiting' }); await openPhoneUpload(client, token); expect(await see()).toEqual({ state: 'opened' });
    await startPhoneUpload(client, token, file('a')); expect((await see()).state).toBe('sending');
    uploads[0].status = 'processing'; expect((await see()).state).toBe('checking'); uploads[0].status = 'ready'; expect(await see()).toEqual({ state: 'ready', mediaId: 'up' });
    await expect(phoneUploadState(client, 'outra', user, id)).rejects.toThrow('não encontrado'); await expect(phoneUploadState(client, org, 'outro', id)).rejects.toThrow('não encontrado');
  });
});
it('the QR Code has the three corner marks and refuses an address that does not fit', () => {
  const m = qrCode('https://www.connectyhub.com.br/enviar-video#abc'); expect(m).toHaveLength(41);
  for (const [x, y] of [[0, 0], [34, 0], [0, 34]]) expect([m[y][x], m[y + 1][x + 1], m[y + 3][x + 3]]).toEqual([true, false, true]);
  expect(() => qrCode('x'.repeat(107))).toThrow('longo');
});
