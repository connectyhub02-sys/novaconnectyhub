import { it, expect, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { buildConsultationPdf } from '@/lib/intelligence/report-pdf';
import { apiBrasilHttpRequest, parseApiBrasilResult } from '@/lib/intelligence/providers/apibrasil';
import { executeIntelligenceQuery } from '@/lib/intelligence/gateway';
import { requestResult } from '@/lib/intelligence/panel';
import { canReadPanelReports, isPanelReport } from '@/lib/intelligence/report-access';
import reports from '@/lib/intelligence/apibrasil-reports.json';
import { getIntelligenceService } from '@/lib/intelligence/catalog';
vi.mock('server-only', () => ({}));
const cpf = '12345678909',
  phone = '11999998888';
function parse(code: string, data: object) {
  return parseApiBrasilResult(
    {
      structuredContent: { ok: true, data: { tax: '0,350', error: false, data, user: { email: 'segredo' } } },
    },
    code,
    { cpf: code.startsWith('br.cpf') ? cpf : null, phone: code.startsWith('br.phone') ? phone : null },
  );
}
it('checks CPF, phone and fixed contracts before dispatch', () => {
  for (const item of reports) {
    expect(isPanelReport(item.code)).toBe(true);
    expect(getIntelligenceService(item.code)?.requiresAuthorization).toBe(true);
  }
  expect(apiBrasilHttpRequest('br.cpf.profile', { cpf: '123.456.789-09' }).payload).toEqual({
    cpf,
    tipo: 'cadastro-pf-basico',
    homolog: false,
  });
  for (const bad of ['12345678900', '11111111111', 'foo' + cpf])
    expect(() => apiBrasilHttpRequest('br.cpf.profile', { cpf: bad })).toThrow('INVALID');
  expect(apiBrasilHttpRequest('br.phone.records', { phone: '+55 (11) 99999-8888' }).payload.telefone).toBe(
    phone,
  );
  expect(apiBrasilHttpRequest('br.phone.profile', { phone }).payload.celular).toBe(phone);
  expect(() => apiBrasilHttpRequest('br.phone.profile', { phone: '1134567890' })).toThrow('INVALID');
});
it('keeps the nested Receita field, rejects mismatched identifiers and hides infrastructure', () => {
  const conteudo = { documento: cpf, situacao_receita: 'REGULAR' };
  expect(parse('br.cpf.status', { content: { nome: { conteudo } } }).result).toMatchObject({
    content: { nome: { conteudo } },
  });
  expect(() => parse('br.cpf.status', { code: 200 })).toThrow('UNCERTAIN');
  expect(() => parse('br.cpf.profile', { documento: '00000000000' })).toThrow('UNCERTAIN');
  expect(() => parse('br.phone.records', { telefone: '11911111111' })).toThrow('UNCERTAIN');
  expect(() => parse('br.phone.profile', { entrada: { celular: '11911111111' } })).toThrow('UNCERTAIN');
});
it('keeps every row and generates a multipage document', async () => {
  const data = {
    documento: cpf,
    telefones: Array.from({ length: 17 }, (_, i) => ({
      numero: 'Exemplo ' + i,
      tipo: 'Celular',
      whatsapp: false,
    })),
    emails: ['a', 'b', 'c'],
    enderecos: [{ cidade: 'São José' }, { cidade: 'B' }, { cidade: 'C' }],
  };
  const report = parse('br.cpf.profile', { dados: { ...data, pdf: 'segredo', user: 'segredo' } });
  expect(report.result).toEqual(data);
  const bytes = await buildConsultationPdf('Cadastro por CPF', {
    ...report,
    requestId: 'teste',
    sandbox: true,
  });
  expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(1);
});
it('isolates reports from agents, batches, API keys and unprivileged readers', async () => {
  const req = {
    serviceCode: 'br.cpf.profile',
    input: { cpf },
    executorOrganizationId: 'org',
    walletOrganizationId: 'org',
  };
  for (const channel of ['agent', 'api', 'batch'] as const)
    await expect(executeIntelligenceQuery({ ...req, channel }, {} as never)).rejects.toThrow('UNAVAILABLE');
  await expect(executeIntelligenceQuery({ ...req, channel: 'panel' }, {} as never)).rejects.toThrow(
    'AUTHORIZATION',
  );
  expect(canReadPanelReports(false, 'member')).toBe(false);
  expect(canReadPanelReports(false, 'owner')).toBe(true);
  const db = {
    from: () => db,
    select: () => db,
    eq: () => db,
    maybeSingle: async () => ({
      data: { service_code: req.serviceCode, channel: 'panel', expires_at: '2000-01-01' },
    }),
  };
  await expect(requestResult('org', 'id', db as never)).rejects.toThrow('NOT_FOUND');
  expect((await requestResult('org', 'id', db as never, true)).response).toBeNull();
});

it('normalizes related addresses in both phone formats without dropping records', () => {
  const vinculos = [{ enderecos: [[]] }, { enderecos: [[{ cidade: 'A' }], [{ cidade: 'B' }]] }];
  expect(parse('br.phone.records', { telefone: phone, vinculos }).result).toMatchObject({
    vinculos: [{ enderecos: [] }, { enderecos: [{ cidade: 'A' }, { cidade: 'B' }] }],
  });
});
