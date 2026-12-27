import 'server-only';
import type { WhatsappFile } from './whatsapp-extra';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadR2Config,buildPublicObjectUrl } from '@/lib/storage/r2';
import { uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import { displayDimensions } from './video-inspection';
import type { VideoCheck } from './publishing-policy';
import { socialUploadMaxBytes, socialUploadMaxSeconds, socialUploadPartBytes } from './upload-policy';
const execute=promisify(execFile);
export const maxVideoBytes=100*1024*1024;
export async function boundedBytes(body: ReadableStream<Uint8Array>,limit=maxVideoBytes){
 const reader=body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try {while(true){const part=await reader.read();if(part.done)break;length+=part.value.length;if(length>limit)throw Error('O arquivo excede o tamanho permitido.');chunks.push(part.value);}}finally{await reader.cancel().catch(()=>{});}
 if(!length)throw Error('Arquivo vazio.');return Buffer.concat(chunks);
}
export async function inspectVideo(bytes:Buffer):Promise<VideoCheck>{
 if(bytes.length>maxVideoBytes||bytes.subarray(4,8).toString('ascii')!=='ftyp')throw Error('Envie um vídeo MP4 de até 100 MB.');
 const directory=await mkdtemp(join(tmpdir(),'connecty-social-')),path=join(directory,'video.mp4');
 try{
  await writeFile(path,bytes);
  return await inspectVideoFile(path, bytes.length, createHash('sha256').update(bytes).digest('hex'), 600);
 }finally{await rm(directory,{recursive:true,force:true});}
}
// Full decode, never sampled: a timeout is a failed validation, not permission to publish.
export async function inspectVideoFile(path:string,size:number,sha256:string,maxSeconds=socialUploadMaxSeconds,background=false):Promise<VideoCheck>{
 try{
  const {stdout}=await execute('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-show_format','-show_streams','-of','json',path],{timeout:20000,maxBuffer:1024*1024});
  const probe=JSON.parse(stdout),video=probe.streams?.find((s:{codec_type:string})=>s.codec_type==='video'),audio=probe.streams?.find((s:{codec_type:string})=>s.codec_type==='audio');
  const duration=Number(probe.format?.duration),dimensions=displayDimensions(video??{}),{width,height}=dimensions;
  if(!video||!Number.isFinite(duration)||duration<=0||duration>maxSeconds||width<1||height<1||width>4096||height>4096)throw Error(`Use vídeo de até ${maxSeconds/60} minutos e resolução máxima de 4096 pixels.`);
  const [num,den]=String(video.avg_frame_rate).split('/').map(Number),fps=num/(den||1);
  if(!Number.isFinite(fps)||fps<=0||fps>120)throw Error('Taxa de quadros inválida.');
  // The interactive legacy upload keeps its short deadline. Only the leased worker
  // may spend up to 15 minutes decoding, with one thread and bounded output.
  await execute('ffmpeg',['-v','error','-xerror','-nostdin','-threads','1','-protocol_whitelist','file,pipe','-i',path,'-map','0:v:0','-map','0:a:0?','-threads','1','-f','null','-'],{timeout:background?900000:120000,maxBuffer:1024*1024});
  return {version:2,sizeBytes:size,videoBitrate:Number(video.bit_rate)||undefined,...dimensions,duration,fps,videoCodec:String(video.codec_name),audioCodec:audio?String(audio.codec_name):null,sha256,warnings:audio?[]:['Este vídeo não tem faixa de áudio.']};
 }catch(error){
  if(error && typeof error==='object' && 'killed' in error && error.killed)throw Error('A validação completa excedeu o tempo disponível. Reduza a resolução ou divida o vídeo e envie novamente.');
  if(error instanceof Error && !('code' in error))throw error;throw Error('Não foi possível validar o vídeo. Verifique se o MP4 está íntegro ou tente novamente.');
 }
}
export async function uploadSocialVideo(client:SupabaseClient,org:string,user:string,name:string,bytes:Buffer,keepFile=true,source?:Parameters<typeof uploadClientMetaOrganicMedia>[0]['source'],known?:VideoCheck){
 // `known` is the inspection of these same bytes made moments before.
 const check=known??await inspectVideo(bytes);
 const media=await uploadClientMetaOrganicMedia({client,organizationId:org,userId:user,fileName:name,contentType:'video/mp4',bytes,keepFile,source});
 const row=await client.from('content_pipeline_items').select('metadata').eq('organization_id',org).eq('id',media.id).single();
 if(row.error)throw Error('Vídeo enviado, mas o diagnóstico não foi registrado. Atualize a biblioteca.');
 const saved=await client.from('content_pipeline_items').update({metadata:{...row.data.metadata,social_video_check:check}}).eq('organization_id',org).eq('id',media.id);
 if(saved.error)throw Error('Não foi possível registrar a validação técnica.');
 return {id:media.id,check};
}
export async function socialMedia(client:SupabaseClient,org:string,id:string){
 const row=await client.from('content_pipeline_items').select('id,title,metadata').eq('organization_id',org).eq('scope','organization').eq('content_type','meta_organic_media').eq('id',id).single();
 const m=row.data?.metadata;
 if(row.error||!m||m.content_type!=='video/mp4'||typeof m.storage_key!=='string'||!m.storage_key.startsWith(`meta/organic/${org}/`)||m.storage_key.includes('..')||!Number.isInteger(m.size)||m.size<=0||m.size>socialUploadMaxBytes||(m.size>maxVideoBytes&&m.social_video_check?.version!==2))throw Error('Selecione um vídeo da biblioteca desta empresa.');
 const config=await loadR2Config(client);if(!config.ok)throw Error('Armazenamento indisponível.');
 return {id,title:row.data.title,metadata:m,url:buildPublicObjectUrl(config.config.publicUrl,m.storage_key),size:m.size as number,check:m.social_video_check as VideoCheck|undefined};
}
/** Photos or the video of a WhatsApp publication, in the order they go. */
export async function whatsappFiles(client:SupabaseClient,org:string,ids:string[]):Promise<(WhatsappFile&{id:string})[]>{
 const wanted=[...new Set(ids.filter(Boolean))];if(!wanted.length)return [];
 const found=await client.from('content_pipeline_items').select('id,metadata').eq('organization_id',org).eq('scope','organization').eq('content_type','meta_organic_media').in('id',wanted);
 if(found.error)throw Error('Não foi possível consultar os arquivos.');
 const files=wanted.map(id=>{
  const m=found.data.find(r=>r.id===id)?.metadata as Record<string,unknown>|undefined,type=String(m?.content_type??'');
  if(!m||m.storage_removed_at||typeof m.storage_url!=='string'||!m.storage_url.startsWith('https://')||typeof m.storage_key!=='string'||!m.storage_key.startsWith(`meta/organic/${org}/`)||!(type==='video/mp4'||type.startsWith('image/')))throw Error('Arquivo não encontrado nesta empresa. Envie de novo.');
  return {id,url:m.storage_url,type:type==='video/mp4'?'video' as const:'image' as const};
 });
 if(files.length>1&&files.some(f=>f.type==='video'))throw Error('Use um vídeo ou até 10 fotos, sem misturar.');
 return files;
}
/** One stored photo, small enough for the network that is going to receive it. */
export async function photoBytes(url:string,limit:number){
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(60000),cache:'no-store'});
 if(!response.ok||!response.body)throw Error('Não foi possível ler a foto armazenada.');
 const bytes=await boundedBytes(response.body,8*1024*1024);
 if(bytes.length<=limit)return bytes;
 const {default:sharp}=await import('sharp'),smaller=await sharp(bytes).resize(2048,2048,{fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer();
 if(smaller.length>limit)throw Error('A foto passa do tamanho aceito por esta rede.');
 return smaller;
}
export async function socialVideoBytes(media:Awaited<ReturnType<typeof socialMedia>>){
 if(media.size>maxVideoBytes)throw Error('Este arquivo exige leitura por blocos.');
 const response=await fetch(media.url,{redirect:'error',signal:AbortSignal.timeout(60000),cache:'no-store'});
 if(!response.ok||!response.body)throw Error('Não foi possível ler o vídeo armazenado.');
 const bytes=await boundedBytes(response.body,media.size);
 if(bytes.length!==media.size||(media.check&&createHash('sha256').update(bytes).digest('hex')!==media.check.sha256))throw Error('O arquivo mudou. Envie o vídeo novamente.');
 return bytes;
}
export async function socialVideoRange(media:Awaited<ReturnType<typeof socialMedia>>,start:number,end:number){
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>media.size||end-start>socialUploadPartBytes)throw Error('Intervalo de vídeo inválido.');
 // Read complete verified source blocks, even if YouTube confirms an offset inside a block.
 const first=Math.floor(start/socialUploadPartBytes),last=Math.floor((end-1)/socialUploadPartBytes),chunks:Buffer[]=[];
 const hashes=media.metadata.social_upload_hashes as string[]|undefined;
 if(!hashes){const bytes=await socialVideoBytes(media);return bytes.subarray(start,end);}
 for(let i=first;i<=last;i++){
  const from=i*socialUploadPartBytes,to=Math.min(from+socialUploadPartBytes,media.size);
  const r=await fetch(media.url,{headers:{Range:`bytes=${from}-${to-1}`,'If-Match':`"${media.metadata.storage_etag}"`},redirect:'error',signal:AbortSignal.timeout(60000),cache:'no-store'});
  if(r.status!==206||r.headers.get('content-range')!==`bytes ${from}-${to-1}/${media.size}`||!r.body){await r.body?.cancel();throw Error('O armazenamento não confirmou o bloco solicitado.');}
  const bytes=await boundedBytes(r.body,to-from);
  if(bytes.length!==to-from||createHash('sha256').update(bytes).digest('hex')!==hashes[i])throw Error('O vídeo armazenado mudou. Envie novamente.');
  chunks.push(bytes.subarray(Math.max(start-from,0),Math.min(end-from,bytes.length)));
 }
 return Buffer.concat(chunks);
}
export async function checkStoredVideo(client:SupabaseClient,org:string,id:string){
 const media=await socialMedia(client,org,id);if(media.check?.version===2)return media.check;
 const check=await inspectVideo(await socialVideoBytes(media));
 const saved=await client.from('content_pipeline_items').update({metadata:{...media.metadata,social_video_check:check}}).eq('organization_id',org).eq('id',id);
 if(saved.error)throw Error('Não foi possível salvar o diagnóstico.');return check;
}
