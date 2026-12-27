import type { SocialDraft, Target } from './publishing-policy';

export type RetentionRecord = {
  media_id: string;
  mode: string;
  state: string;
  selected_at?: string | null;
  due_at: string | null;
  deleted_at?: string | null;
};

export type RetentionPostRef = {
  id: string;
  state: string;
  scheduled_for: string | null;
  draft: Pick<SocialDraft, 'mediaId' | 'mediaIds' | 'targets' | 'whatsapp' | 'gallery'>;
};

export type RetentionDeliveryRef = {
  post_id: string;
  target: Target;
  status: string;
  updated_at?: string | null;
};

function postUsesMedia(post: RetentionPostRef, mediaId: string): boolean {
  if (post.draft?.mediaId === mediaId) return true;
  if (post.draft?.gallery?.includes(mediaId)) return true;
  if (post.draft?.whatsapp?.gallery?.includes(mediaId)) return true;
  if (post.draft?.mediaIds && Object.values(post.draft.mediaIds).includes(mediaId)) return true;
  return false;
}

/**
 * Mirrors SQL `social_media_retention_due` so the UI can show the scheduled
 * 24-hour removal timestamp as soon as all chosen destinations are confirmed,
 * without waiting for the cleanup cron to populate `due_at`.
 */
export function computeMediaRetentionDueAt(
  retention: RetentionRecord | null | undefined,
  posts: RetentionPostRef[],
  deliveries: RetentionDeliveryRef[],
  nowMs = Date.now(),
): string | null {
  if (!retention || retention.mode !== 'delete_after_publish' || retention.state === 'deleted') return null;
  if (retention.due_at) return retention.due_at;

  const relatedPosts = posts.filter(post => postUsesMedia(post, retention.media_id) && post.state !== 'cancelled');
  if (!relatedPosts.length) return null;

  let lastPublishedMs: number | null = null;
  for (const post of relatedPosts) {
    if (post.state !== 'approved') return null;
    if (post.scheduled_for && Date.parse(post.scheduled_for) > nowMs) return null;
    const targets = Array.isArray(post.draft?.targets) ? post.draft.targets : [];
    if (!targets.length) return null;

    const postDeliveries = deliveries.filter(d => d.post_id === post.id);
    // WhatsApp may have one delivery per number.
    if (new Set(postDeliveries.map(d => d.target)).size !== targets.length) return null;
    if (postDeliveries.some(d => d.status !== 'published')) return null;

    for (const delivery of postDeliveries) {
      const ts = delivery.updated_at ? Date.parse(delivery.updated_at) : NaN;
      if (!Number.isFinite(ts)) return null;
      lastPublishedMs = lastPublishedMs === null ? ts : Math.max(lastPublishedMs, ts);
    }
  }

  if (lastPublishedMs === null) return null;
  const selectedMs = retention.selected_at ? Date.parse(retention.selected_at) : NaN;
  const baselineMs = Number.isFinite(selectedMs) ? Math.max(lastPublishedMs, selectedMs) : lastPublishedMs;
  return new Date(baselineMs + 24 * 60 * 60 * 1000).toISOString();
}
