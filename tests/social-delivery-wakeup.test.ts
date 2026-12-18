import {it,expect,vi} from 'vitest';
import {NextRequest,NextResponse} from 'next/server';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as reviewAccess from "../src/lib/auth/meta-review-access";
function fixture(){
 const access=vi.fn(async()=>({client:{},organizationId:'own',workspace:{user:{id:'user'}}}));
 const approve=vi.fn(async()=>({message:'Aprovada'})),send=vi.fn(async()=>({ids:['event']}));
 const route=serverModuleHarness<typeof import('@/app/api/dashboard/social/publishing/route')>('src/app/api/dashboard/social/publishing/route.ts',{
 '@/lib/auth/meta-review-access':reviewAccess,'next/server':{NextResponse},'@/lib/inngest/client':{inngest:{send}},
 '@/lib/social/access':{socialAccess:access},'@/lib/social/oauth':{socialFailure:(e:Error)=>NextResponse.json({error:e.message},{status:403})},
 '@/lib/security/same-origin-request':{isSameOriginRequest:()=>true},'@/lib/security/public-request-guard':{validatePublicWriteRequest:()=>({ok:true})},
 '@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:vi.fn()},'@/lib/billing/publishing-service-access':{assertPublishingContract:vi.fn()},
 '@/lib/social/publishing':{approveSocialPost:approve},'@/lib/social/publishers':{},'@/lib/social/media-retention':{},
 '@/lib/social/media':{boundedBytes:async(body:ReadableStream)=>Buffer.from(await new Response(body).arrayBuffer())}
 });return {route,approve,send,access};
}
const req=()=>new NextRequest('https://app.test/api/dashboard/social/publishing',{method:'POST',body:JSON.stringify({shell:'client',companyId:'own',action:'approve',id:'post',revision:2,accounts:[]})});
it('wakes delivery only after a successful tenant-scoped approval',async()=>{const f=fixture();expect((await f.route.POST(req())).status).toBe(200);expect(f.access).toHaveBeenCalledWith('client','own',true,undefined,true);expect(f.send).toHaveBeenCalledOnce();expect(f.approve.mock.invocationCallOrder[0]).toBeLessThan(f.send.mock.invocationCallOrder[0]);});
it('never wakes delivery for a rejected approval',async()=>{const f=fixture();f.approve.mockRejectedValue(Error('Revisão alterada'));expect((await f.route.POST(req())).status).toBe(403);expect(f.send).not.toHaveBeenCalled();});
it('preserves an approved post when the event service is unavailable so cron can recover',async()=>{const f=fixture();f.send.mockRejectedValue(Error('offline'));const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});try{const r=await f.route.POST(req());expect(r.status).toBe(200);expect(await r.json()).toEqual({message:'Aprovada'});}finally{warn.mockRestore();}});
