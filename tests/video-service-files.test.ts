import {it,expect,vi} from 'vitest';
import {NextRequest,NextResponse} from 'next/server';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as policy from '../src/lib/video-services/policy';
function setup(allowed=true){
 const bytes=new Uint8Array(policy.videoPartBytes+10);bytes.fill(17,0,policy.videoPartBytes);bytes.fill(34,policy.videoPartBytes);
 const download=vi.fn(async(path:string)=>({data:new Blob([path.endsWith('0000')?bytes.slice(0,policy.videoPartBytes):bytes.slice(policy.videoPartBytes)]),error:null}));
 const chain={select:()=>chain,eq:()=>chain,single:async()=>({data:{id:'asset',job_id:'job',path:'owner/job/asset/raw.mp4',name:'Vídeo final.mp4',size_bytes:bytes.length,content_type:'video/mp4'},error:null})};
 const access={client:{from:()=>chain,storage:{from:()=>({download})}}};
 const api=serverModuleHarness<typeof import('../src/app/api/video-services/file/route')>('src/app/api/video-services/file/route.ts',{'next/server':{NextResponse},'@/lib/video-services/policy':policy,'@/lib/video-services/server':{videoBucket:'video-service',videoAccess:async()=>access,videoJob:async()=>{if(!allowed)throw Error('Other owner');return{};}}},[],{ReadableStream,Uint8Array});
 return{api,download};
}
it('reassembles byte ranges across private chunks with correct HTTP headers',async()=>{const h=setup();const start=policy.videoPartBytes-3;const res=await h.api.GET(new NextRequest('https://example.test/api/video-services/file?asset=test',{headers:{Range:`bytes=${start}-${start+6}`}}));expect(res.status).toBe(206);expect(res.headers.get('content-length')).toBe('7');expect(res.headers.get('cache-control')).toBe('private, no-store');expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([17,17,17,34,34,34,34]);expect(h.download).toHaveBeenCalledTimes(2);});
it('denies another owner before reading any private storage bytes',async()=>{const h=setup(false);expect((await h.api.GET(new NextRequest('https://example.test/api/video-services/file?asset=test'))).status).toBe(403);expect(h.download).not.toHaveBeenCalled();});
it('rejects out-of-bounds ranges before storage reads',async()=>{const h=setup();expect((await h.api.GET(new NextRequest('https://example.test/api/video-services/file?asset=test',{headers:{Range:'bytes=999999999-'}}))).status).toBe(416);expect(h.download).not.toHaveBeenCalled();});
