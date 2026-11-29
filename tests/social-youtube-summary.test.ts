import { expect, it } from 'vitest';
import { parseYoutubeDaily, parseYoutubeSummary } from '@/lib/social/youtube-analytics';
const report = (columns: string[], rows: unknown[][]) => ({columnHeaders:columns.map(name=>({name})),rows});
const columns = ['shares','subscribersGained','estimatedMinutesWatched','averageViewDuration'];
it('maps reordered columns and distinguishes reported zero from absent data', () => {
  expect(parseYoutubeSummary(report(columns,[[4,2,1.5,0]]))).toEqual({watchSeconds:90,averageWatchSeconds:0,subscribers:2,shares:4});
  expect(parseYoutubeSummary(report(columns,[]))).toEqual({watchSeconds:null,averageWatchSeconds:null,subscribers:null,shares:null});
  expect(parseYoutubeSummary(report(columns,[[null,-1,'2',null]]))).toEqual({watchSeconds:null,averageWatchSeconds:null,subscribers:null,shares:null});
  expect(()=>parseYoutubeSummary(report(['views'],[[5]]))).toThrow('columns');
});
it('parses daily metrics by header and rejects invalid dates without inventing counts', () => {
  expect(parseYoutubeDaily(report(['estimatedMinutesWatched','views','day'],[[0,0,'2026-11-28'],[null,undefined,'2026-11-27'],[2,3,'invalid']]))).toEqual([
    {date:'2026-11-28',views:0,watchSeconds:0},{date:'2026-11-27',views:null,watchSeconds:null},
  ]);
});
