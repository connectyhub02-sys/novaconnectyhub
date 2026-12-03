import {NextRequest,NextResponse} from 'next/server';
import {videoAccess,videoJob,videoBucket} from '@/lib/video-services/server';
import {videoPartBytes,videoRange} from '@/lib/video-services/policy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
 try{
  const a=await videoAccess(request.nextUrl.searchParams.get('admin')==='1');
  const result=await a.client.from('video_service_assets').select('*').eq('id',request.nextUrl.searchParams.get('asset')).eq('state','ready').single();if(result.error)return new Response('Arquivo indisponível.',{status:404});
  const asset=result.data;await videoJob(a,asset.job_id);const size=Number(asset.size_bytes);
  let range;try{range=videoRange(request.headers.get('range'),size);}catch{return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});}
  let part=Math.floor(range.start/videoPartBytes);const last=Math.floor(range.end/videoPartBytes);
  const stream=new ReadableStream<Uint8Array>({async pull(controller){try{
   if(part>last||request.signal.aborted){controller.close();return;}
   const index=part++,download=await a.client.storage.from(videoBucket).download(`${asset.path}/part-${String(index).padStart(4,'0')}`);
   if(download.error)throw Error('Leitura do bloco não confirmada.');
   const bytes=new Uint8Array(await download.data.arrayBuffer());const expected=Math.min(videoPartBytes,size-index*videoPartBytes);if(bytes.length!==expected)throw Error('Bloco incompleto.');
   controller.enqueue(bytes.subarray(Math.max(0,range.start-index*videoPartBytes),Math.min(bytes.length,range.end-index*videoPartBytes+1)));
   if(part>last)controller.close();
  }catch(error){controller.error(error);}}});
  const headers:Record<string,string>={'Content-Type':asset.content_type,'Content-Length':String(range.end-range.start+1),'Accept-Ranges':'bytes','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':`${request.nextUrl.searchParams.get('download')==='1'?'attachment':'inline'}; filename*=UTF-8''${encodeURIComponent(asset.name)}`};
  if(range.partial)headers['Content-Range']=`bytes ${range.start}-${range.end}/${size}`;
  return new Response(stream,{status:range.partial?206:200,headers});
 }catch{return NextResponse.json({error:'Acesso ao arquivo indisponível.'},{status:403});}
}
