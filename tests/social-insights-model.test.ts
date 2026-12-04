import { expect, it } from 'vitest';
import { aggregateInsights, compareObservationSeries, emptyInsightValues, type SocialInsight } from '@/lib/social/insights-model';
const insight = (views: number | null, likes: number | null = null) => ({ period: 'lifetime' as const, values: { ...emptyInsightValues(), views, likes } });
it('reports coverage per metric and retains genuine zero', () => {
  expect(aggregateInsights([insight(100), insight(0), insight(null)], 4, 'views')).toMatchObject({ value: 100, available: 2, expected: 4, partial: true });
  expect(aggregateInsights([insight(null)], 1, 'views').value).toBeNull();
  expect(aggregateInsights([insight(0)], 1, 'views')).toMatchObject({ value: 0, partial: false });
});
it('does not sum unique reach, incompatible interactions, averages or report-range counters', () => {
  for (const key of ['reach', 'interactions', 'averageWatchSeconds'] as const) expect(aggregateInsights([{ ...insight(1), values: { ...emptyInsightValues(), [key]: 15 } }], 1, key).individualOnly).toBe(true);
  const value = { ...insight(1, 2), rangeMetrics: ['likes'] as SocialInsight['rangeMetrics'] };
  expect(aggregateInsights([value, insight(2, 3)], 2, 'likes')).toMatchObject({ value: null, label: 'Períodos diferentes' });
});
it('adds only the standardized interaction formula when all its inputs exist', () => {
  const a = { ...insight(1), values: { ...emptyInsightValues(), commonInteractions: 8 } };
  expect(aggregateInsights([a, a], 2, 'commonInteractions')).toMatchObject({ value: 16, partial: false });
});
it('does not interpolate missing observations or combine daily counts with cumulative observations', () => {
  const base = { ...insight(1), id: '1', accountId: 'own', fetchedAt: '', missingPermissions: [] };
  const items: SocialInsight[] = [
    { ...base, network: 'instagram', seriesKind: 'observations', series: [{ date: 'a', views: 1, watchSeconds: null }, { date: 'b', views: 2, watchSeconds: null }] },
    { ...base, network: 'facebook', seriesKind: 'observations', series: [{ date: 'b', views: 3, watchSeconds: null }] },
    { ...base, network: 'youtube', seriesKind: 'daily', series: [{ date: 'b', views: 99, watchSeconds: null }] },
  ];
  expect(compareObservationSeries(items)).toEqual({ networks: ['instagram', 'facebook'], points: [{ date: 'a', instagram: 1, facebook: null, total: null }, { date: 'b', instagram: 2, facebook: 3, total: 5 }] });
});

it('never adds combined Meta crosspost totals or skip percentages to other networks',()=>{
 const ig={...insight(100),values:{...emptyInsightValues(),views:100,facebookViews:60,crosspostedViews:160,skipRate:87,reposts:2}};
 const fb=insight(60);
 expect(aggregateInsights([ig,fb],2,'views').value).toBe(160);
 for(const key of ['facebookViews','crosspostedViews','skipRate'] as const)expect(aggregateInsights([ig,fb],2,key)).toMatchObject({value:null,individualOnly:true});
});
