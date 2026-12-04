import { graphId, inboxGraph, type InboxContext } from './inbox-content';
import { metaRecord } from './ads-leads-context';
import { readInsightValues } from './content-metrics';

/** Video IDs differ from Page post IDs. Resolve the attachment and verify its owner independently. */
export async function readFacebookVideoWatchMetrics(ctx: InboxContext, postId: string, pageId: string) {
  const result: { watchSeconds: number | null; averageWatchSeconds: number | null } = { watchSeconds: null, averageWatchSeconds: null };
  try {
    const videoId = await ownedFacebookVideo(ctx,postId,pageId);
    if(!videoId)return result;
    const fields = {
      watchSeconds: ['post_video_view_time', 'total_video_view_total_time'],
      averageWatchSeconds: ['post_video_avg_time_watched', 'total_video_avg_time_watched'],
    } as const;
    await Promise.all(Object.entries(fields).map(async ([field, metrics]) => {
      for (const metric of metrics) {
        try {
          const data = await inboxGraph(ctx, 'facebook', `${videoId}/video_insights`, { metric, period: 'lifetime' });
          const value = readInsightValues(data)[metric];
          if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
            result[field as keyof typeof result] = value / 1000;
            break;
          }
        } catch { /* Each optional metric fails independently; try the conventional video metric. */ }
      }
    }));
  } catch { /* Preserve the post's basic counters when attachment/video metadata is unavailable. */ }
  return result;
}

export async function ownedFacebookVideo(ctx: InboxContext, postId: string, pageId: string): Promise<string|null> {
  if (!graphId(postId) || !graphId(pageId) || (postId.includes('_') && !postId.startsWith(`${pageId}_`))) return null;
  if (!['read_insights', 'pages_manage_engagement'].every(scope => ctx.scopes?.includes(scope))) return null;

    let videoId = postId;
    if (postId.includes('_')) {
      const post = await inboxGraph(ctx, 'facebook', postId, { fields: 'from,attachments{target,media_type}' });
      if (metaRecord(post.from).id !== pageId) return null;
      const attachments = metaRecord(post.attachments).data;
      // A multi-video post cannot be represented by the metrics of only its first video.
      if (!Array.isArray(attachments) || attachments.length !== 1) return null;
      const attachment = metaRecord(attachments[0]);
      const target = metaRecord(attachment.target).id;
      if (attachment.media_type !== 'video' || !graphId(target) || target.includes('_')) return null;
      videoId = target;
    }
    const video = await inboxGraph(ctx, 'facebook', videoId, { fields: 'from' });
    if (metaRecord(video.from).id !== pageId) return null;
    return videoId;
}
