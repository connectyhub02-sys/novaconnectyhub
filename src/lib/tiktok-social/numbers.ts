import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { DayRow } from '@/lib/social/performance-collect';
import type { Share } from '@/lib/social/performance-model';
import { callTikTokSocial, rows, text, type Row } from './client';
import { tiktokSocialAvailable, tiktokSocialToken } from './connection';
import { tiktokVideos } from './comments';

/** Numbers only the Social MCP gives: each day of the profile, who follows it, reach and time watched of each video. */
const DAY = 86400000, count = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
const day = (ago: number, now = Date.now()) => new Date(now - ago * DAY).toISOString().slice(0, 10);
const clean = <T extends Record<string, number | undefined>>(m: T) => Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as Record<keyof T, number>;

/** The publishing connection and this one are authorized apart. The numbers join only when a video proves it is the same profile. */
export async function tiktokNumbersToken(client: SupabaseClient, org: string, account: string) {
  if (!tiktokSocialAvailable(org)) return null;
  try {
    const { token } = await tiktokSocialToken(client, org), ids = (await tiktokVideos(token, ['item_id', 'create_time'], 1)).map(v => text(v.item_id));
    if (!ids.length) return null;
    const same = await client.from('social_remote_posts').select('external_id').eq('organization_id', org).eq('network', 'tiktok').eq('account_id', account).in('external_id', ids).limit(1);
    return !same.error && same.data.length ? token : null;
  } catch { return null; }
}
/** TikTok keeps 60 days and finishes each one in up to two: a day still open would look like a fall. */
export const tiktokFirstDay = (now = Date.now()) => day(59, now);
export async function tiktokDays(token: string, now = Date.now()): Promise<DayRow[]> {
  const data = await callTikTokSocial(token, 'account_user_get', { start_date: tiktokFirstDay(now), end_date: day(1, now), fields: ['video_views', 'unique_video_views', 'likes', 'comments', 'shares', 'daily_new_followers', 'daily_lost_followers', 'followers_count'] }), last = day(2, now);
  return rows(data.metrics).flatMap((m): DayRow[] => {
    const at = text(m.date).slice(0, 10), parts = [m.likes, m.comments, m.shares].map(count); if (!/^\d{4}-\d{2}-\d{2}$/.test(at) || at > last) return [];
    const followers = count(m.followers_count);
    return [{ day: at, metrics: clean({ views: count(m.video_views), reach: count(m.unique_video_views), likes: parts[0], comments: parts[1], shares: parts[2], engagement: parts.every(p => p === undefined) ? undefined : parts.reduce<number>((a, v) => a + (v ?? 0), 0), gained: count(m.daily_new_followers), lost: count(m.daily_lost_followers) }), ...(followers === undefined ? {} : { followers }) }];
  });
}
const shares = (v: unknown, key: string, name = (s: string) => s): Share[] => { const all = rows(v).flatMap(r => { const label = text(r[key]), value = count(r.percentage); return label && value ? [{ label: name(label), value }] : []; }), sum = all.reduce((a, r) => a + r.value, 0);
  return sum ? all.map(r => ({ label: r.label, value: Math.round(r.value / sum * 1000) / 10 })).sort((a, b) => b.value - a.value).slice(0, 12) : []; };
export async function tiktokAudience(token: string) {
  const data = await callTikTokSocial(token, 'account_user_get', { fields: ['audience_ages', 'audience_genders', 'audience_countries'] });
  return { age: shares(data.audience_ages, 'age'), gender: shares(data.audience_genders, 'gender', g => ({ Female: 'F', Male: 'M', Other: 'U' })[g] ?? g), country: shares(data.audience_countries, 'country') };
}
export const tiktokFollowers = async (token: string) => count((await callTikTokSocial(token, 'account_user_get', { fields: ['followers_count'] })).followers_count);
/** What each video did, beyond views, likes, comments and shares. */
export async function tiktokVideoNumbers(token: string, ids: string[]) {
  const found = new Map<string, Record<string, number>>();
  for (let i = 0; i < ids.length; i += 20) {
    const data = await callTikTokSocial(token, 'account_user_post_list_get', { fields: ['item_id', 'reach', 'favorites', 'total_time_watched', 'average_time_watched', 'new_followers'], filters: { video_ids: ids.slice(i, i + 20) }, max_count: 20 });
    for (const v of rows(data.videos) as Row[]) found.set(text(v.item_id), clean({ reach: count(v.reach), saved: count(v.favorites), watchSeconds: count(v.total_time_watched), averageWatchSeconds: count(v.average_time_watched), subscribers: count(v.new_followers) }));
  }
  return found;
}
