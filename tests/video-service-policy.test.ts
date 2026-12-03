import {describe,it,expect} from 'vitest';
import {videoSelection,videoTotal,videoBalance,videoTransition,videoFile,videoRange} from '../src/lib/video-services/policy';
describe('video service offers and work units',()=>{
 it('quotes mixed one-time and progressive recurring without stacking discounts',()=>{
  expect(videoTotal(4,4,250,600,'one_time').total).toBe(3128);
  expect([1,2,3,4].map(c=>videoTotal(4,4,250,600,'recurring',c).total)).toEqual([3230,3060,2890,2890]);
 });
 it('matches proposed price calculations',()=>{
  expect([1,2,3].map(c=>videoTotal(4,0,250,600,'recurring',c).total)).toEqual([950,900,850]);
  expect([1,2,3].map(c=>videoTotal(0,8,250,600,'recurring',c).total)).toEqual([4560,4320,4080]);
 });
 it('counts productions across states and never counts drafts or attachments',()=>{
  expect(videoBalance({edit_quantity:4,clone_quantity:1},[{kind:'edit',state:'draft'},{kind:'edit',state:'review'},{kind:'edit',state:'delivered'},{kind:'clone',state:'changes_requested'}])).toEqual({edit:2,clone:0});
 });
 it('rejects manipulated quantities and invalid mode',()=>{
  for(const s of [{edit:-1},{edit:0,clone:0},{edit:1.5},{edit:101},{mode:'trial'}])expect(()=>videoSelection(s)).toThrow();
 });
 it('does not allow clients to start production or manufacture a delivery',()=>{
  expect(videoTransition('submitted','delivered',false)).toBe(false);
  expect(videoTransition('review','changes_requested',false)).toBe(true);
  expect(videoTransition('draft','review',true)).toBe(false);
 });
 it('rejects executable uploads, client finals and oversized files',()=>{
  expect(()=>videoFile('a.html','text/html',100,'source',false)).toThrow();
  expect(()=>videoFile('a.mp4','video/mp4',100,'final',false)).toThrow();
  expect(()=>videoFile('a.mp4','video/mp4',2*1024**3+1,'source',false)).toThrow();
  expect(videoFile('a.mov','video/quicktime',1000000,'source',false).size).toBe(1000000);
 });
});

it('streams full, partial and suffix ranges without accepting malformed or out-of-bounds requests',()=>{
 expect(videoRange(null,100)).toEqual({start:0,end:99,partial:false});
 expect(videoRange('bytes=5-15',100)).toEqual({start:5,end:15,partial:true});
 expect(videoRange('bytes=-10',100)).toEqual({start:90,end:99,partial:true});
 expect(videoRange('bytes=95-',100)).toEqual({start:95,end:99,partial:true});
 for(const range of ['bytes=100-','bytes=30-10','bytes=-0','bytes=0-1,5-8','bytes=-','invalid'])expect(()=>videoRange(range,100)).toThrow();
});
