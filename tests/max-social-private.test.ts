import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as policy from '@/lib/social/publishing-policy';

const org=randomUUID(),postId=randomUUID(),mediaId=randomUUID();
const youtube={privacy:'private',madeForKids:false,synthetic:true};
const draft={mediaId,title:'Original',caption:'Antiga',youtube,targets:['youtube'],timezone:'America/Sao_Paulo'};
const accounts=[{target:'youtube',connectionId:randomUUID(),accountId:'a',label:'Canal interno'}];
const request={postId,revision:2};
function scenario(state='draft',grouped=false){
  const saveSocialDraft=vi.fn(async()=>({id:randomUUID(),revision:1}));
  const approveSocialPost=vi.fn(async()=>({message:'agendado'}));
  const reviewSocialDestinations=vi.fn(async()=>accounts);
  const send=vi.fn();
  const cachedSocialInsights=vi.fn(async()=>({movie:{network:'youtube',id:'movie',values:{views:123},fetchedAt:'2026-12-17',secret:'hidden'}}));
  const {socialReport}=serverModuleHarness<typeof import('@/lib/max-platform')>('src/lib/max-platform.ts',{
    '@/lib/meta/company-access':{requireMetaCompanyAccess:async()=>({role:'owner'})},
    '@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:async()=>{}},
    '@/lib/billing/publishing-service-access':{assertPublishingContract:async()=>{},assertPublishingWrite:async()=>{}},
    '@/lib/social/publishing-policy':policy,
    '@/lib/social/publishing':{saveSocialDraft,approveSocialPost,reviewSocialDestinations},
    '@/lib/max-social-groups':{networkGroups:async()=>grouped?new Map([['movie',{id:'g'}]]):new Map(),
      groupMetrics:async()=>({groupId:'g',networks:['facebook','instagram','youtube','tiktok']})},
    '@/lib/social/policy':{isSocialProvider:(n:string)=>n==='youtube'},
    '@/lib/social/insights-model':{validSocialId:()=>true},
    '@/lib/social/insights-storage':{cachedSocialInsights},
    '@/lib/inngest/client':{inngest:{send}},
  });
  const from=vi.fn((table:string)=>{
    const q={select:()=>q,eq:()=>q,single:async()=>({data:table==='organizations'?{id:org}:{draft,state,revision:2}})};
    return q;
  });
  const client={from} as unknown as Parameters<typeof socialReport>[0];
  const run=(args:Parameters<typeof socialReport>[2])=>socialReport(client,'operator',args);
  return {run,saveSocialDraft,approveSocialPost,reviewSocialDestinations,cachedSocialInsights,send};
}
it('separa revisão de publicação, evita versão antiga e só enfileira após decisão',async()=>{
  const {run,approveSocialPost,reviewSocialDestinations,send}=scenario();
  expect(await run({...request,action:'social_publish'})).toMatchObject({preview:true,accounts,revision:2});
  expect(reviewSocialDestinations).toHaveBeenCalledOnce();
  expect(await run({...request,action:'social_confirm',revision:1,accounts})).toHaveProperty('error');
  expect(approveSocialPost).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  expect(await run({...request,action:'social_confirm',accounts})).toMatchObject({postId,queued:true});
  expect(approveSocialPost).toHaveBeenCalledWith(expect.anything(),org,'operator',postId,2,null,accounts,'admin');
  expect(send).toHaveBeenCalledOnce();
});
it('preserva o vídeo aprovado e salva título, legenda e início apenas em uma cópia',async()=>{
  const {run,saveSocialDraft,approveSocialPost}=scenario('approved');
  const edit={...request,action:'social_draft',title:'Novo',caption:'Outra',startSec:3};
  expect(await run(edit)).toHaveProperty('error');
  expect(saveSocialDraft).not.toHaveBeenCalled();
  expect(await run({...edit,copy:true})).toMatchObject({published:false,copied:true});
  expect(saveSocialDraft).toHaveBeenCalledWith(expect.anything(),org,'operator',expect.objectContaining({
    title:'Novo',caption:'Outra',trims:{youtube:{startSec:3}}
  }),undefined,undefined,'admin');
  expect(approveSocialPost).not.toHaveBeenCalled();
});
it('lê métricas da conta interna e reduz o resultado a campos conhecidos',async()=>{
  const {run,cachedSocialInsights,send}=scenario();
  const result=await run({...request,action:'social_metrics',network:'youtube',externalId:'movie'});
  expect(cachedSocialInsights).toHaveBeenCalledWith(expect.anything(),org,'youtube',['movie'],true);
  expect(result).toMatchObject({values:{views:123},fetchedAt:'2026-12-17'});
  expect(result).not.toHaveProperty('secret');
  expect(send).not.toHaveBeenCalled();
});

it('a consulta antiga de um integrante também abre o grupo salvo, exceto no pedido individual',async()=>{
  const {run,cachedSocialInsights,send}=scenario('draft',true);
  const input={...request,action:'social_metrics',network:'youtube',externalId:'movie'};
  expect(await run(input)).toMatchObject({groupId:'g',networks:['facebook','instagram','youtube','tiktok']});
  expect(cachedSocialInsights).not.toHaveBeenCalled();
  expect(await run({...input,individual:true})).toMatchObject({values:{views:123}});
  expect(cachedSocialInsights).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
});
