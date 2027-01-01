import {postStatus, type SocialDraft, type Target} from './publishing-policy';
import type {ClientMetaOrganicPost} from '@/lib/meta/organic-publishing';
import type {InboxPost} from '@/lib/meta/inbox-model';
export type ContentPost = {id:string;revision:number;draft:SocialDraft;state:string;scheduled_for:string|null;created_at:string;legacy?:ClientMetaOrganicPost};
export type ContentDelivery = {id:string;post_id:string;target:Target;status:string;result_url:string|null;error_message:string|null;provider_id:string|null;api_data_deleted_at:string|null;account_id?:string;updated_at?:string;parts?:{index:number;total:number}|null};
export type ContentTab = 'all'|'published'|'processing'|'scheduled'|'drafts'|'attention'|'removed'|'repeated'|'hidden';
export const wentWrong=(d:Pick<ContentDelivery,'status'>)=>d.status==='failed'||d.status==='uncertain';
export const contentTabs: {key:ContentTab;label:string}[] = [{key:'all',label:'Todas'},{key:'published',label:'Publicado'},{key:'processing',label:'Em processamento'},{key:'scheduled',label:'Agendado'},{key:'drafts',label:'Rascunhos'},{key:'attention',label:'Com erro'}];
export function contentMatches(post:ContentPost, deliveries:ContentDelivery[], tab:ContentTab, now:number) {
  // What did not go out anywhere waits in its own tab, out of the list of contents.
  if(tab==='all')return post.state==='draft'||!deliveries.some(wentWrong)||deliveries.some(d=>['published','processing','queued'].includes(d.status));
  if(tab==='removed'||tab==='repeated'||tab==='hidden')return false;
  if(tab==='drafts')return post.state==='draft';
  if(tab==='published')return deliveries.some(d=>d.status==='published');
  if(tab==='attention')return deliveries.some(wentWrong);
  if(tab==='processing')return post.state!=='draft'&&post.state!=='cancelled'&&deliveries.some(d=>d.status==='processing'||(d.status==='queued'&&(!post.scheduled_for||Date.parse(post.scheduled_for)<=now)));
  return post.state!=='draft'&&post.state!=='cancelled'&&Boolean(post.scheduled_for)&&Date.parse(post.scheduled_for!)>now&&deliveries.some(d=>d.status==='queued');
}
export function contentStatus(post:ContentPost, deliveries:ContentDelivery[], now:number) {
  return contentMatches(post,deliveries,'scheduled',now)?'Agendada':postStatus(deliveries,post.state);
}
/** What went wrong, in words the person can act on. The full answer of the network stays in the details. */
export function plainError(message:string|null|undefined) {
  if(!message)return 'A rede não confirmou o envio. Confira lá antes de repetir.';
  if(/unaudited_client/.test(message))return 'O TikTok ainda não liberou nosso aplicativo para postar em público.';
  if(/outbound_delivery_uncertain/.test(message))return 'O WhatsApp não confirmou o envio. Confira no celular antes de repetir.';
  if(/HTTP 429|rate_limit/.test(message))return 'A rede recusou por excesso de envios. Tente mais tarde.';
  return message;
}
export function localDay(date:Date) {return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function monthDays(month:Date) {
  const first=new Date(month.getFullYear(),month.getMonth(),1,12);
  first.setDate(first.getDate()-((first.getDay()+6)%7));
  return Array.from({length:42},(_,i)=>new Date(first.getFullYear(),first.getMonth(),first.getDate()+i,12));
}
export function youtubeFormat(check:{duration:number;width:number;height:number}|null|undefined) {
  if(!check)return 'O formato será identificado após verificar o vídeo.';
  return check.duration<=180&&check.width<=check.height?'Formato de Shorts: vídeo quadrado ou vertical de até 3 minutos. A classificação final é do YouTube.':'Vídeo convencional do YouTube.';
}
// View-only adapter. Legacy IDs never enter the video editor or its mutation API.
export function legacyContent(items:ClientMetaOrganicPost[]):{posts:ContentPost[];deliveries:ContentDelivery[]} {
 const posts:ContentPost[]=[],deliveries:ContentDelivery[]=[];
 for(const item of items){
  // Removed drafts leave the list; what was sent before being archived stays in the history.
  if(item.status==='archived'&&!item.deliveryStatus?.some(d=>d.phase==='published'))continue;
  const id=`meta:${item.id}`,targetList:Target[]=item.surfaces.map(s=>(`${s==='facebook_page'?'facebook':'instagram'}${item.format==='story'?'_story':''}`) as Target);
  posts.push({id,revision:0,legacy:item,state:item.status==='draft'||(item.status==='review'&&!item.lastError)?'draft':item.status==='archived'?'cancelled':'approved',scheduled_for:item.scheduledFor,created_at:item.publishedAt??item.createdAt??'',draft:{mediaId:'',title:item.title,caption:item.caption,targets:targetList,...(item.origin?{origin:item.origin as SocialDraft['origin']}:{}),captions:{},timezone:'America/Sao_Paulo',youtube:{privacy:'private',madeForKids:false,synthetic:false},tiktok:{privacy:'',comments:false,duet:false,stitch:false,ownBrand:false,branded:false,consent:false}}});
  targetList.forEach((target,index)=>{const delivery=item.deliveryStatus.find(d=>d.surface===item.surfaces[index]);deliveries.push({id:`${id}:${target}`,post_id:id,target,status:delivery?.phase==='published'||item.status==='published'?'published':item.lastError?(delivery?.phase==='sending'?'uncertain':'failed'):item.status==='publishing'?'processing':'queued',result_url:null,error_message:item.lastError,provider_id:delivery?.id??null,account_id:delivery?.accountId,...(item.publishedAt?{updated_at:item.publishedAt}:{}),api_data_deleted_at:null});});
 }
 return {posts,deliveries};
}

// ── Agrupamento da lista (uma linha por conteúdo) ─────────────────────────────
export type ContentKind = 'video'|'image'|'carousel'|'text';
export const contentKindLabels: Record<ContentKind,string> = {video:'Vídeo',image:'Imagem',carousel:'Carrossel',text:'Texto'};
export const CROSS_POST_WINDOW_MS = 15*60*1000;
export function normalizeCaption(caption:string) {
  return caption.normalize('NFKC').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim().slice(0,400);
}
/** What the panel stored about a post, completed with what the network still shows: link, cover, comments and files. */
export function withLiveCopy<T extends Pick<InboxPost,'permalink'|'commentsCount'|'media'>>(own:T,live:Pick<InboxPost,'permalink'|'commentsCount'|'media'>|undefined):T {
  if(!live)return own;
  const media=!own.media.length?live.media:own.media.length===1&&live.media.length===1?[{...live.media[0],...own.media[0],thumbnail:own.media[0].thumbnail??live.media[0].thumbnail}]:own.media;
  return {...own,permalink:own.permalink??live.permalink,commentsCount:own.commentsCount??live.commentsCount,media};
}
// ── YouTube Shorts and long videos ─────────────────────────────────────────────
export type YoutubeSection='short'|'video';
export const youtubeSections:Record<YoutubeSection,string>={short:'YouTube Shorts',video:'YouTube Vídeos'};
export const LONG_VIDEO_SECONDS=180;
/** Rule of YouTube: square or vertical, up to 3 minutes. Before 15/10/2024 the limit was 1 minute. Null when the network did not tell enough. */
export function youtubeSection(post:Pick<InboxPost,'media'|'timestamp'>):YoutubeSection|null {
  const {duration,ratio}=post.media[0]??{};
  if(!duration)return null;
  if(duration>(Date.parse(post.timestamp)<Date.UTC(2024,9,15)?60:LONG_VIDEO_SECONDS))return 'video';
  return ratio?ratio<=1.01?'short':'video':null;
}
export const lengthLabel=(seconds:number)=>{const s=Math.round(seconds),h=Math.floor(s/3600),m=Math.floor(s%3600/60),two=(n:number)=>String(n).padStart(2,'0');return h?`${h}:${two(m)}:${two(s%60)}`:`${m}:${two(s%60)}`;};
/** Choices of the network filter: YouTube is two places in one. */
export function inNetworkFilter(filter:string,networks:readonly string[],section:YoutubeSection|null) {
  if(filter==='youtube:short'||filter==='youtube:video')return networks.includes('youtube')&&filter===`youtube:${section}`;
  return !filter||networks.includes(filter);
}
/** Choices of the type filter: a video may be asked by its length, when some network told it. */
export function inKindFilter(filter:string,kind:ContentKind,duration:number|null) {
  if(filter==='video:short')return kind==='video'&&duration!==null&&duration<=LONG_VIDEO_SECONDS;
  if(filter==='video:long')return kind==='video'&&duration!==null&&duration>LONG_VIDEO_SECONDS;
  return !filter||filter===kind;
}
export function remoteKind(post:Pick<InboxPost,'media'>):ContentKind {
  if(post.media.length>1)return 'carousel';
  return post.media.length?post.media[0].type:'text';
}
/** Junta o mesmo conteúdo publicado em redes diferentes: legenda igual e horários até 15 minutos de distância.
 *  Sem legenda não há como afirmar que é o mesmo conteúdo, então cada post fica sozinho. */
export function groupRemotePosts(posts:InboxPost[], windowMs=CROSS_POST_WINDOW_MS):InboxPost[][] {
  const groups:{caption:string;time:number;posts:InboxPost[]}[]=[];
  const sorted=[...posts].sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
  for(const post of sorted){
    const caption=normalizeCaption(post.caption),time=Date.parse(post.timestamp);
    const group=caption?groups.find(g=>g.caption===caption&&Math.abs(g.time-time)<=windowMs&&!g.posts.some(p=>p.network===post.network)):undefined;
    if(group)group.posts.push(post);else groups.push({caption,time,posts:[post]});
  }
  return groups.map(g=>g.posts);
}
export function inPeriod(date:string, days:number|null, now:number) {
  return days===null||Date.parse(date)>=now-days*24*60*60*1000;
}
