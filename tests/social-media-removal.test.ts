import { expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
function fixture(statuses: number[], options: { key?: string; claim?: boolean; size?: number } = {}) {
 const query = { select: () => query, eq: () => query, neq: () => query, order: () => query, limit: async () => ({data:[{media_id:'media'}]}) };
 const rpc = vi.fn(async (name: string) => ({data: name==='claim_social_media_removal' && options.claim!==false ? {organization_id:'own',object_key:options.key??'meta/organic/own/file.mp4',bytes:100,lease_id:'lease'} : null,error:null}));
 const request = vi.fn(async () => new Response(null,{status:statuses.shift()??500,headers:{'content-length':String(options.size??100)}}));
 const subject = serverModuleHarness<typeof import('@/lib/social/media-retention')>('src/lib/social/media-retention.ts',{
  '@/lib/storage/r2':{loadR2Config:async()=>({ok:true,config:{}})}, '@/lib/storage/r2-multipart':{r2Request:request},
 });
 return { run:()=>subject.cleanupPublishedMedia({from:()=>query,rpc} as never),rpc,request };
}
it('releases quota only after R2 confirms absence',async()=>{
 const f=fixture([200,204,404]);expect(await f.run()).toMatchObject({deleted:1});
 expect(f.rpc).toHaveBeenLastCalledWith('finish_social_media_removal',{p_id:'media',p_lease:'lease'});
});
it('reconciles a previously deleted object after interruption',async()=>{
 const f=fixture([404,404]);expect(await f.run()).toMatchObject({deleted:1});expect(f.request).toHaveBeenCalledTimes(2);
});
it.each([[200,500],[200,204,200],[403]])('keeps quota on unconfirmed R2 result %j',async(...statuses)=>{
 const f=fixture(statuses);expect(await f.run()).toMatchObject({deleted:0});
 expect(f.rpc).toHaveBeenLastCalledWith('finish_social_media_removal',expect.objectContaining({p_error:expect.any(String)}));
});
it('does not remove a mismatched object',async()=>{
 const f=fixture([200],{size:101});expect(await f.run()).toMatchObject({deleted:0});expect(f.request).toHaveBeenCalledTimes(1);
});
it('refuses an object outside its tenant',async()=>{
 const f=fixture([],{key:'meta/organic/another/file.mp4'});expect(await f.run()).toMatchObject({deleted:0});expect(f.request).not.toHaveBeenCalled();
});
it('does not touch R2 when SQL has not granted a deletion claim',async()=>{
 const f=fixture([],{claim:false});expect(await f.run()).toMatchObject({deleted:0});expect(f.request).not.toHaveBeenCalled();
});
