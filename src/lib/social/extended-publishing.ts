import 'server-only';
import { linkedinHeaders, type ExtendedProvider } from './extended-providers';
import { photoBytes, socialVideoRange, type socialMedia } from './media';
import { PublishError } from './publishers';

export type ExtendedProgress = {
  phase?: 'uploading'|'processing'|'ready'|'sending'|'published';
  mediaId?:string; postId?:string; offset?:number; segment?:number;
  parts?:Array<{uploadUrl:string;firstByte:number;lastByte:number}>;
  uploadToken?:string; partIds?:string[]; finalizeStarted?:boolean;
  /** Photos already received by the network, in order. */
  photoIds?:string[];
};
type Input={provider:ExtendedProvider;token:string;accountId:string;caption:string;title:string;media:Awaited<ReturnType<typeof socialMedia>>|null;/** Photos of the post, in order, when there is no video. */photos?:string[];progress:ExtendedProgress;save:(p:ExtendedProgress)=>Promise<void>};
async function request(url:string,token:string,body?:unknown,headers:Record<string,string>={}) {
  const response=await fetch(url,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,...headers,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok||data?.error||data?.errors?.length){
    if(response.status>=500)throw Error('Resultado externo incerto. Confira a rede antes de reenviar.');
    throw new PublishError(`A rede recusou o envio (HTTP ${response.status}). Confira permissões, saldo e formato.`,response.status===429);
  }
  return {data,response};
}
const segment=(id:string)=>encodeURIComponent(id);
export function linkedinUploadUrl(value:string) {
  const url=new URL(value);
  if(url.protocol!=='https:'||url.hostname!=='www.linkedin.com'||!url.pathname.startsWith('/dms-uploads/')||url.username||url.password)throw Error('Destino de upload LinkedIn inválido.');
  return url.toString();
}
/** Sends the photos one by one, saving each receipt, so a retry never uploads or posts the same thing twice. */
async function advancePhotos(i:Input,photos:string[]):Promise<{done:boolean;id?:string;url?:string|null}> {
  const p=i.progress,ids=p.photoIds??=[];
  if(!photos.length)throw new PublishError('Escolha pelo menos uma foto.');
  if(i.provider==='threads') {
    const base='https://graph.threads.com/v1.0',create=async(body:Record<string,unknown>)=>{
      const {data}=await request(`${base}/${segment(i.accountId)}/threads`,i.token,body);
      if(!data?.id)throw Error('Threads não retornou o identificador da mídia.');
      return String(data.id);
    };
    const finished=async(id:string)=>{
      const {data}=await request(`${base}/${segment(id)}?fields=status,error_message`,i.token);
      if(['ERROR','EXPIRED'].includes(data?.status))throw new PublishError('Threads recusou ou expirou o processamento. Revise as fotos.',false,true);
      return data?.status==='FINISHED';
    };
    if(!p.mediaId){
      if(photos.length===1)p.mediaId=await create({media_type:'IMAGE',image_url:photos[0],text:i.caption});
      else {
        while(ids.length<photos.length){ids.push(await create({media_type:'IMAGE',image_url:photos[ids.length],is_carousel_item:true}));p.phase='uploading';await i.save(p);}
        for(const id of ids)if(!await finished(id))return {done:false};
        p.mediaId=await create({media_type:'CAROUSEL',children:ids.join(','),text:i.caption});
      }
      p.phase='processing';await i.save(p);return {done:false};
    }
    if(!await finished(p.mediaId))return {done:false};
    p.phase='sending';await i.save(p);
    const {data}=await request(`${base}/${segment(i.accountId)}/threads_publish`,i.token,{creation_id:p.mediaId});
    if(!data?.id)throw Error('Threads não retornou o recibo de publicação.');
    p.postId=String(data.id);p.phase='published';await i.save(p);
    const post=await request(`${base}/${segment(p.postId)}?fields=id,permalink`,i.token).then(r=>r.data,()=>null);
    return {done:true,id:p.postId,url:typeof post?.permalink==='string'&&/^https:\/\/(www\.)?threads\.(net|com)\//.test(post.permalink)?post.permalink:null};
  }
  if(i.provider==='x') {
    const base='https://api.x.com/2';
    while(ids.length<photos.length){
      const bytes=await photoBytes(photos[ids.length],5*1024*1024);
      const {data}=await request(`${base}/media/upload`,i.token,{media:bytes.toString('base64'),media_category:'tweet_image'});
      if(!data?.data?.id)throw Error('X não retornou o identificador da foto.');
      ids.push(String(data.data.id));p.phase='uploading';await i.save(p);
    }
    p.phase='sending';await i.save(p);
    const {data}=await request(`${base}/tweets`,i.token,{text:i.caption,media:{media_ids:ids}});
    if(!data?.data?.id)throw Error('X não retornou o recibo de publicação.');
    p.postId=String(data.data.id);p.phase='published';await i.save(p);
    return {done:true,id:p.postId,url:`https://x.com/i/status/${segment(p.postId)}`};
  }
  const base='https://api.linkedin.com/rest',headers=linkedinHeaders();
  if(!/^urn:li:organization:\d+$/.test(i.accountId))throw new PublishError('Selecione uma Página administrada no LinkedIn.');
  if(ids.length<photos.length){
    while(ids.length<photos.length){
      const bytes=await photoBytes(photos[ids.length],8*1024*1024);
      const {data}=await request(`${base}/images?action=initializeUpload`,i.token,{initializeUploadRequest:{owner:i.accountId}},headers);
      if(!/^urn:li:image:/.test(data?.value?.image??'')||!data.value.uploadUrl)throw Error('LinkedIn não retornou instruções de upload.');
      const r=await fetch(linkedinUploadUrl(data.value.uploadUrl),{method:'PUT',headers:{Authorization:`Bearer ${i.token}`,'Content-Type':'application/octet-stream'},body:new Uint8Array(bytes),redirect:'error',signal:AbortSignal.timeout(90000)});
      if(!r.ok)throw new PublishError('Upload LinkedIn não confirmado. Tente novamente.',true);
      ids.push(data.value.image);p.phase='processing';await i.save(p);
    }
    return {done:false};
  }
  for(const id of ids){
    const {data}=await request(`${base}/images/${segment(id)}`,i.token,undefined,headers);
    if(data?.status==='PROCESSING_FAILED')throw new PublishError('LinkedIn recusou uma das fotos.',false,true);
    if(data?.status!=='AVAILABLE')return {done:false};
  }
  p.phase='sending';await i.save(p);
  const content=ids.length>1?{multiImage:{images:ids.map(id=>({id,altText:i.title}))}}:{media:{id:ids[0],altText:i.title}};
  const {response}=await request(`${base}/posts`,i.token,{author:i.accountId,commentary:i.caption,visibility:'PUBLIC',distribution:{feedDistribution:'MAIN_FEED',targetEntities:[],thirdPartyDistributionChannels:[]},content,lifecycleState:'PUBLISHED',isReshareDisabledByAuthor:false},headers);
  const id=response.headers.get('x-restli-id');
  if(!id)throw Error('LinkedIn não retornou o recibo da publicação.');
  p.postId=id;p.phase='published';await i.save(p);
  return {done:true,id,url:`https://www.linkedin.com/feed/update/${segment(id)}/`};
}
export async function advanceExtendedDelivery(i:Input):Promise<{done:boolean;id?:string;url?:string|null}> {
  const p=i.progress;
  if(p.postId) return {done:true,id:p.postId,url:i.provider==='x'?`https://x.com/i/status/${segment(p.postId)}`:i.provider==='linkedin'?`https://www.linkedin.com/feed/update/${segment(p.postId)}/`:null};
  if(p.phase==='sending')throw Error('Recebimento externo incerto. Confira a publicação antes de um novo envio.');
  if(i.photos)return advancePhotos(i,i.photos);
  const media=i.media;if(!media)throw new PublishError('O vídeo exige nova validação técnica.');
  if(i.provider==='threads') {
    const base='https://graph.threads.com/v1.0';
    if(!p.mediaId){
      const {data}=await request(`${base}/${segment(i.accountId)}/threads`,i.token,{media_type:'VIDEO',video_url:media.url,text:i.caption});
      if(!data?.id)throw Error('Threads não retornou o identificador da mídia.');
      p.mediaId=String(data.id);p.phase='processing';await i.save(p);return {done:false};
    }
    const {data:status}=await request(`${base}/${segment(p.mediaId!)}?fields=status,error_message`,i.token);
    if(['ERROR','EXPIRED'].includes(status?.status))throw new PublishError('Threads recusou ou expirou o processamento. Revise o arquivo.',false,true);
    if(status?.status!=='FINISHED')return {done:false};
    p.phase='sending';await i.save(p);
    const {data}=await request(`${base}/${segment(i.accountId)}/threads_publish`,i.token,{creation_id:p.mediaId});
    if(!data?.id)throw Error('Threads não retornou o recibo de publicação.');
    p.postId=String(data.id);p.phase='published';await i.save(p);
    const {data:post}=await request(`${base}/${segment(p.postId)}?fields=id,permalink`,i.token);
    return {done:true,id:p.postId,url:typeof post.permalink==='string'&&/^https:\/\/(www\.)?threads\.(net|com)\//.test(post.permalink)?post.permalink:null};
  }
  if(i.provider==='x') {
    const base='https://api.x.com/2';
    if(!p.mediaId){
      const {data}=await request(`${base}/media/upload/initialize`,i.token,{media_category:'tweet_video',media_type:'video/mp4',total_bytes:media.size});
      if(!data?.data?.id)throw Error('X não retornou o identificador da mídia.');
      p.mediaId=String(data.data.id);p.offset=0;p.segment=0;p.phase='uploading';await i.save(p);
    }
    if(p.phase==='uploading'){
      const deadline=Date.now()+90000;
      while((p.offset??0)<media.size){
        const start=p.offset??0;
        const end=Math.min(start+4*1024*1024,media.size);
        const bytes=await socialVideoRange(media,start,end);
        await request(`${base}/media/upload/${segment(p.mediaId!)}/append`,i.token,{segment_index:p.segment??0,media:Buffer.from(bytes).toString('base64')});
        p.offset=end;p.segment=(p.segment??0)+1;await i.save(p);
        if(Date.now()>=deadline)return {done:false};
      }
      // Persist before finalize; resumed calls poll status instead of creating another upload.
      p.phase='processing';await i.save(p);
      await request(`${base}/media/upload/${segment(p.mediaId!)}/finalize`,i.token,{});return {done:false};
    }
    const {data:status}=await request(`${base}/media/upload?media_id=${segment(p.mediaId!)}`,i.token);
    const processing=status?.data?.processing_info;
    if(processing?.state==='failed')throw new PublishError('X recusou o processamento do vídeo.',false,true);
    if(processing&&processing.state!=='succeeded')return {done:false};
    p.phase='sending';await i.save(p);
    const {data}=await request(`${base}/tweets`,i.token,{text:i.caption,media:{media_ids:[p.mediaId]}});
    if(!data?.data?.id)throw Error('X não retornou o recibo de publicação.');
    p.postId=String(data.data.id);p.phase='published';await i.save(p);
    return {done:true,id:p.postId,url:`https://x.com/i/status/${segment(p.postId)}`};
  }
  const base='https://api.linkedin.com/rest',headers=linkedinHeaders();
  if(!/^urn:li:organization:\d+$/.test(i.accountId))throw new PublishError('Selecione uma Página administrada no LinkedIn.');
  if(!p.mediaId){
    const {data}=await request(`${base}/videos?action=initializeUpload`,i.token,{initializeUploadRequest:{owner:i.accountId,fileSizeBytes:media.size,uploadCaptions:false,uploadThumbnail:false}},headers);
    const value=data?.value;
    if(!value?.video||!Array.isArray(value.uploadInstructions)||!value.uploadInstructions.length)throw Error('LinkedIn não retornou instruções de upload.');
    p.mediaId=value.video;p.parts=value.uploadInstructions;p.uploadToken=value.uploadToken??'';p.partIds=[];p.phase='uploading';await i.save(p);
  }
  if(p.phase==='uploading'){
    const deadline=Date.now()+90000;
    while(p.parts?.[p.partIds?.length??0]){
      const part=p.parts[p.partIds?.length??0];
      if(!Number.isSafeInteger(part.firstByte)||!Number.isSafeInteger(part.lastByte)||part.firstByte<0||part.lastByte<part.firstByte||part.lastByte>=media.size||part.lastByte-part.firstByte>8*1024*1024)throw Error('Partição LinkedIn inválida.');
      const bytes=await socialVideoRange(media,part.firstByte,part.lastByte+1);
      const r=await fetch(linkedinUploadUrl(part.uploadUrl),{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:new Uint8Array(bytes),redirect:'error',signal:AbortSignal.timeout(90000)});
      if(!r.ok||!r.headers.get('etag'))throw new PublishError('Upload LinkedIn não confirmado. Tente novamente.',true);
      (p.partIds??=[]).push(r.headers.get('etag')!);await i.save(p);
      if(Date.now()>=deadline)return {done:false};
    }
    p.phase='processing';await i.save(p);
    await request(`${base}/videos?action=finalizeUpload`,i.token,{finalizeUploadRequest:{video:p.mediaId,uploadToken:p.uploadToken??'',uploadedPartIds:p.partIds}},headers);
    return {done:false};
  }
  const {data:video}=await request(`${base}/videos/${segment(p.mediaId!)}`,i.token,undefined,headers);
  if(['PROCESSING_FAILED','DELETED'].includes(video?.status))throw new PublishError('LinkedIn recusou o vídeo.',false,true);
  if(video?.status!=='AVAILABLE')return {done:false};
  p.phase='sending';await i.save(p);
  const {response}=await request(`${base}/posts`,i.token,{author:i.accountId,commentary:i.caption,visibility:'PUBLIC',distribution:{feedDistribution:'MAIN_FEED',targetEntities:[],thirdPartyDistributionChannels:[]},content:{media:{id:p.mediaId,title:i.title}},lifecycleState:'PUBLISHED',isReshareDisabledByAuthor:false},headers);
  const id=response.headers.get('x-restli-id');
  if(!id)throw Error('LinkedIn não retornou o recibo da publicação.');
  p.postId=id;p.phase='published';await i.save(p);
  return {done:true,id,url:`https://www.linkedin.com/feed/update/${segment(id)}/`};
}
