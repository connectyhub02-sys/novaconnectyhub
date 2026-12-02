import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/security/credentials-crypto', () => ({ decryptCredentialValue: (s: string) => s }));
vi.mock('@/lib/social/connections', () => ({ changeSocialConnection: vi.fn() }));
vi.mock('@/lib/social/media', () => ({
  socialVideoBytes: vi.fn(async () => Buffer.alloc(20)),
  socialVideoRange: vi.fn(async (_media: unknown, start: number, end: number) => Buffer.alloc(end - start)),
}));
vi.mock('@/lib/meta/organic-publishing', () => ({
  loadMetaOrganicCredentials: vi.fn(),
  sendMetaOrganicGraphRequest: vi.fn(),
}));
vi.mock('@/lib/meta/launch-status', () => ({ metaFeatureLaunchPaused: false }));
vi.mock('@/lib/whatsapp/outbound-delivery', () => ({
  fetchWhatsappOutbound: vi.fn(),
}));
vi.mock('@/lib/whatsapp/uazapi-credentials', () => ({
  loadUazapiCredentials: vi.fn(async () => ({ baseUrl: 'https://uazapi.example.com', adminToken: 'adm' })),
}));

import {
  captionIssue,
  composeNetworkCaption,
  parseSocialDraft,
  type VideoCheck,
} from '@/lib/social/publishing-policy';
import { composerIssues } from '@/lib/social/composer-readiness';
import { videoCompatibility } from '@/lib/social/video-capabilities';
import { advanceSocialDelivery, type Delivery, type Progress } from '@/lib/social/publishers';
import { loadMetaOrganicCredentials, sendMetaOrganicGraphRequest } from '@/lib/meta/organic-publishing';
import { fetchWhatsappOutbound } from '@/lib/whatsapp/outbound-delivery';

const mediaId = '11111111-1111-4111-8111-111111111111';
const instanceId = '22222222-2222-4222-8222-222222222222';
const groupId1 = '33333333-3333-4333-8333-333333333333';
const groupId2 = '44444444-4444-4444-8444-444444444444';

const baseDraft = {
  mediaId,
  title: 'Campanha Stories + WhatsApp',
  caption: 'Veja a novidade de hoje',
  hashtags: '#connectyhub',
  targets: ['instagram_story', 'facebook_story', 'whatsapp_status', 'whatsapp_groups'] as const,
  captions: {},
  timezone: 'America/Sao_Paulo',
  whatsapp: { instanceId, targetIds: [groupId1, groupId2] },
  youtube: { privacy: 'private' as const, madeForKids: false, synthetic: false },
  tiktok: {
    privacy: 'SELF_ONLY',
    comments: false,
    duet: false,
    stitch: false,
    ownBrand: false,
    branded: false,
    consent: true,
  },
};

const verticalShortCheck: VideoCheck = {
  version: 2,
  duration: 45,
  width: 1080,
  height: 1920,
  fps: 30,
  sizeBytes: 30 * 1024 * 1024,
  videoCodec: 'h264',
  audioCodec: 'aac',
  sha256: 'hash',
  warnings: [],
};

describe('Stories & WhatsApp policy and capabilities', () => {
  it('parses Stories and WhatsApp targets and validates required group targets', () => {
    const parsed = parseSocialDraft(baseDraft);
    expect(parsed.targets).toEqual(['instagram_story', 'facebook_story', 'whatsapp_status', 'whatsapp_groups']);
    expect(parsed.whatsapp).toEqual({ instanceId, targetIds: [groupId1, groupId2] });

    expect(() =>
      parseSocialDraft({
        ...baseDraft,
        targets: ['whatsapp_groups'],
        whatsapp: { instanceId, targetIds: [] },
      }),
    ).toThrow(/grupo ou canal/i);
  });

  it('ignores caption limits for Stories and enforces 2200 chars for WhatsApp', () => {
    expect(captionIssue('instagram_story', 'a'.repeat(5000))).toBeNull();
    expect(captionIssue('facebook_story', 'a'.repeat(5000))).toBeNull();
    expect(captionIssue('whatsapp_status', 'a'.repeat(2201))).toMatch(/2200/);
    expect(captionIssue('whatsapp_groups', 'a'.repeat(2201))).toMatch(/2200/);
    expect(composeNetworkCaption(parseSocialDraft(baseDraft), 'whatsapp_status')).toBe('Veja a novidade de hoje\n\n#connectyhub');
  });

  it('flags missing WhatsApp groups in composerIssues', () => {
    const draftWithoutGroups = {
      ...parseSocialDraft({ ...baseDraft, targets: ['whatsapp_status'] }),
      targets: ['whatsapp_groups'] as const,
      whatsapp: { instanceId, targetIds: [] },
    };
    const issues = composerIssues(draftWithoutGroups as never, {
      mediaReady: true,
      compatibilityBlocks: [],
      creator: null,
      creatorLoading: false,
      commercialIncomplete: false,
    });
    expect(issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'publication-whatsapp' })]),
    );
  });

  it('enforces duration, size and aspect ratio limits for Stories and WhatsApp', () => {
    expect(videoCompatibility(verticalShortCheck, 'instagram_story').blocks).toEqual([]);
    expect(videoCompatibility(verticalShortCheck, 'facebook_story').blocks).toEqual([]);
    expect(videoCompatibility(verticalShortCheck, 'whatsapp_status').blocks).toEqual([]);
    expect(videoCompatibility(verticalShortCheck, 'whatsapp_groups').blocks).toEqual([]);

    expect(
      videoCompatibility({ ...verticalShortCheck, duration: 70 }, 'instagram_story').blocks.join(' '),
    ).toMatch(/60 segundos/);
    expect(
      videoCompatibility({ ...verticalShortCheck, sizeBytes: 120 * 1024 * 1024 }, 'instagram_story').blocks.join(' '),
    ).toMatch(/100 MB/);
    expect(
      videoCompatibility({ ...verticalShortCheck, width: 1920, height: 1080 }, 'facebook_story').blocks.join(' '),
    ).toMatch(/9:16/);
    expect(
      videoCompatibility({ ...verticalShortCheck, duration: 95 }, 'whatsapp_status').blocks.join(' '),
    ).toMatch(/90 segundos/);
    expect(
      videoCompatibility({ ...verticalShortCheck, sizeBytes: 70 * 1024 * 1024 }, 'whatsapp_groups').blocks.join(' '),
    ).toMatch(/64 MB/);
  });
});

describe('Stories & WhatsApp publishers', () => {
  beforeEach(() => {
    vi.mocked(loadMetaOrganicCredentials).mockReset();
    vi.mocked(sendMetaOrganicGraphRequest).mockReset();
    vi.mocked(fetchWhatsappOutbound).mockReset();
  });

  it('publishes Instagram Stories with media_type=STORIES and without caption', async () => {
    vi.mocked(loadMetaOrganicCredentials).mockResolvedValue({
      accessToken: 'ig-token',
      pageAccessToken: 'page-token',
      pageId: 'page-1',
      instagramBusinessId: 'ig-1',
      appSecret: 'secret',
      graphVersion: 'v22.0',
    });
    vi.mocked(sendMetaOrganicGraphRequest)
      .mockResolvedValueOnce({ ok: true, httpStatus: 200, data: { id: 'story-container-1' } } as never)
      .mockResolvedValueOnce({ ok: true, httpStatus: 200, data: { status_code: 'FINISHED' } } as never)
      .mockResolvedValueOnce({ ok: true, httpStatus: 200, data: { id: 'ig-story-published-1' } } as never);

    const delivery: Delivery = {
      id: 'del-ig-story',
      organization_id: 'org-1',
      post_id: 'post-1',
      target: 'instagram_story',
      account_id: 'ig-1',
      connection_id: null,
      progress: {},
      lease_id: 'lease-1',
      attempts: 1,
      created_at: new Date().toISOString(),
    };
    const save = vi.fn(async () => {});
    const result = await advanceSocialDelivery({
      client: {} as never,
      delivery,
      draft: parseSocialDraft(baseDraft),
      media: {
        id: mediaId,
        title: 'Story.mp4',
        metadata: {},
        url: 'https://media.example.com/story.mp4',
        size: 1024,
        check: verticalShortCheck,
      },
      save,
    });

    expect(result).toMatchObject({ done: true, id: 'ig-story-published-1' });
    const createCall = vi.mocked(sendMetaOrganicGraphRequest).mock.calls[0]?.[0];
    expect(createCall?.body).toMatchObject({
      media_type: 'STORIES',
      video_url: 'https://media.example.com/story.mp4',
    });
    expect(createCall?.body?.caption).toBeUndefined();
  });

  it('publishes Facebook Stories via video_stories endpoint without caption', async () => {
    vi.mocked(loadMetaOrganicCredentials).mockResolvedValue({
      accessToken: 'ig-token',
      pageAccessToken: 'page-token',
      pageId: 'page-1',
      instagramBusinessId: 'ig-1',
      appSecret: 'secret',
      graphVersion: 'v22.0',
    });
    vi.mocked(sendMetaOrganicGraphRequest)
      .mockResolvedValueOnce({ ok: true, httpStatus: 200, data: { video_id: 'fb-story-vid-1', upload_url: 'https://rupload.facebook.com/upload' } } as never)
      .mockResolvedValueOnce({ ok: true, httpStatus: 200, data: { success: true } } as never)
      .mockResolvedValueOnce({ ok: true, httpStatus: 200, data: { post_id: 'fb-story-post-1' } } as never);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const delivery: Delivery = {
      id: 'del-fb-story',
      organization_id: 'org-1',
      post_id: 'post-1',
      target: 'facebook_story',
      account_id: 'page-1',
      connection_id: null,
      progress: {},
      lease_id: 'lease-1',
      attempts: 1,
      created_at: new Date().toISOString(),
    };
    const result = await advanceSocialDelivery({
      client: {} as never,
      delivery,
      draft: parseSocialDraft(baseDraft),
      media: {
        id: mediaId,
        title: 'Story.mp4',
        metadata: {},
        url: 'https://media.example.com/story.mp4',
        size: 1024,
        check: verticalShortCheck,
      },
      save: vi.fn(async () => {}),
    });

    expect(result.done).toBe(false);
    const startCall = vi.mocked(sendMetaOrganicGraphRequest).mock.calls[0]?.[0];
    expect(startCall?.endpointPath).toContain('video_stories');
    expect(startCall?.body?.description).toBeUndefined();
    expect(delivery.progress.meta?.videoId).toBe('fb-story-vid-1');
    vi.unstubAllGlobals();
  });

  it('publishes WhatsApp Status via /send/status with sending checkpoint', async () => {
    vi.mocked(fetchWhatsappOutbound).mockResolvedValue(
      new Response(JSON.stringify({ id: 'wa-status-1' }), { status: 200 }),
    );
    const instanceQuery = {
      select: () => instanceQuery,
      eq: () => instanceQuery,
      maybeSingle: async () => ({
        data: {
          id: instanceId,
          organization_id: 'org-1',
          display_name: 'Loja',
          phone_number: '5511999990000',
          instance_token_encrypted: 'tok-secret',
          status: 'connected',
          metadata: {},
        },
        error: null,
      }),
    };
    const delivery: Delivery = {
      id: 'del-wa-status',
      organization_id: 'org-1',
      post_id: 'post-1',
      target: 'whatsapp_status',
      account_id: instanceId,
      connection_id: null,
      progress: {},
      lease_id: 'lease-1',
      attempts: 1,
      created_at: new Date().toISOString(),
    };
    const savedProgress: Progress[] = [];
    const result = await advanceSocialDelivery({
      client: { from: () => instanceQuery } as never,
      delivery,
      draft: parseSocialDraft(baseDraft),
      media: {
        id: mediaId,
        title: 'Status.mp4',
        metadata: {},
        url: 'https://media.example.com/status.mp4',
        size: 1024,
        check: verticalShortCheck,
      },
      save: async p => {
        savedProgress.push(structuredClone(p));
      },
    });

    expect(result).toMatchObject({ done: true, id: 'wa-status-1' });
    expect(savedProgress[0]?.whatsapp?.phase).toBe('sending');
    expect(vi.mocked(fetchWhatsappOutbound)).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(fetchWhatsappOutbound).mock.calls[0];
    expect(url).toBe('https://uazapi.example.com/send/status');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      type: 'video',
      file: 'https://media.example.com/status.mp4',
      text: 'Veja a novidade de hoje\n\n#connectyhub',
    });
  });

  it('checkpoints each WhatsApp group target and refuses blind retry on uncertain phase', async () => {
    vi.mocked(fetchWhatsappOutbound)
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'msg-1' }), { status: 200 }))
      .mockRejectedValueOnce(new Error('timeout after send'));

    const instanceQuery = {
      select: () => instanceQuery,
      eq: () => instanceQuery,
      maybeSingle: async () => ({
        data: {
          id: instanceId,
          organization_id: 'org-1',
          display_name: 'Loja',
          phone_number: '5511999990000',
          instance_token_encrypted: 'tok-secret',
          status: 'connected',
          metadata: {},
        },
        error: null,
      }),
    };
    const targetsQuery = {
      select: () => targetsQuery,
      eq: () => targetsQuery,
      in: () => ({
        eq: async () => ({
          data: [
            { id: groupId1, whatsapp_instance_id: instanceId, provider_jid: '120363001@g.us', display_name: 'Grupo VIP', target_type: 'group', enabled: true },
            { id: groupId2, whatsapp_instance_id: instanceId, provider_jid: '120363002@newsletter', display_name: 'Canal Oficial', target_type: 'newsletter', enabled: true },
          ],
          error: null,
        }),
      }),
    };
    const client = {
      from: (table: string) => (table === 'whatsapp_channel_targets' ? targetsQuery : instanceQuery),
    };
    const delivery: Delivery = {
      id: 'del-wa-groups',
      organization_id: 'org-1',
      post_id: 'post-1',
      target: 'whatsapp_groups',
      account_id: instanceId,
      connection_id: null,
      progress: {},
      lease_id: 'lease-1',
      attempts: 1,
      created_at: new Date().toISOString(),
    };

    await expect(
      advanceSocialDelivery({
        client: client as never,
        delivery,
        draft: parseSocialDraft(baseDraft),
        media: {
          id: mediaId,
          title: 'Grupo.mp4',
          metadata: {},
          url: 'https://media.example.com/grupo.mp4',
          size: 1024,
          check: verticalShortCheck,
        },
        save: async () => {},
      }),
    ).rejects.toThrow(/timeout/i);

    expect(delivery.progress.whatsapp?.sentTargetIds).toEqual([groupId1]);
    expect(delivery.progress.whatsapp?.phase).toBe('sending');

    // Subsequent call must NOT blindly resend when phase === 'sending'.
    vi.mocked(fetchWhatsappOutbound).mockClear();
    await expect(
      advanceSocialDelivery({
        client: client as never,
        delivery,
        draft: parseSocialDraft(baseDraft),
        media: {
          id: mediaId,
          title: 'Grupo.mp4',
          metadata: {},
          url: 'https://media.example.com/grupo.mp4',
          size: 1024,
          check: verticalShortCheck,
        },
        save: async () => {},
      }),
    ).rejects.toThrow(/incerto/i);
    expect(vi.mocked(fetchWhatsappOutbound)).not.toHaveBeenCalled();
  });
});
