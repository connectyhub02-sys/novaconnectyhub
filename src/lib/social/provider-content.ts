import 'server-only';
import {isExtendedProvider} from './extended-providers';
import {extendedContent,extendedInsights} from './extended-content';
import type { SupabaseClient } from '@supabase/supabase-js';
import { socialToken } from './publishers';
import { emptyInsightValues, finiteMetric, validSocialId, type SocialInsight, type SocialRemotePost } from './insights-model';
import { tiktokNumbersToken, tiktokVideoNumbers } from '@/lib/tiktok-social/numbers';
import { missingSocialInsightScopes, type SocialProvider } from './policy';
import { parseYoutubeDaily, parseYoutubeSummary, parseYoutubeReport, youtubeReportDefinitions } from './youtube-analytics';
import type { AdvancedReportKey } from './insights-model';

export const youtubeAnalyticsScope = 'https://www.googleapis.com/auth/yt-analytics.readonly';
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const rows = (value: unknown) => Array.isArray(value) ? value.map(record) : [];
const text = (value: unknown) => typeof value === 'string' ? value : '';
const count = (value: unknown) => value === undefined || value === null || value === '' ? null : finiteMetric(Number(value));
const analyticsDay = (value: string | number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
const safeImage = (value: unknown) => { try { const url = new URL(text(value)); return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null; } catch { return null; } };

async function json(url: URL, token: string, body?: unknown) {
  const response = await fetch(url.toString(), { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000) });
  const data = record(await response.json().catch(() => null));
  if (!response.ok || (data.error && record(data.error).code !== 'ok')) throw Error('A rede não disponibilizou os dados. Confira a autorização e tente novamente mais tarde.', { cause: { status: response.status } });
  return data;
}
function youtubeUrl(path: string, params: Record<string, string>) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url;
}
const tiktokFields = 'id,title,video_description,create_time,cover_image_url,duration,share_url,view_count,like_count,comment_count,share_count';
function tiktokPost(item: Record<string, unknown>, accountId: string): SocialRemotePost {
  const share = safeImage(item.share_url);
  const permalink = share && ['tiktok.com', 'www.tiktok.com'].includes(new URL(share).hostname) ? share : null;
  return { network: 'tiktok', accountId, id: text(item.id), title: text(item.title), caption: text(item.video_description) || text(item.title), timestamp: new Date(Number(item.create_time) * 1000).toISOString(), permalink, media: [{ type: 'video', url: null, thumbnail: safeImage(item.cover_image_url), ...(Number(item.duration) > 0 ? { duration: Number(item.duration) } : {}) }], commentsCount: count(item.comment_count) };
}
/** "PT1M5S" as seconds; null for lives that have not ended and for anything else. */
export function isoSeconds(value: unknown): number | null {
  const time = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(text(value));
  return time ? Number(time[1] ?? 0) * 86400 + Number(time[2] ?? 0) * 3600 + Number(time[3] ?? 0) * 60 + Number(time[4] ?? 0) || null : null;
}
type Size = { width: number; height: number };
/** YouTube does not say what is a Short: it gives the length and, to the owner, the measures of the file that was sent. */
export function youtubeShape(item: Record<string, unknown>, file?: Record<string, unknown>) {
  const duration = isoSeconds(record(item.contentDetails).duration), stream = rows(record(file?.fileDetails).videoStreams)[0] ?? {}, player = record(item.player);
  const turned = stream.rotation === 'clockwise' || stream.rotation === 'counterClockwise', sent: Size = { width: Number(stream.widthPixels), height: Number(stream.heightPixels) };
  const size = sent.width > 0 && sent.height > 0 ? turned ? { width: sent.height, height: sent.width } : sent : { width: Number(player.embedWidth), height: Number(player.embedHeight) };
  // Checked on a real channel (27/12/2026): the player keeps the proportion of the video, wide or upright.
  const known = size.width > 0 && size.height > 0;
  return { ...(duration ? { duration } : {}), ...(known ? { ratio: Math.round(size.width / size.height * 1000) / 1000 } : {}) };
}
function youtubePost(item: Record<string, unknown>, accountId: string, file?: Record<string, unknown>): SocialRemotePost {
  const snippet = record(item.snippet), thumb = record(record(snippet.thumbnails).medium);
  return { network: 'youtube', accountId, id: text(item.id), title: text(snippet.title), caption: text(snippet.description) || text(snippet.title), timestamp: text(snippet.publishedAt), permalink: `https://www.youtube.com/watch?v=${encodeURIComponent(text(item.id))}`, media: [{ type: 'video', url: null, thumbnail: safeImage(thumb.url), ...youtubeShape(item, file) }], commentsCount: count(record(item.statistics).commentCount) };
}
export async function readProviderContent(client: SupabaseClient, org: string, provider: SocialProvider, after = '', large = false, since = '') {
  if(isExtendedProvider(provider))return extendedContent(client,org,provider,after,large,since);
  const auth = await socialToken(client, org, provider);
  if (provider === 'tiktok') {
    if (!auth.scopes.includes('video.list')) return { posts: [], after: null, missingPermissions: ['video.list'], error: 'A leitura de vídeos do TikTok depende da permissão video.list. A conexão de publicação foi preservada.' };
    if (after && !/^\d{1,20}$/.test(after)) throw Error('Paginação inválida.');
    const url = new URL('https://open.tiktokapis.com/v2/video/list/'); url.searchParams.set('fields', tiktokFields);
    const result = record((await json(url, auth.token, { max_count: 20, ...(after ? { cursor: Number(after) } : {}) })).data);
    return { posts: rows(result.videos).map(v => tiktokPost(v, auth.accountId)), after: result.has_more && result.cursor !== undefined ? String(result.cursor) : null };
  }
  const channels = await json(youtubeUrl('channels', { part: 'contentDetails', mine: 'true' }), auth.token);
  const channel = rows(channels.items).find(c => c.id === auth.accountId);
  const playlist = text(record(record(channel?.contentDetails).relatedPlaylists).uploads);
  if (!playlist) throw Error('O canal selecionado não está disponível nesta autorização.');
  const page = await json(youtubeUrl('playlistItems', { part: 'contentDetails', playlistId: playlist, maxResults: large ? '50' : '25', ...(after ? { pageToken: after } : {}) }), auth.token);
  const ids = rows(page.items).map(v => text(record(v.contentDetails).videoId)).filter(id => validSocialId('youtube', id));
  if (!ids.length) return { posts: [], after: text(page.nextPageToken) || null };
  const videos = await json(youtubeUrl('videos', { part: 'snippet,statistics,contentDetails,player', maxHeight: '1000', id: ids.join(',') }), auth.token);
  // Asked apart: a channel that does not hand over these details still lists its videos.
  const files = await json(youtubeUrl('videos', { part: 'fileDetails', id: ids.join(',') }), auth.token).then(r => new Map(rows(r.items).map(v => [text(v.id), v])), () => new Map<string, Record<string, unknown>>());
  return { posts: rows(videos.items).filter(v => record(v.snippet).channelId === auth.accountId).map(v => youtubePost(v, auth.accountId, files.get(text(v.id)))), after: text(page.nextPageToken) || null };
}

/** One own TikTok or YouTube video. Neither network hands the file over; what comes back is only enough to recognise a copy. */
export async function readVideoFacts(client: SupabaseClient, org: string, provider: 'tiktok' | 'youtube', id: string) {
  if (!validSocialId(provider, id)) throw Error('Publicação inválida.');
  const auth = await socialToken(client, org, provider);
  if (provider === 'tiktok') {
    const url = new URL('https://open.tiktokapis.com/v2/video/query/'); url.searchParams.set('fields', tiktokFields);
    const item = rows(record((await json(url, auth.token, { filters: { video_ids: [id] } })).data).videos).find(v => v.id === id);
    if (!item) throw Error(missingVideoReason);
    const post = tiktokPost(item, auth.accountId);
    return { title: post.title ?? '', caption: post.caption, timestamp: post.timestamp, duration: Number(item.duration) || null, covers: [safeImage(item.cover_image_url)] };
  }
  const item = rows((await json(youtubeUrl('videos', { part: 'snippet,contentDetails', id }), auth.token)).items).find(v => v.id === id && record(v.snippet).channelId === auth.accountId);
  if (!item) throw Error(missingVideoReason);
  const post = youtubePost(item, auth.accountId), thumbs = record(record(item.snippet).thumbnails);
  return { title: post.title ?? '', caption: post.caption, timestamp: post.timestamp, duration: isoSeconds(record(item.contentDetails).duration),
    covers: ['maxres', 'standard', 'high', 'medium'].map(k => safeImage(record(thumbs[k]).url)).filter(Boolean) };
}

export const missingVideoReason = 'Publicação indisponível nesta conta.';
export async function readProviderInsights(client: SupabaseClient, org: string, provider: SocialProvider, ids: string[], detailed = false) {
  if(isExtendedProvider(provider))return extendedInsights(client,org,provider,ids);
  const auth = await socialToken(client, org, provider);
  const unique = [...new Set(ids)].filter(id => validSocialId(provider, id)).slice(0, 25);
  const missing = missingSocialInsightScopes(provider, auth.scopes);
  const result: Record<string, SocialInsight> = {};
  const make = (id: string): SocialInsight => ({ network: provider, id, accountId: auth.accountId, fetchedAt: new Date().toISOString(), values: emptyInsightValues(), period: 'lifetime', missingPermissions: missing, ...(provider === 'youtube' && detailed ? { youtubeAnalyticsVersion: 1 as const } : {}) });
  for (const id of unique) result[id] = { ...make(id), unavailableReason: missingVideoReason };
  if (!unique.length || (provider === 'tiktok' && missing.length)) return result;
  if (provider === 'tiktok') {
    const url = new URL('https://open.tiktokapis.com/v2/video/query/'); url.searchParams.set('fields', tiktokFields);
    const videos: Record<string, unknown>[] = [];
    for (let offset = 0; offset < unique.length; offset += 20) {
      const data = record((await json(url, auth.token, { filters: { video_ids: unique.slice(offset, offset + 20) } })).data);
      videos.push(...rows(data.videos));
    }
    // The endpoint verifies ownership of every returned video for the authorized user.
    for (const video of videos) {
      const id = text(video.id); if (!unique.includes(id)) continue;
      const value = make(id);
      Object.assign(value.values, { views: count(video.view_count), likes: count(video.like_count), comments: count(video.comment_count), shares: count(video.share_count) });
      value.values.commonInteractions = value.values.likes !== null && value.values.comments !== null ? value.values.likes + value.values.comments : null;
      const parts = [value.values.likes, value.values.comments, value.values.shares];
      value.values.interactions = parts.every(p => p !== null) ? parts.reduce<number>((a, b) => a + b!, 0) : null;
      result[id] = value;
    }
    // Reach, time watched and saves come from the authorization for numbers. Without it the basic ones stay.
    const own = videos.length ? await tiktokNumbersToken(client, org, auth.accountId) : null, more = own ? await tiktokVideoNumbers(own, videos.map(v => text(v.id))).catch(() => null) : null;
    for (const [id, values] of more ?? []) if (result[id] && !result[id].unavailableReason) Object.assign(result[id].values, values);
  } else {
    const data = await json(youtubeUrl('videos', { part: 'snippet,statistics', id: unique.join(',') }), auth.token);
    for (const video of rows(data.items)) {
      const id = text(video.id); if (!unique.includes(id) || record(video.snippet).channelId !== auth.accountId) continue;
      const value = make(id), stats = record(video.statistics);
      Object.assign(value.values, { views: count(stats.viewCount), likes: count(stats.likeCount), comments: count(stats.commentCount) });
      value.values.commonInteractions = value.values.likes !== null && value.values.comments !== null ? value.values.likes + value.values.comments : null;
      result[id] = value;
      if (detailed && !missing.length) {
        const publishedAt = text(record(video.snippet).publishedAt);
        if (!Number.isFinite(Date.parse(publishedAt))) { value.unavailableReason = 'Estatísticas básicas disponíveis; data de publicação indisponível para o Analytics.'; continue; }
        const since = analyticsDay(publishedAt), until = analyticsDay(Date.now());
        if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) continue;
        const url = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
        for (const [key, val] of Object.entries({ ids: `channel==${auth.accountId}`, 'startDate': since, 'endDate': until, filters: `video==${id}`, metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,shares' })) url.searchParams.set(key, val);
        value.since = since; value.until = until;
        try {
          const report = await json(url, auth.token);
          Object.assign(value.values, parseYoutubeSummary(report));
          value.rangeMetrics = ['watchSeconds', 'averageWatchSeconds', 'subscribers', 'shares'];
        } catch { value.unavailableReason = 'Estatísticas básicas disponíveis; resumo do Analytics temporariamente indisponível.'; }
        try {
          // Bound the chart to one year; lifetime/basic totals above remain separate.
          const chartSince = analyticsDay(Date.now() - 364 * 86400000);
          url.searchParams.set('startDate', since > chartSince ? since : chartSince);
          url.searchParams.set('maxResults', '366');
          url.searchParams.set('dimensions', 'day'); url.searchParams.set('sort', 'day'); url.searchParams.set('metrics', 'views,estimatedMinutesWatched');
          const daily = await json(url, auth.token);
          value.series = parseYoutubeDaily(daily);
          value.seriesKind = 'daily';
        } catch { value.unavailableReason = value.unavailableReason ?? 'Histórico diário do Analytics temporariamente indisponível; demais resultados preservados.'; }
        value.advanced={};
        // These reports are independently optional, bounded and scoped to one owned video.
        await Promise.all((Object.keys(youtubeReportDefinitions) as AdvancedReportKey[]).map(async key=>{
          const definition=youtubeReportDefinitions[key],url=new URL('https://youtubeanalytics.googleapis.com/v2/reports');
          for(const [k,v] of Object.entries({ids:`channel==${auth.accountId}`,startDate:since,endDate:until,filters:`video==${id}`,dimensions:definition.dimensions,metrics:definition.metrics,maxResults:'200'}))url.searchParams.set(k,v);
          url.searchParams.set('sort',key==='retention'?'elapsedVideoTimeRatio':key==='demographics'?'-viewerPercentage':'-views');
          try{value.advanced![key]=parseYoutubeReport(key,await json(url,auth.token),since,until);}
          catch{value.advanced![key]={status:'unavailable',since,until,rows:[]};}
        }));
      }
    }
  }
  return result;
}
