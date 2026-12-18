import { it, expect, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { serverModuleHarness } from './helpers/server-module-harness';
import { socialUploadPartBytes } from '@/lib/social/upload-policy';
function fixture({ allowed = true, enabled = true, pilotAllowed = true, sameOrigin = true } = {}) {
  const access = vi.fn(async (shell: string, org: string) => { if (!allowed || org !== 'own') throw Error('Acesso negado'); return { client: {}, organizationId: org, workspace: { user: { id: 'user' } } }; });
  const write = vi.fn(async () => ({ received: 20 })), start = vi.fn(), contract = vi.fn(), read = vi.fn(async () => ({ enabled, uploads: [] }));
  const guard = vi.fn((input: unknown) => { void input; return { ok: true }; });
  const route = serverModuleHarness<typeof import('@/app/api/dashboard/social/uploads/route')>('src/app/api/dashboard/social/uploads/route.ts', {
    'next/server': { NextResponse }, '@/lib/social/access': { socialAccess: access },
    '@/lib/social/oauth': { socialFailure: (e: Error) => NextResponse.json({ error: e.message }, { status: 403 }) },
    '@/lib/security/same-origin-request': { isSameOriginRequest: () => sameOrigin }, '@/lib/security/public-request-guard': { validatePublicWriteRequest: guard },
    '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: vi.fn() }, '@/lib/billing/publishing-service-access': { assertPublishingContract: contract },
    '@/lib/social/media': { boundedBytes: async (body: ReadableStream) => Buffer.from(await new Response(body).arrayBuffer()) },
    '@/lib/social/upload-policy': { socialUploadPartBytes },
    '@/lib/social/uploads': { largeUploadsEnabled: (org?: string) => enabled && (!org || pilotAllowed), socialUploadOverview: read, startSocialUpload: start, writeSocialUploadPart: write },
  }); return { route, access, write, start, contract, read, guard };
}
const request = (shell: string, org = 'own') => new NextRequest(`https://app.test/api/dashboard/social/uploads?shell=${shell}&companyId=${org}&action=part&id=receipt&part=1`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: Buffer.alloc(20) });
it.each(['admin', 'client'])('requires write access and an active contract before accepting a block in %s', async shell => {
  const f = fixture(); expect((await f.route.POST(request(shell))).status).toBe(200);
  expect(f.access).toHaveBeenCalledWith(shell, 'own', true, undefined, true); expect(f.contract).toHaveBeenCalledWith('own', {});
  expect(f.write).toHaveBeenCalledWith({}, 'own', 'receipt', 1, Buffer.alloc(20)); expect(f.guard.mock.calls[0][0]).toMatchObject({ maxPayloadBytes: socialUploadPartBytes });
});
it('does not consume a block when the tenant, manager role, contract, origin or rollout flag denies access', async () => {
  const denied = [fixture({ allowed: false }), fixture({ sameOrigin: false }), fixture({ enabled: false }), fixture()];
  denied[3].contract.mockRejectedValue(Error('Contrato suspenso'));
  for (const f of denied) { expect((await f.route.POST(request('client'))).status).toBeGreaterThanOrEqual(400); expect(f.write).not.toHaveBeenCalled(); }
  const foreign = fixture(); await foreign.route.POST(request('admin', 'foreign')); expect(foreign.write).not.toHaveBeenCalled();
});
it.each(['admin', 'client'])('does not accept upload data outside the pilot company in %s', async shell => {
  const f = fixture({ pilotAllowed: false });
  expect((await f.route.POST(request(shell))).status).toBe(503);
  expect(f.write).not.toHaveBeenCalled(); expect(f.start).not.toHaveBeenCalled();
});
