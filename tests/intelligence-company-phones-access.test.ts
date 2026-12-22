import { beforeEach, it, expect, vi } from 'vitest';
import { NextResponse } from 'next/server';
import { POST } from '@/app/api/intelligence/phone-companies/route';

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  panel: vi.fn(),
  wallet: vi.fn(),
  run: vi.fn(),
  rate: vi.fn(),
  query: vi.fn(),
  eq: vi.fn(),
  origin: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin-auth', () => ({ requirePlatformAdmin: mocks.admin }));
vi.mock('@/lib/admin/operation-units', () => ({ selectedOperationUnit: async () => ({ id: 'unit' }) }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => client }));
vi.mock('@/lib/security/same-origin-request', () => ({ isSameOriginRequest: mocks.origin }));
vi.mock('@/lib/security/credentials-crypto', () => ({ decryptCredentialValue: (s: string) => s }));
vi.mock('@/lib/intelligence/access', () => ({
  panelAccess: mocks.panel,
  readJson: (r: Request) => r.json(),
  IntelligenceError: class extends Error {
    constructor(
      message: string,
      public status: number,
    ) {
      super(message);
    }
  },
  errorResponse: (e: { status: number }) => Response.json({}, { status: e.status ?? 500 }),
}));
vi.mock('@/lib/intelligence/wallet', () => ({ getIntelligenceWalletSummary: mocks.wallet }));
vi.mock('@/lib/intelligence/company-phone-index', () => ({ publicCompanySearch: mocks.run }));
const chain = { select: () => chain, eq: mocks.eq, maybeSingle: mocks.query };
const client = { rpc: mocks.rate, from: () => chain };
const base = {
  serviceCode: 'br.phone.profile',
  unitId: 'unit',
  internal: true,
  phone: '11998761234',
  authorizationGranted: true,
  purpose: 'Cadastro comercial',
};
const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const send = (values: Record<string, unknown> = {}) =>
  POST(
    new Request('https://example.test/api/intelligence/phone-companies', {
      method: 'POST',
      body: JSON.stringify({ ...base, ...values }),
    }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  mocks.origin.mockReturnValue(true);
  mocks.rate.mockResolvedValue({ error: null });
  mocks.admin.mockResolvedValue({ userId: 'actor' });
  mocks.panel.mockResolvedValue({ organizationId: 'unit', client, workspace: { user: { id: 'user' } } });
  mocks.wallet.mockResolvedValue({ hasAccess: true, allowedServiceCodes: [base.serviceCode] });
  mocks.eq.mockReturnValue(chain);
  mocks.query.mockResolvedValue({ data: null });
  mocks.run.mockResolvedValue({ companies: [] });
});
it('restricts access to the authenticated panel, unit and authorized phone service', async () => {
  expect((await send({ unitId: 'other' })).status).toBe(409);
  expect((await send({ serviceCode: 'web.search' })).status).toBe(400);
  expect((await send({ authorizationGranted: false })).status).toBe(403);
  expect((await send({ purpose: ' ' })).status).toBe(403);
  mocks.admin.mockResolvedValue(NextResponse.json({}, { status: 401 }));
  expect((await send()).status).toBe(401);
  mocks.origin.mockReturnValue(false);
  expect((await send()).status).toBe(403);
  expect(mocks.run).not.toHaveBeenCalled();
});
it('checks client permissions and rights, without charging the wallet', async () => {
  mocks.wallet.mockResolvedValueOnce({ hasAccess: true, allowedServiceCodes: [] });
  expect((await send({ internal: false })).status).toBe(403);
  expect(mocks.panel).toHaveBeenCalledWith(expect.any(Request), true);
  expect((await send({ internal: false })).status).toBe(403);
  expect(mocks.run).not.toHaveBeenCalled();
  const r = await send();
  expect(r.status).toBe(200);
  expect(r.headers.get('cache-control')).toContain('no-store');
  expect(mocks.rate).toHaveBeenCalledTimes(1);
  expect(mocks.rate).toHaveBeenCalledWith('take_intelligence_rate', expect.anything());
  expect(mocks.run).toHaveBeenCalledWith(client, base.phone);
});
it('checks organization, channel, expiry and original number when reopening history', async () => {
  const payload = { requestId: id, phone: '21988761234', authorizationGranted: false };
  expect((await send(payload)).status).toBe(404);
  expect(mocks.eq).toHaveBeenCalledWith('organization_id', 'unit');
  expect(mocks.eq).toHaveBeenCalledWith('channel', 'admin_internal');
  const saved = {
    response_cipher: JSON.stringify({
      requestId: id,
      serviceCode: base.serviceCode,
      sandbox: false,
      result: { entrada: { celular: base.phone } },
    }),
  };
  mocks.query.mockResolvedValueOnce({ data: { ...saved, expires_at: '2000-01-01' } });
  expect((await send(payload)).status).toBe(404);
  mocks.query.mockResolvedValueOnce({ data: { ...saved, expires_at: '2099-01-01' } });
  expect((await send({ ...payload, internal: false })).status).toBe(200);
  expect(mocks.eq).toHaveBeenCalledWith('channel', 'panel');
  expect(mocks.run).toHaveBeenCalledTimes(1);
  expect(mocks.run).toHaveBeenCalledWith(client, base.phone);
});
it('stops before lookup if rate limited', async () => {
  mocks.rate.mockResolvedValue({ error: true });
  expect((await send()).status).toBe(429);
  expect(mocks.run).not.toHaveBeenCalled();
});
