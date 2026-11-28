import {expect,it} from 'vitest';
import {parseYoutubeReport} from '@/lib/social/youtube-analytics';
it('maps provider column names and preserves retention above 100 percent',()=>{
 const r=parseYoutubeReport('retention',{columnHeaders:[{name:'audienceWatchRatio'},{name:'elapsedVideoTimeRatio'}],rows:[[1.65,0.1],[0,0.5],[null,0.6],[0.9,2]]},'2026-01-01','2026-02-01');
 expect(r.rows).toEqual([{label:'10',value:165},{label:'50',value:0}]);
});
it('distinguishes an empty privacy-threshold report from a zero value',()=>{
 const headers=[{name:'ageGroup'},{name:'gender'},{name:'viewerPercentage'}];
 expect(parseYoutubeReport('demographics',{columnHeaders:headers},'a','b').status).toBe('empty');
 expect(parseYoutubeReport('demographics',{columnHeaders:headers,rows:[['age18-24','female',0]]},'a','b').rows[0].value).toBe(0);
 expect(()=>parseYoutubeReport('traffic',{columnHeaders:[{name:'wrong'}]},'a','b')).toThrow();
});
