import { afterEach, expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';

afterEach(() => vi.unstubAllEnvs());
it.each([
  ['true', 'pilot', true],
  ['true', 'outside', false],
  ['false', 'pilot', false],
])('selects the correct upload form with flag %s for company %s', async (flag, org, expected) => {
  vi.stubEnv('SOCIAL_LARGE_UPLOADS_ENABLED', flag);
  vi.stubEnv('SOCIAL_LARGE_UPLOAD_ORGANIZATIONS', 'pilot');
  const uploads = serverModuleHarness<typeof import('@/lib/social/uploads')>('src/lib/social/uploads.ts');
  const publishing = serverModuleHarness<typeof import('@/lib/social/publishing')>('src/lib/social/publishing.ts', {'./post-comments': { keepPostComments: async () => undefined },
    './uploads': uploads,
    '@/lib/meta/creative-studio': { creativeTariffs: async () => [] },
  });
  const query = { select: () => query, eq: () => query, is: () => query, contains: () => query, order: () => query, limit: async () => ({ data: [], error: null }) };
  const overview = await publishing.publishingOverview({ from: () => query } as never, org);
  expect(overview.resumableUploads).toBe(expected);
});
