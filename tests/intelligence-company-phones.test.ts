import { it, expect, vi, afterEach, describe } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { phoneFormats, phoneSearchQuery, companySummary } from '@/lib/intelligence/phone-companies';
import { lookupPhoneCompanies, findBusinesses } from '@/lib/intelligence/company-phone-index';
import { buildConsultationPdf } from '@/lib/intelligence/report-pdf';
vi.mock('server-only', () => ({}));
const dirs: string[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const cell = '11998761234',
  legacy = '1198761234',
  cnpj = '11222333000181';
function fixture(rows: string[][]) {
  const dir = mkdtempSync(join(tmpdir(), 'company-phones-'));
  dirs.push(dir);
  const file = join(dir, 'phones.idx');
  const records = rows.map(
    ([digits, id]) => createHash('sha256').update(digits).digest('hex').slice(0, 16) + id + '\n',
  );
  writeFileSync(file, '2026-12\n' + records.sort().join(''));
  return file;
}
describe('empresas por telefone', () => {
  it('normalizes local and international mobiles and preserves fixed lines', () => {
    for (const s of ['+55 (11) 99876-1234', '005511998761234', cell])
      expect(phoneFormats(s)).toEqual([cell, legacy]);
    expect(phoneFormats(legacy)).toEqual([legacy, cell]);
    expect(phoneFormats('1134561234')).toEqual(['1134561234']);
    expect(phoneFormats('11934561234')).toEqual(['11934561234']);
    for (const s of ['+1 415 234-5678', '', 'TODOS', '11999999999', '01988881234'])
      expect(phoneFormats(s)).toEqual([]);
    expect(phoneSearchQuery([cell, legacy], true)).toContain('"(11) 9876-1234"');
  });
  it('uses a valid digit variation, verifies the CNPJ and excludes unrelated personal data', async () => {
    const file = fixture([
      [legacy, cnpj],
      ['2133331111', '22333444000199'],
    ]);
    const fetcher = vi.fn(async () =>
      Response.json({
        cnpj,
        ddd_telefone_1: legacy,
        nome_fantasia: 'Loja teste',
        descricao_situacao_cadastral: 'ATIVA',
        qsa: [{ nome_socio: 'PRIVATE' }],
        email: 'PRIVATE',
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    const data = await lookupPhoneCompanies(cell, true, file);
    expect(data.companies).toMatchObject([
      { cnpj, phone: legacy, confirmation: 'matched', name: 'Loja teste' },
    ]);
    expect(JSON.stringify(data)).not.toContain('PRIVATE');
    expect(fetcher).toHaveBeenCalledWith('https://brasilapi.com.br/api/cnpj/v1/' + cnpj, expect.anything());
    const pdf = await buildConsultationPdf('Telefone', {
      requestId: 'teste',
      sandbox: false,
      result: { empresas_por_telefone: companySummary(data) },
    });
    expect(pdf.length).toBeGreaterThan(1000);
  });
  it('prefers exact matches, deduplicates CNPJs and limits shared numbers', async () => {
    const file = fixture([
      [legacy, cnpj],
      [cell, cnpj],
      ...[2, 3, 4].map((n) => [legacy, String(n).repeat(14)]),
    ]);
    expect(await findBusinesses([cell, legacy], file)).toMatchObject({
      limited: true,
      matches: [
        [cnpj, cell],
        ['2'.repeat(14), legacy],
        ['3'.repeat(14), legacy],
      ],
    });
  });
  it('distinguishes absence, unavailability, divergence and bad snapshots', async () => {
    const file = fixture([[cell, cnpj]]);
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error())
      .mockResolvedValueOnce(
        Response.json({ cnpj, ddd_telefone_1: '2133331111', descricao_situacao_cadastral: 'ATIVA' }),
      );
    vi.stubGlobal('fetch', fetcher);
    expect((await lookupPhoneCompanies('2133331111', true, file)).companies).toEqual([]);
    expect((await lookupPhoneCompanies(cell, false, file)).companies[0].confirmation).toBe('unavailable');
    expect(fetcher).not.toHaveBeenCalled();
    expect((await lookupPhoneCompanies(cell, true, file)).companies[0].confirmation).toBe('unavailable');
    expect((await lookupPhoneCompanies(cell, true, file)).companies[0].confirmation).toBe('changed');
    writeFileSync(file, 'invalid');
    await expect(lookupPhoneCompanies(cell, true, file)).rejects.toThrow();
  });
});
