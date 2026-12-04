import { expect, it } from 'vitest';
import { groupedPublicationHistory, type ConfirmedContentGroup } from '@/lib/social/content-groups-model';
import type { ContentPost, ContentDelivery } from '@/lib/social/content-view';
import { aggregateInsights, emptyInsightValues, type SocialRemotePost } from '@/lib/social/insights-model';
const members = [{ network: 'tiktok' as const, id: '123', accountId: 'tt' }, { network: 'youtube' as const, id: 'abcdefghijk', accountId: 'yt' }];
const group: ConfirmedContentGroup = { id: 'confirmed', members };
const posts = members.map((m, i) => ({ id: `post${i}`, draft: { title: 'Same historical video', caption: 'Caption', targets: [m.network], captions: {}, mediaId: 'media' }, created_at: '2026-11-03T19:16:00Z', scheduled_for: null })) as ContentPost[];
const deliveries = members.map((m, i) => ({ post_id: `post${i}`, target: m.network, provider_id: m.id, account_id: m.accountId, status: 'published', result_url: null, api_data_deleted_at: null })) as ContentDelivery[];
const media = [{ id: 'media', url: '/video.mp4' }];
it('keeps known TikTok and YouTube receipts in one confirmed row without provider listing or metrics', () => {
  const result = groupedPublicationHistory([], [group], posts, deliveries, media);
  expect([...result.hiddenPostIds]).toEqual(['post0', 'post1']);
  expect(result.groups).toHaveLength(1);
  expect(result.groups[0].posts.map(p => p.network)).toEqual(['tiktok', 'youtube']);
  expect(result.groups[0].posts[0].media[0].url).toBe('/video.mp4');
  const available = { values: { ...emptyInsightValues(), views: 2, comments: 0 }, period: 'lifetime' as const };
  expect(aggregateInsights([available], 2, 'views')).toMatchObject({ value: 2, partial: true, available: 1, expected: 2 });
  expect(aggregateInsights([available], 2, 'comments').value).toBe(0);
});
it('does not infer groups from identical media/caption and preserves incomplete or foreign-account receipts', () => {
  expect(groupedPublicationHistory([], [], posts, deliveries, media).hiddenPostIds.size).toBe(0);
  for (const changed of [
    deliveries.slice(0, 1),
    [deliveries[0], { ...deliveries[1], account_id: 'other' }],
    [deliveries[0], { ...deliveries[1], api_data_deleted_at: '2026-11-28' }],
    [deliveries[0], { ...deliveries[1], status: 'failed' }],
  ]) {
    const result = groupedPublicationHistory([], [group], posts, changed, media);
    expect(result.hiddenPostIds.size).toBe(0); expect(result.groups).toHaveLength(0);
  }
});
it('preserves other destinations of a multi-network post', () => {
  const multi = [{ ...posts[0], draft: { ...posts[0].draft, targets: ['tiktok', 'facebook'] } }, posts[1]] as ContentPost[];
  expect(groupedPublicationHistory([], [group], multi, deliveries, media).hiddenPostIds.size).toBe(0);
});
it('supports four networks and mixed imported/owned history without merging unrelated reposts', () => {
  const extra = [{ network: 'instagram' as const, id: '456', accountId: 'ig' }, { network: 'facebook' as const, id: '789', accountId: 'fb' }];
  const remote = extra.map(m => ({ ...m, caption: 'External variant', timestamp: '2026-11-03', permalink: null, media: [], commentsCount: null })) as SocialRemotePost[];
  const again = { ...posts[1], id: 'repost' };
  const result = groupedPublicationHistory(remote, [{ ...group, members: [...members, ...extra] }], [...posts, again], deliveries, media);
  expect(result.groups).toHaveLength(1); expect(result.groups[0].posts).toHaveLength(4);
  expect(result.hiddenPostIds.has('repost')).toBe(false);
});

it('keeps trusted single-network receipts selectable after ungroup and expands an edited group without data loss',()=>{
 const options={selectableReceipts:true};
 const ungrouped=groupedPublicationHistory([],[],posts,deliveries,media,options);
 expect(ungrouped.groups).toHaveLength(2);expect(ungrouped.hiddenPostIds.size).toBe(2);
 expect(ungrouped.groups.every(g=>!g.groupId)).toBe(true);
 const expanded=groupedPublicationHistory([],[group],posts,deliveries,media,{...options,expandedGroupId:group.id});
 expect(expanded.groups).toHaveLength(2);
 const regrouped=groupedPublicationHistory([],[group],posts,deliveries,media,options);
 expect(regrouped.groups).toHaveLength(1);expect(regrouped.groups[0].groupId).toBe(group.id);
 const deleted=groupedPublicationHistory([],[],posts,deliveries.map(d=>({...d,api_data_deleted_at:'2026-12-04'})),media,options);
 expect(deleted.groups).toHaveLength(0);
});
