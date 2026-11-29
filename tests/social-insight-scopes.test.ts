import { expect, it } from 'vitest';
import { missingSocialInsightScopes, socialScopes } from '@/lib/social/policy';

it('accepts current read authorization without changing publishing OAuth scopes', () => {
  expect(missingSocialInsightScopes('youtube', socialScopes.youtube)).toEqual([]);
  expect(missingSocialInsightScopes('youtube', ['https://www.googleapis.com/auth/yt-analytics.readonly'])).toEqual([]);
  expect(missingSocialInsightScopes('youtube', ['https://www.googleapis.com/auth/youtube.upload'])).toEqual(['https://www.googleapis.com/auth/yt-analytics.readonly']);
  expect(socialScopes.youtube).toEqual(['https://www.googleapis.com/auth/youtube.readonly','https://www.googleapis.com/auth/youtube.upload']);
});
it('still requires TikTok video.list independently of publishing access', () => {
  expect(missingSocialInsightScopes('tiktok', socialScopes.tiktok)).toEqual(['video.list']);
  expect(missingSocialInsightScopes('tiktok', [...socialScopes.tiktok,'video.list'])).toEqual([]);
});
