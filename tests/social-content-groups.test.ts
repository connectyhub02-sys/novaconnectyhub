import {expect,it} from 'vitest';
import {confirmedRemoteGroups,parseContentReferences,extendGroupSelection,type ContentReference} from '@/lib/social/content-groups-model';
import type {SocialRemotePost} from '@/lib/social/insights-model';
const refs=[{network:'instagram' as const,id:'123',accountId:'own'},{network:'youtube' as const,id:'abcdefghijk',accountId:'channel'}];
const posts=refs.map(p=>({...p,caption:'same caption',timestamp:'2026-11-28',permalink:null,media:[],commentsCount:0})) as SocialRemotePost[];
it('adds a previously selected fourth network without removing three existing members',()=>{
 const three:ContentReference[]=[...refs,{network:'tiktok',id:'345',accountId:'own'}];
 const fourth={network:'facebook' as const,id:'456',accountId:'page'};
 expect(extendGroupSelection(three,[fourth])).toEqual([...three,fourth]);
 expect(extendGroupSelection(three,[three[0],fourth])).toEqual([...three,fourth]);
 expect(three).toHaveLength(3);
 expect(()=>extendGroupSelection(three,[{...three[0],id:'789'}])).toThrow('outra publicação');
 expect(three).toHaveLength(3);
});
it('requires explicit complete identity and rejects repeated networks',()=>{
 expect(parseContentReferences(refs)).toEqual(refs);
 expect(()=>parseContentReferences([refs[0],refs[0]])).toThrow('uma publicação');
 expect(()=>parseContentReferences([{...refs[0],accountId:''},refs[1]])).toThrow();
 expect(()=>parseContentReferences([refs[0]])).toThrow();
});
it('groups only confirmed accounts with every member loaded and no heuristic',()=>{
 const group={id:'group',members:refs};
 expect(confirmedRemoteGroups(posts,[])).toHaveLength(2);
 expect(confirmedRemoteGroups(posts,[group])).toEqual([{groupId:'group',posts}]);
 expect(confirmedRemoteGroups([posts[0]],[group])).toEqual([{posts:[posts[0]]}]);
 expect(confirmedRemoteGroups([{...posts[0],accountId:'other'},posts[1]],[group])).toHaveLength(2);
});
