import { afterEach, expect, it, vi } from 'vitest';
import { Inngest } from 'inngest';
import { serve } from 'inngest/next';
import { NextRequest } from 'next/server';
import { serverModuleHarness } from './helpers/server-module-harness';

afterEach(() => vi.unstubAllEnvs());
it('keeps the real SDK response alive while validation runs, then returns the final result', async () => {
  vi.stubEnv('SOCIAL_LARGE_UPLOADS_ENABLED', 'true');
  const network = vi.fn(async () => { throw Error('External network is disabled in this test'); });
  const client = new Inngest({ id: 'upload-test', isDev: true, fetch: network });
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const fn = client.createFunction({ id: 'validate', triggers: [{ event: 'test/validate' }] }, async () => {
    await pending; return { ready: true };
  });
  const route = serverModuleHarness<typeof import('@/app/api/inngest/route')>('src/app/api/inngest/route.ts', {
    'inngest/next': { serve }, '@/lib/inngest/client': { inngest: client }, '@/lib/inngest/functions': { functions: [fn] },
  });
  const request = new NextRequest('http://localhost/api/inngest?fnId=upload-test-validate&stepId=step', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: 1, event: { name: 'test/validate', data: {} }, events: [], steps: {}, ctx: { run_id: 'synthetic-run', use_api: false } }),
  });
  try {
    const response = await route.POST(request, undefined);
    expect(response.status).toBe(201);
    const reader = response.body!.getReader();
    const heartbeat = await reader.read();
    expect(new TextDecoder().decode(heartbeat.value)).toBe(' ');
    finish();
    let result = '';
    for (;;) { const part = await reader.read(); if (part.done) break; result += new TextDecoder().decode(part.value); }
    const envelope = JSON.parse(result);
    expect(envelope.status).toBe(200);
    expect(JSON.parse(envelope.body)).toEqual({ ready: true });
    expect(network).not.toHaveBeenCalled();
  } finally { finish(); }
}, 15000);
