import { expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { serverModuleHarness } from './helpers/server-module-harness';
import * as model from '@/lib/social/content-groups-model';
function fixture(){
 const receipt={data:[] as {id:string}[],error:null};
 const query={select:()=>query,eq:vi.fn(()=>query),is:vi.fn(()=>query),limit:vi.fn(async()=>receipt)};
 const client={from:vi.fn(()=>query),rpc:vi.fn(async()=>({data:'group',error:null}))};
 const authorization=vi.fn(async()=>({account:'own',connection:'connection',version:'version'}));
 const insights=vi.fn(async(_c:unknown,_o:unknown,n:string,ids:string[])=>({[ids[0]]:{accountId:'own',values:{views:0},network:n}}));
 const service=serverModuleHarness<typeof import('../src/lib/social/content-groups')>('src/lib/social/content-groups.ts',{'./content-groups-model':model,'./insights-storage':{insightAuthorization:authorization},'./insights':{readSocialInsights:insights}});
 return {client,authorization,insights,service,receipt,query};
}
const members=[{network:'youtube',id:'abcdefghijk',accountId:'own'},{network:'instagram',id:'123',accountId:'own'}];
it('requires fresh ownership for every member and persists no group after a foreign response',async()=>{
 const f=fixture();f.insights.mockResolvedValueOnce({abcdefghijk:{accountId:'foreign',values:{views:500},network:'youtube'}});
 await expect(f.service.confirmContentGroup(f.client as never,'org','user',members)).rejects.toThrow('confirmar');expect(f.client.rpc).not.toHaveBeenCalled();
});
it('accepts owned zero counters and persists connection versions for atomic SQL revalidation',async()=>{
 const f=fixture();await f.service.confirmContentGroup(f.client as never,'org','user',members);
 expect(f.client.rpc).toHaveBeenCalledWith('confirm_social_content_group',expect.objectContaining({p_org:'org',p_user:'user',p_members:members.map(m=>({...m,account:'own',connection:'connection',version:'version'}))}));
 expect(f.insights).toHaveBeenCalledTimes(2);
});
it('blocks foreign tenants, viewers and cross-origin writes before confirming any group',async()=>{
 const confirm=vi.fn();
 const access=vi.fn(async(_s:string,org:string,write:boolean)=>{if(org!=='own'||write)throw Error('Denied');return {client:{},organizationId:org};});
 const route=serverModuleHarness<typeof import('../src/app/api/dashboard/social/groups/route')>('src/app/api/dashboard/social/groups/route.ts',{
 'next/server':{NextResponse},'@/lib/social/access':{socialAccess:access},'@/lib/social/oauth':{socialFailure:(e:Error)=>NextResponse.json({error:e.message},{status:403})},
 '@/lib/security/same-origin-request':{isSameOriginRequest:(r:Request)=>r.headers.get('origin')==='https://app.test'},'@/lib/security/public-request-guard':{validatePublicWriteRequest:()=>({ok:true})},
 '@/lib/social/content-groups-model':model,'@/lib/auth/meta-review-access':{readMetaReviewAccess:()=>false},
 '@/lib/social/media':{boundedBytes:async(stream:ReadableStream)=>Buffer.from(await new Response(stream).arrayBuffer())},'@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:vi.fn()},'@/lib/social/content-groups':{confirmContentGroup:confirm,readContentGroups:vi.fn(async()=>[])}});
 for(const shell of ['admin','client']){
  expect((await route.GET(new NextRequest(`https://app.test/api/dashboard/social/groups?shell=${shell}&companyId=foreign`))).status).toBe(403);
  for(const origin of ['https://evil.test','https://app.test'])expect((await route.POST(new NextRequest('https://app.test/api/dashboard/social/groups',{method:'POST',headers:{origin},body:JSON.stringify({shell,companyId:'own',action:'group',members})}))).status).toBe(403);
 }
 expect(confirm).not.toHaveBeenCalled();
});

it('groups known published receipts without requiring analytics and constrains tenant, account and deleted data',async()=>{
 const f=fixture();f.receipt.data=[{id:'receipt'}];
 await f.service.confirmContentGroup(f.client as never,'org','user',members);
 expect(f.insights).not.toHaveBeenCalled();
 for(const [key,value] of [['organization_id','org'],['account_id','own'],['status','published']])expect(f.query.eq).toHaveBeenCalledWith(key,value);
 expect(f.query.is).toHaveBeenCalledWith('api_data_deleted_at',null);
});
it('uses atomic replacement with the expected old group instead of deleting and recreating',async()=>{
 const f=fixture();await f.service.confirmContentGroup(f.client as never,'org','user',members,{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',expected:members});
 expect(f.client.rpc).toHaveBeenCalledWith('replace_social_content_group',expect.objectContaining({p_expected:members,p_group:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}));
});

it('rejects X grouping for clients and non-Meta grouping for reviewer sessions before writes',async()=>{
 const confirm=vi.fn();let reviewer=false;
 const route=serverModuleHarness<typeof import('../src/app/api/dashboard/social/groups/route')>('src/app/api/dashboard/social/groups/route.ts',{
  'next/server':{NextResponse},'@/lib/social/access':{socialAccess:async()=>({client:{},organizationId:'own',workspace:{user:{id:'user'}}})},
  '@/lib/social/oauth':{socialFailure:(e:Error)=>NextResponse.json({error:e.message},{status:403})},
  '@/lib/security/same-origin-request':{isSameOriginRequest:()=>true},'@/lib/security/public-request-guard':{validatePublicWriteRequest:()=>({ok:true})},
  '@/lib/social/media':{boundedBytes:async(stream:ReadableStream)=>Buffer.from(await new Response(stream).arrayBuffer())},
  '@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:vi.fn()},'@/lib/social/content-groups':{confirmContentGroup:confirm,readContentGroups:vi.fn(async()=>[])},
  '@/lib/social/content-groups-model':model,'@/lib/auth/meta-review-access':{readMetaReviewAccess:()=>reviewer}
 });
 const post=(members:unknown,shell='client')=>route.POST(new NextRequest('https://app.test/api/dashboard/social/groups',{method:'POST',headers:{origin:'https://app.test'},body:JSON.stringify({shell,companyId:'own',action:'group',members})}));
 expect((await post([{network:'x',id:'123',accountId:'own'},members[1]])).status).toBe(403);
 reviewer=true;expect((await post(members,'admin')).status).toBe(403);expect(confirm).not.toHaveBeenCalled();
});
it('takes a post already read from this very account without asking the network again',async()=>{
 const f=fixture(),stored={data:[{external_id:'1'}],error:null};
 f.query.limit.mockResolvedValueOnce({data:[],error:null}).mockResolvedValueOnce(stored as never).mockResolvedValueOnce({data:[],error:null}).mockResolvedValueOnce(stored as never);
 await f.service.confirmContentGroup(f.client as never,'org','user',members);
 expect(f.insights).not.toHaveBeenCalled();expect(f.query.is).toHaveBeenCalledWith('removed_at',null);
});
