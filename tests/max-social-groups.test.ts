import * as crypto from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as refs from '@/lib/social/content-groups-model';
import * as model from '@/lib/social/insights-model';
import * as view from '@/lib/social/content-view';
import * as policy from '@/lib/social/policy';
import * as match from '@/lib/social/content-match';
const members:refs.ContentReference[]=(['facebook','instagram','youtube','tiktok'] as const)
  .map((network,i)=>({network,id:network==='youtube'?'abc123def45':String(i+1),accountId:'a'}));
const group={id:'g',members};
const client={} as Parameters<typeof import('@/lib/max-social-groups').groupMetrics>[0];
function fixture(fail='',account='a'){
  const confirmContentGroup=vi.fn(async()=>'g');
  const cachedSocialInsights=vi.fn(async(_:unknown,org:string,n:string)=>{
    if(n===fail)throw Error('offline');
    const i=members.findIndex(m=>m.network===n),m=members[i];
    return {[m.id]:{...m,period:'lifetime',values:{views:[18,45,2,79][i],likes:[1,3,0,1][i],comments:i===1?2:0,shares:i===3?null:0},
      rangeMetrics:i===2?['shares']:[],secret:'private'}};
  });
  const page=async(n:string,after:string)=>({posts:n==='youtube'&&after?[{...members[2],title:'Você está só passando o tempo?',media:[{type:'video'}],timestamp:'2026-12-03T14:00:00Z'}]:[],after:after?null:'next'});
  const api=serverModuleHarness<typeof import('@/lib/max-social-groups')>('src/lib/max-social-groups.ts',{
    'node:crypto':crypto,'@/lib/social/content-groups-model':refs,'@/lib/social/insights-model':model,'@/lib/social/content-view':view,'@/lib/social/content-match':match,
    '@/lib/social/history-scan':{knownHistory:()=>[]},
    '@/lib/social/policy':policy,'@/lib/social/content-groups':{readContentGroups:async()=>[group],confirmContentGroup},
    '@/lib/social/insights-storage':{cachedSocialInsights,insightAuthorization:async()=>({account})},
    '@/lib/social/provider-content':{readProviderContent:(_:unknown,o:string,n:string,a:string)=>page(n,a)},
    '@/lib/meta/inbox-content':{loadInboxContext:async()=>({}),readInboxPosts:(_:unknown,n:string,a:string)=>page(n,a)},
  },[],{setTimeout,clearTimeout});
  return {api,confirmContentGroup,cachedSocialInsights};
}
it('encontra pelo título da segunda página e mede todos os membros salvos, inclusive o Facebook',async()=>{
  const {api,cachedSocialInsights}=fixture();
  const r=await api.findGroups(client,'o',{action:'social_groups',query:'voce passando tempo'});
  expect(r).toMatchObject({groupId:'g',date:'03/12/2026',totals:{views:{value:144,expected:4,available:4},shares:{value:null}},
    comparison:{views:{leaders:['tiktok']},engagement:{leaders:['instagram']}}});
  expect(cachedSocialInsights).toHaveBeenCalledTimes(4);
  expect(JSON.stringify(r)).not.toContain('private');
});
it('falha isolada mantém referência e marca parcial sem transformar ausência em zero',async()=>{
  const {api}=fixture('facebook');
  const r=await api.groupMetrics(client,'o',group);
  expect(r.byNetwork).toHaveLength(4);
  expect(r.byNetwork[0]).toHaveProperty('unavailableReason');
  expect(r.totals.views).toMatchObject({value:126,partial:true,available:3,expected:4});
});
it('não mistura contas nem devolve dados da conta antiga',async()=>{
  const {api,cachedSocialInsights}=fixture('','b');
  expect((await api.networkGroups(client,'o','youtube')).size).toBe(0);
  expect((await api.groupMetrics(client,'o',group)).totals.views.value).toBeNull();
  expect(cachedSocialInsights).not.toHaveBeenCalled();
});
it('separa sugestões, revisão e gravação e mantém membros originais ao ampliar',async()=>{
  const {api,confirmContentGroup}=fixture();
  const list=members.map(m=>({...m,kind:'video',title:'Uma abertura de vídeo',caption:'',timestamp:'2026-12-03T14:00:00Z'}));
  expect(match.matchContents(list,[group])).toEqual({suggestions:[],reposts:[]});
  expect(match.matchContents(list,[]).suggestions[0].members).toHaveLength(4);
  const input={action:'social_group',groupId:'g',members:[{network:'threads',id:'9',accountId:'a'}]};
  const preview=await api.saveGroup(client,'o','u',input);
  expect(preview).toMatchObject({preview:true,members:[...members,...input.members],expected:members});
  expect(confirmContentGroup).not.toHaveBeenCalled();
  await api.saveGroup(client,'o','u',{...input,expected:members,action:'social_group_confirm'});
  expect(confirmContentGroup).toHaveBeenCalledWith(client,'o','u',[...members,...input.members],{id:'g',expected:members});
});
