import { describe, expect, it } from 'vitest';
import { computeMediaRetentionDueAt, type RetentionRecord } from '@/lib/social/retention-schedule';

const mediaId = '11111111-1111-4111-8111-111111111111';
const baseRetention: RetentionRecord = {
  media_id: mediaId,
  mode: 'delete_after_publish',
  state: 'available',
  selected_at: '2026-12-01T10:00:00.000Z',
  due_at: null,
};

describe('24-hour media retention forecast', () => {
  it('computes due_at as 24h after the last confirmed destination across multiple networks', () => {
    const due = computeMediaRetentionDueAt(
      baseRetention,
      [{ id: 'p1', state: 'approved', scheduled_for: null, draft: { mediaId, targets: ['tiktok', 'instagram'] } }],
      [
        { post_id: 'p1', target: 'tiktok', status: 'published', updated_at: '2026-12-01T12:00:00.000Z' },
        { post_id: 'p1', target: 'instagram', status: 'published', updated_at: '2026-12-01T14:30:00.000Z' },
      ],
      Date.parse('2026-12-01T15:00:00.000Z'),
    );
    expect(due).toBe('2026-12-02T14:30:00.000Z');
  });

  it('keeps media protected when one destination published and another failed, queued or uncertain', () => {
    for (const status of ['failed', 'queued', 'processing', 'uncertain']) {
      const due = computeMediaRetentionDueAt(
        baseRetention,
        [{ id: 'p1', state: 'approved', scheduled_for: null, draft: { mediaId, targets: ['tiktok', 'youtube'] } }],
        [
          { post_id: 'p1', target: 'tiktok', status: 'published', updated_at: '2026-12-01T12:00:00.000Z' },
          { post_id: 'p1', target: 'youtube', status, updated_at: '2026-12-01T12:05:00.000Z' },
        ],
      );
      expect(due).toBeNull();
    }
  });

  it('keeps media protected for drafts, future schedules, kept files or secondary active posts', () => {
    // Draft only
    expect(
      computeMediaRetentionDueAt(
        baseRetention,
        [{ id: 'p1', state: 'draft', scheduled_for: null, draft: { mediaId, targets: ['tiktok'] } }],
        [],
      ),
    ).toBeNull();

    // Future schedule
    expect(
      computeMediaRetentionDueAt(
        baseRetention,
        [{ id: 'p1', state: 'approved', scheduled_for: '2026-12-05T10:00:00.000Z', draft: { mediaId, targets: ['tiktok'] } }],
        [{ post_id: 'p1', target: 'tiktok', status: 'published', updated_at: '2026-12-01T12:00:00.000Z' }],
        Date.parse('2026-12-01T15:00:00.000Z'),
      ),
    ).toBeNull();

    // Keep mode (never retroactively expired)
    expect(
      computeMediaRetentionDueAt(
        { ...baseRetention, mode: 'keep' },
        [{ id: 'p1', state: 'approved', scheduled_for: null, draft: { mediaId, targets: ['tiktok'] } }],
        [{ post_id: 'p1', target: 'tiktok', status: 'published', updated_at: '2026-12-01T12:00:00.000Z' }],
      ),
    ).toBeNull();

    // Another draft still referencing the same file via mediaIds override
    expect(
      computeMediaRetentionDueAt(
        baseRetention,
        [
          { id: 'p1', state: 'approved', scheduled_for: null, draft: { mediaId, targets: ['tiktok'] } },
          { id: 'p2', state: 'draft', scheduled_for: null, draft: { mediaId: 'other', mediaIds: { youtube: mediaId }, targets: ['youtube'] } },
        ],
        [{ post_id: 'p1', target: 'tiktok', status: 'published', updated_at: '2026-12-01T12:00:00.000Z' }],
      ),
    ).toBeNull();
  });

  it('ignores cancelled posts when another post using the file is fully published', () => {
    const due = computeMediaRetentionDueAt(
      baseRetention,
      [
        { id: 'p1', state: 'approved', scheduled_for: null, draft: { mediaId, targets: ['tiktok'] } },
        { id: 'p2', state: 'cancelled', scheduled_for: null, draft: { mediaId, targets: ['instagram'] } },
      ],
      [{ post_id: 'p1', target: 'tiktok', status: 'published', updated_at: '2026-12-01T12:00:00.000Z' }],
    );
    expect(due).toBe('2026-12-02T12:00:00.000Z');
  });
});
