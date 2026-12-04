import 'server-only';
import {isSocialProvider} from './policy';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadInboxContext, inboxAsset, inboxGraph, readInboxPost } from '@/lib/meta/inbox-content';
import { readContentMetrics, readInsightValues, missingInsightPermissions } from '@/lib/meta/content-metrics';
import { metaRecord } from '@/lib/meta/ads-leads-context';
import { readFacebookVideoWatchMetrics } from '@/lib/meta/video-watch-metrics';
import { readFacebookVideoReports } from './facebook-video-reports';
import { readProviderInsights } from './provider-content';
import { emptyInsightValues, finiteMetric, type SocialInsight, type InsightKey } from './insights-model';
import type { Target } from './publishing-policy';

export async function readSocialInsights(client: SupabaseClient, org: string, network: Target, ids: string[], detailed = false): Promise<Record<string, SocialInsight>> {
  if (isSocialProvider(network)) return readProviderInsights(client, org, network, ids, detailed);
  if (network !== 'facebook' && network !== 'instagram') return {};
  const ctx = await loadInboxContext(client, org), accountId = inboxAsset(ctx, network);
  const basic = await readContentMetrics(ctx, network, ids);
  const result: Record<string, SocialInsight> = {};
  for (const [id, metrics] of Object.entries(basic)) {
    const insight: SocialInsight = { network, id, accountId, fetchedAt: new Date().toISOString(), values: { ...emptyInsightValues(), views: metrics.views, reach: metrics.reach, interactions: metrics.interactions }, missingPermissions: missingInsightPermissions(network, ctx.scopes ?? []), period: 'lifetime' };
    result[id] = insight;
    if (metrics.unavailable) { insight.unavailableReason = 'A rede não disponibilizou esta publicação para a conta selecionada.'; continue; }
    if (!detailed) continue;
    insight.metaAnalyticsVersion=2;
    try {
      if (network === 'instagram') {
        const post = await readInboxPost(ctx, network, id);
        insight.values.comments = post.commentsCount;
        const details = await inboxGraph(ctx, network, id, { fields: 'owner,like_count,media_product_type' });
        if (metaRecord(details.owner).id !== accountId) throw Error('Conta diferente.');
        insight.values.likes = finiteMetric(details.like_count);
        const map: Record<string,InsightKey> = { shares: 'shares', saved: 'saved', reposts:'reposts', ...(details.media_product_type === 'REELS' ? { ig_reels_video_view_total_time: 'watchSeconds' as const, ig_reels_avg_watch_time: 'averageWatchSeconds' as const, reels_skip_rate:'skipRate' as const, facebook_views:'facebookViews' as const, crossposted_views:'crosspostedViews' as const } : {}) };
        // Optional metrics fail independently; unavailable never becomes zero.
        await Promise.all(Object.entries(map).map(async ([metric, field]) => {
          try {
            const data = await inboxGraph(ctx, network, `${id}/insights`, { metric });
            const value = finiteMetric(readInsightValues(data)[metric]);
            if(field==='skipRate' && value!==null && value>100)return;
            insight.values[field] = value === null ? null : field.endsWith('Seconds') ? value / 1000 : value;
          } catch { /* Preserve available fields and mark absent values as null. */ }
        }));
      } else {
        const details = await inboxGraph(ctx, network, id, { fields: 'from,reactions.summary(total_count).limit(0),comments.summary(true).limit(0),shares' });
        if (metaRecord(details.from).id !== accountId) throw Error('Conta diferente.');
        insight.values.likes = finiteMetric(metaRecord(metaRecord(details.reactions).summary).total_count);
        insight.values.comments = finiteMetric(metaRecord(metaRecord(details.comments).summary).total_count);
        insight.values.shares = finiteMetric(metaRecord(details.shares).count);
        Object.assign(insight.values, await readFacebookVideoWatchMetrics(ctx, id, accountId));
        insight.advanced = await readFacebookVideoReports(ctx, id, accountId);
      }
      if (insight.values.likes !== null && insight.values.comments !== null) insight.values.commonInteractions = insight.values.likes + insight.values.comments;
    } catch { insight.unavailableReason = 'Resumo disponível; alguns detalhes não foram informados pela rede.'; }
  }
  return result;
}
