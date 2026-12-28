'use client';
/* eslint-disable @next/next/no-img-element -- Meta thumbnails are short-lived CDN URLs. */
import {routineExtra,type RoutinePost} from '@/lib/whatsapp/routine-post-model';
import {Fragment,useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import Link from 'next/link';
import {Dialog} from 'radix-ui';
import {CalendarDays,ChevronLeft,ChevronRight,Columns3,Film,ListChecks,MoreHorizontal,Search,X,Group,CheckCircle2,Plus,Send,Trash2,CalendarClock,CircleAlert,LayoutGrid,LoaderCircle,PencilLine,Eye,type LucideIcon,Repeat} from 'lucide-react';
import {DropdownMenu,DropdownMenuCheckboxItem,DropdownMenuContent,DropdownMenuItem,DropdownMenuLabel,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import type {ContentMetrics} from '@/lib/meta/content-metrics';
import {contentKindLabels,contentMatches,contentStatus,contentTabs,inKindFilter,inNetworkFilter,inPeriod,lengthLabel,localDay,youtubeSection,youtubeSections,type YoutubeSection,monthDays,remoteKind,withLiveCopy,type ContentKind,type ContentTab,type ContentPost,type ContentDelivery} from '@/lib/social/content-view';
import {type Target,type VideoCheck} from '@/lib/social/publishing-policy';
import {youtubeKind} from '@/lib/social/video-capabilities';
import {socialNetworkVisible,type SocialShell} from '@/lib/social/policy';
import {validSocialId,type SocialRemotePost as InboxPost} from '@/lib/social/insights-model';
type InboxNetwork = Target;
import {SocialPostInsights,type InsightDestination} from './social-post-insights';
import {SocialBrandMark} from './social-brand-marks';
import {comingFrom,ridersByRow,type Coming,type RiderState} from '@/lib/social/republish-riders';
import {SocialSyncBar,useSocialSync} from './social-sync-bar';
import {groupedPublicationHistory,contentReferenceKey,extendGroupSelection,facebookAliases,listedId,type ConfirmedContentGroup,type ContentReference} from '@/lib/social/content-groups-model';
import {metricsDue} from '@/lib/social/sync-model';
import {WhatsappResults} from './whatsapp-results';
import {isWhatsapp} from '@/lib/social/whatsapp-extra';
import { acceptsPhotos,canRepeat} from '@/lib/social/republish-plan';
import type {WhatsappPublishingOverview} from '@/lib/social/whatsapp-delivery';
import {SocialRepublishDialog,type RepublishItem} from './social-republish-dialog';
import {liveMoments,storyNames,type LiveMoment,type StoryRow} from '@/lib/social/stories-model';
import {isMoment,momentTargets} from '@/lib/social/video-parts';
import {isRepublishTarget,isReadableNetwork,isRepublishNetwork,placeName,maxRepublishItems,type RepublishAccount} from '@/lib/social/republish-plan';
const feedTargets: readonly Target[] = ['facebook','instagram','youtube','tiktok','threads','x','linkedin'];
const names:Record<Target,string>={threads:'Threads',x:'X',linkedin:'LinkedIn',facebook:'Facebook',facebook_story:'Facebook Stories',instagram:'Instagram',instagram_story:'Instagram Stories',youtube:'YouTube',tiktok:'TikTok',whatsapp_status:'WhatsApp Status',whatsapp_groups:'WhatsApp Grupos',whatsapp_channel:'Canal do WhatsApp'};
const tones:Record<Target,string>={threads:'bg-slate-100 text-slate-800',x:'bg-slate-100 text-slate-800',linkedin:'bg-blue-50 text-blue-700',facebook:'bg-blue-50 text-blue-700',facebook_story:'bg-blue-50 text-blue-700',instagram:'bg-fuchsia-50 text-fuchsia-700',instagram_story:'bg-fuchsia-50 text-fuchsia-700',youtube:'bg-red-50 text-red-700',tiktok:'bg-slate-100 text-slate-800',whatsapp_status:'bg-emerald-50 text-emerald-700',whatsapp_groups:'bg-emerald-50 text-emerald-700',whatsapp_channel:'bg-emerald-50 text-emerald-700'};
const secondary='ch-mini';
const select='ch-field block w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm sm:w-auto';
const PAGE_SIZE=25, AUTO_PAGES=8;
const tabIcons:Record<ContentTab,[LucideIcon,string]>={all:[LayoutGrid,'#2563eb'],published:[CheckCircle2,'#16a34a'],processing:[LoaderCircle,'#0891b2'],scheduled:[CalendarClock,'#ea580c'],drafts:[PencilLine,'#7c3aed'],attention:[CircleAlert,'#e11d48'],removed:[Trash2,'#64748b']};
const periods:{value:string;label:string;days:number|null}[]=[{value:'7',label:'7 dias',days:7},{value:'30',label:'30 dias',days:30},{value:'90',label:'90 dias',days:90},{value:'365',label:'12 meses',days:365},{value:'all',label:'Tudo',days:null}];
type Props={companyId:string;shell:SocialShell;calendar:boolean;posts:ContentPost[];deliveries:ContentDelivery[];media:{id:string;url:string;check?:VideoCheck|null}[];/** Photos of WhatsApp publications. */photos?:{id:string;url:string}[];onOpen:(post:ContentPost)=>void;onCreate:()=>void;canManage:boolean;allowedTargets?:readonly Target[];
 /** What publishing a content again needs; without it the option does not appear. */
 republish?:{accounts?:Partial<Record<Target,RepublishAccount>>;facebookVideo:boolean;uploads:boolean;whatsapp?:WhatsappPublishingOverview;onDone:()=>void};onDeleteDraft?:(post:ContentPost)=>void;/** Opens the automation page with this text ready. */onRoutine?:(title:string,post:RoutinePost)=>void};
type MetricRef={network:InboxNetwork;id:string};
type Row={key:string;groupId?:string;sourcePost?:ContentPost;date:string;title:string;networks:Target[];kind:ContentKind;duration:number|null;section:YoutubeSection|null;post:ContentPost|null;group:InboxPost[];refs:MetricRef[];files:number;thumb:string|null;video:string|null;comments:number|null;status:string;gone:Target[];missing?:ContentReference[]};
type MetricKey='views'|'reach'|'interactions'|'comments';
const metricColumns:{key:MetricKey;label:string;hint:string}[]=[{key:'views',label:'Visualizações',hint:'Quantas vezes o conteúdo foi exibido ou reproduzido.'},{key:'reach',label:'Alcance',hint:'Contas alcançadas na rede. Não somamos pessoas entre plataformas.'},{key:'interactions',label:'Interações',hint:'Curtidas ou reações, comentários, compartilhamentos e salvamentos informados pela rede.'},{key:'comments',label:'Comentários',hint:'Comentários informados pela rede.'}];
const shortMoment=(v:string)=>new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(', ',' às ');
const comingText=(c:Coming)=>c.state==='scheduled'?`Agendada para ${new Date(c.at!).toLocaleString('pt-BR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}`:c.state==='publishing'?'Publicando agora':c.state==='draft'?'Em rascunho, ainda não enviada':c.state==='failed'?'Não saiu. Abra para ver o motivo':'A rede não confirmou. Confira lá antes de repetir';
const riderLines:[RiderState,string][]=[['publishing','Publicando em'],['scheduled','Agendada em'],['published','Publicada também em']];
const fmt=new Intl.NumberFormat('pt-BR');
const sumOf=(values:(number|null|undefined)[])=>{const ok=values.filter((v):v is number=>typeof v==='number');return ok.length?ok.reduce((a,b)=>a+b,0):null;};
export function SocialNetworkBadge({target}:{target:Target}) {return <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${tones[target]}`}>{names[target]}</span>;}
export function SocialContentBrowser({companyId,shell,calendar,posts,deliveries:sentDeliveries,media,photos=[],onOpen,onCreate,canManage,allowedTargets:requestedTargets=feedTargets,republish,onDeleteDraft,onRoutine}:Props){
 const allowedTargets=useMemo(()=>requestedTargets.filter(target=>socialNetworkVisible(target,shell)),[requestedTargets,shell]);
 const [tab,setTab]=useState<ContentTab>('all'),[search,setSearch]=useState(''),[network,setNetwork]=useState(''),[kind,setKind]=useState(''),[period,setPeriod]=useState('all'),[page,setPage]=useState(0);
 const [month,setMonth]=useState(()=>new Date()),[day,setDay]=useState<string|null>(null),[external,setExternal]=useState<InsightDestination[]|null>(null),[externalKey,setExternalKey]=useState<string|null>(null);
 const [remote,setRemote]=useState<Partial<Record<InboxNetwork,{posts:InboxPost[];after:string|null;pages:number;error?:string}>>>({});
 const [loading,setLoading]=useState<Partial<Record<InboxNetwork,boolean>>>({});
 const [now]=useState(()=>Date.now()),sync=useSocialSync(companyId,shell,!calendar);
 // The same Reel has two numbers in Facebook: everything here speaks of it by the one of the list.
 const saved=sync.posts,aliases=useMemo(()=>facebookAliases([...saved,...(remote.facebook?.posts??[]) as typeof saved]),[saved,remote.facebook]);
 const deliveries=useMemo(()=>sentDeliveries.map(d=>d.target==='facebook'&&d.provider_id?{...d,provider_id:listedId(aliases,'facebook',d.account_id,d.provider_id)}:d),[sentDeliveries,aliases]);
 const [aired,setAired]=useState<{stories:StoryRow[];at:number}>({stories:[],at:now}),sentMoments=deliveries.filter(d=>isMoment(d.target)&&d.status==='published').length;
 // What is on the air is asked again now and then: the numbers grow and the stories leave.
 useEffect(()=>{
  if(calendar)return;const c=new AbortController();
  const ask=()=>void fetch(`/api/dashboard/social/stories?shell=${shell}&companyId=${encodeURIComponent(companyId)}`,{cache:'no-store',signal:c.signal}).then(async r=>{const b=r.ok?await r.json():null;if(!c.signal.aborted)setAired(v=>({stories:Array.isArray(b?.stories)?b.stories:v.stories,at:Date.now()}));}).catch(()=>{/* the next one may answer */});
  ask();const t=setInterval(ask,180000);return()=>{c.abort();clearInterval(t);};
 },[companyId,shell,calendar,sentMoments]);
 const airing=(row:Row)=>liveMoments({post:row.post,sourcePost:row.sourcePost,refs:refKeys(row)},posts,deliveries,aired.stories,aired.at);
 const [metrics,setMetrics]=useState<Record<string,ContentMetrics&{unavailable?:boolean}>>({}),[columns,setColumns]=useState<MetricKey[]>(['views','reach','interactions','comments']);
 const requested=useRef(new Map<string,number>()),[beat,setBeat]=useState(0);
 const [missingPerms,setMissingPerms]=useState<Partial<Record<InboxNetwork,string[]>>>({});
 const base=`/api/dashboard/social/content?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
 const [groups,setGroups]=useState<ConfirmedContentGroup[]>([]),[chosen,setChosen]=useState<InboxPost[]>([]),[confirmGroup,setConfirmGroup]=useState(false),[groupBusy,setGroupBusy]=useState(false),[groupMessage,setGroupMessage]=useState('');
 const [highlightedGroup,setHighlightedGroup]=useState<string|null>(null);
 const [grouping,setGrouping]=useState(false),[editing,setEditing]=useState<ConfirmedContentGroup|null>(null);
 const [picking,setPicking]=useState(false),[picked,setPicked]=useState<RepublishItem[]>([]),[publishing,setPublishing]=useState<RepublishItem[]|null>(null);
 function startEdit(row:Row){
  setPicking(false);setPicked([]);
  const existing=groups.find(g=>g.id===row.groupId);if(!existing||editing||groupBusy)return;
  try{
   const next=extendGroupSelection(row.group as (InboxPost&ContentReference)[],chosen as (InboxPost&ContentReference)[]);
   // What was not read yet stays in the group: saving never drops it.
   for(const m of row.missing??[])if(!next.some(p=>p.network===m.network))next.push({...m,caption:'',timestamp:'',permalink:null,media:[],commentsCount:null} as unknown as InboxPost&ContentReference);
   setEditing(existing);setChosen(next);setGrouping(true);setTab('published');setPage(0);
   setGroupMessage(`Os ${row.group.length+(row.missing?.length??0)} conteúdos do grupo continuam selecionados. Marque o novo conteúdo e clique em Salvar alterações. O grupo original permanece intacto até salvar.`);
  }catch(e){setGroupMessage(e instanceof Error?e.message:'Não foi possível selecionar o grupo.');}
 }
 useEffect(()=>{
  const controller=new AbortController();setGroups([]);setChosen([]);setConfirmGroup(false);setGrouping(false);setEditing(null);setGroupMessage('');
  if(!calendar)void fetch(base.replace('/content?','/groups?'),{signal:controller.signal,cache:'no-store'}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error);if(!controller.signal.aborted)setGroups(b.groups);}).catch(e=>{if(!controller.signal.aborted)setGroupMessage(e.message||'Agrupamento indisponível.');});
  return()=>controller.abort();
 },[base,calendar,allowedTargets]);
 // A republished content joins its group on the server right after going live: ask again so the row shows it.
 const arrived=deliveries.filter(d=>d.status==='published'&&posts.some(p=>p.id===d.post_id&&p.draft.origin?.length)).map(d=>d.id).sort().join(',');
 const seenArrived=useRef(arrived),wasSyncing=useRef(false);
 useEffect(()=>{
  // The same after a synchronization, which also puts together the copies that had stayed alone.
  const synced=wasSyncing.current&&!sync.busy;wasSyncing.current=sync.busy;
  if(calendar||(!synced&&arrived===seenArrived.current))return;
  seenArrived.current=arrived;
  const ask=()=>void fetch(base.replace('/content?','/groups?'),{cache:'no-store'}).then(async r=>{if(r.ok)setGroups((await r.json()).groups);}).catch(()=>{/* the next one may answer */});
  for(const wait of [1000,12000,45000])setTimeout(ask,wait);
  if(synced)setTimeout(()=>{for(const k of [...requested.current.keys()])if(!k.startsWith('x:'))requested.current.delete(k);setBeat(b=>b+1);},1500);
 },[arrived,base,calendar,sync.busy]);
 // An open screen renews itself: groups made elsewhere (by Max, on the phone) and numbers whose time has come. Hidden, it asks nothing.
 useEffect(()=>{
  if(calendar)return;
  const c=new AbortController(),tick=()=>{if(document.hidden)return;setBeat(b=>b+1);
   void fetch(base.replace('/content?','/groups?'),{cache:'no-store',signal:c.signal}).then(async r=>{const b=r.ok?await r.json():null;if(b&&!c.signal.aborted)setGroups(b.groups);}).catch(()=>{/* the next one may answer */});};
  const t=setInterval(tick,60_000);document.addEventListener('visibilitychange',tick);
  return()=>{c.abort();clearInterval(t);document.removeEventListener('visibilitychange',tick);};
 },[base,calendar]);
 async function changeGroup(action:'group'|'ungroup'|'edit',id?:string){
  setGroupBusy(true);setGroupMessage('');
  try{
   const r=await fetch('/api/dashboard/social/groups',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,action,id,expected:editing?.members,members:chosen.map(p=>({network:p.network,id:p.id,accountId:p.accountId}))})});
   const b=await r.json();if(!r.ok)throw Error(b.error||'Não foi possível atualizar o grupo.');
   setGroups(b.groups);setHighlightedGroup(b.savedGroupId??(action==='edit'?id??null:null));setChosen([]);setGrouping(false);setEditing(null);setConfirmGroup(false);setGroupMessage(action!=='ungroup'?'Conteúdos agrupados! Agora aparecem juntos em uma linha, com as métricas de cada rede.':'Agrupamento desfeito. Os posts nas redes foram preservados.');
  }catch(e){setGroupMessage(e instanceof Error?e.message:'Agrupamento indisponível.');}finally{setGroupBusy(false);}
 }
 function toggleGroup(post:InboxPost){
  setPicking(false);setPicked([]);
  setGrouping(true);
  const key=contentReferenceKey(post as ContentReference);
  if(chosen.some(p=>contentReferenceKey(p as ContentReference)===key)){setChosen(chosen.filter(p=>contentReferenceKey(p as ContentReference)!==key));return;}
  if(chosen.some(p=>p.network===post.network)){setGroupMessage('Já há uma publicação dessa rede selecionada. Desmarque-a para escolher outra.');return;}
  setChosen([...chosen,post]);setGroupMessage('');
 }
 // The history of the network is already kept in the panel: there is nothing older to ask.
 const kept=(n:InboxNetwork)=>{const s=sync.status?.find(s=>s.network===n);return Boolean(s&&s.state==='ready'&&sync.posts.filter(p=>p.network===n).length>=s.posts);};
 const savedX=Boolean(sync.status?.some(s=>s.network==='x'));
 const periodDays=periods.find(p=>p.value===period)?.days??null;
 useEffect(()=>{
  if(calendar||!sync.settled)return;
  const controller=new AbortController();
  for(const n of allowedTargets){
   // X answers from what is saved; the sync asks it only for what is new.
   if(n==='x'&&savedX){setRemote(s=>({...s,x:{posts:[],after:null,pages:1}}));continue;}
   void fetch(`${base}&network=${n}`,{cache:'no-store',signal:controller.signal}).then(async response=>{const r=await response.json();if(!response.ok)throw Error(r.error||'Consulta indisponível.');return r;}).then(r=>setRemote(s=>({...s,[n]:{...r,pages:1}}))).catch(e=>{if(!controller.signal.aborted)setRemote(s=>({...s,[n]:{posts:[],after:null,pages:1,error:e.message}}));});
  }
  return()=>controller.abort();
 },[base,calendar,allowedTargets,sync.settled,savedX]);
 async function more(n:InboxNetwork){setLoading(s=>({...s,[n]:true}));try{
  const r=await fetch(`${base}&network=${n}&after=${encodeURIComponent(remote[n]?.after??'')}`,{cache:'no-store'}),result=await r.json();if(!r.ok)throw Error(result.error||'Consulta indisponível.');
  setRemote(s=>({...s,[n]:{posts:[...new Map([...(s[n]?.posts??[]),...result.posts].map((p:InboxPost)=>[p.id,p])).values()],after:result.after,pages:(s[n]?.pages??1)+1}}));
 }catch(e){setRemote(s=>({...s,[n]:{posts:s[n]?.posts??[],after:null,pages:s[n]?.pages??1,error:e instanceof Error?e.message:'Consulta indisponível.'}}));}finally{setLoading(s=>({...s,[n]:false}));}}
 // Busca páginas mais antigas automaticamente até cobrir o período escolhido (com limite).
 useEffect(()=>{
  if(calendar||periodDays===null)return;
  for(const n of allowedTargets){
   const r=remote[n];if(!r?.after||loading[n]||r.pages>=AUTO_PAGES)continue;
   const oldest=r.posts.reduce((min,p)=>Math.min(min,Date.parse(p.timestamp)),Infinity);
   if(Number.isFinite(oldest)&&inPeriod(new Date(oldest).toISOString(),periodDays,now))void more(n);
  }
 // eslint-disable-next-line react-hooks/exhaustive-deps -- more() reads the latest remote state
 },[remote,periodDays,calendar,now]);
 const matching=(text:string,r:Pick<Row,'date'|'networks'|'kind'|'duration'|'section'>)=>
  text.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))&&inNetworkFilter(network,r.networks,r.section)&&inKindFilter(kind,r.kind,r.duration)&&inPeriod(r.date,periodDays,now);
 /** What the filters ask of a content made here: its own file tells the length and the side of YouTube. */
 const shapeOf=(p:ContentPost,rowKind:ContentKind,date:string)=>{const check=p.legacy?null:media.find(m=>m.id===p.draft.mediaId)?.check,section:YoutubeSection|null=check&&p.draft.targets.includes('youtube')?youtubeKind(check):null;return {date,networks:tab==='removed'?p.draft.targets:p.draft.targets.filter(t=>!goneFrom(p).includes(t)),kind:rowKind,duration:check?.duration??null,section};};
 const delivered=new Set(deliveries.filter(d=>d.status==='published').map(d=>`${d.target}:${d.provider_id}`));
 // Saved posts first; what the network has just answered replaces them.
 const live=new Map([...sync.posts.filter(p=>allowedTargets.includes(p.network)),...Object.values(remote).flatMap(r=>r?.posts??[])].map(p=>[`${p.network}:${p.id}`,p]));
 const coverOf=(files:InboxPost['media'])=>{const m=files.find(m=>m.thumbnail||(m.type==='image'&&m.url));return m?m.thumbnail||m.url:null;};
 const joined=groups.map(g=>({...g,members:g.members.map(m=>({...m,id:listedId(aliases,m.network,m.accountId,m.id)}))}));
 const history=groupedPublicationHistory([...live.values()].filter(p=>!delivered.has(`${p.network}:${p.id}`)),joined,posts,deliveries,media,{selectableReceipts:true,expandedGroupId:editing?.id});
 // Deleted or hidden in the network: the record stays saved, out of the lists of what is live.
 const goneFrom=(p:ContentPost)=>deliveries.filter(d=>d.post_id===p.id&&d.status==='published'&&live.get(`${d.target}:${d.provider_id}`)?.removed).map(d=>d.target);
 const allGone=(p:ContentPost)=>{const gone=goneFrom(p);return gone.length>0&&deliveries.every(d=>d.post_id!==p.id||d.status==='cancelled'||gone.includes(d.target));};
 // A network out of the posts for now leaves no unfinished try on the screen: the record stays saved and returns with it.
 const paused=(t:Target)=>Boolean(republish?.accounts?.[t]?.availability?.paused);
 const halted=(p:ContentPost)=>{const ds=deliveries.filter(d=>d.post_id===p.id);return ds.length>0&&ds.every(d=>d.status!=='published'&&paused(d.target));};
 const ownRows:Row[]=posts.filter(p=>!halted(p)&&(!['all','published','removed'].includes(tab)||!history.hiddenPostIds.has(p.id))&&(tab==='removed'?allGone(p):contentMatches(p,deliveries.filter(d=>d.post_id===p.id),tab,now)&&!allGone(p))).map(p=>{
  const ds=deliveries.filter(d=>d.post_id===p.id),legacyMedia=p.legacy?.media??[],copies=ds.flatMap(d=>live.get(`${d.target}:${d.provider_id}`)?.media??[]);
  const k:ContentKind=p.legacy?(legacyMedia.length>1?'carousel':legacyMedia[0]?.type==='video'?'video':legacyMedia.length?'image':'text'):!p.draft.mediaId?'text':media.some(m=>m.id===p.draft.mediaId)||(!p.draft.gallery&&!p.draft.targets.every(isWhatsapp))?'video':p.draft.gallery?.length||p.draft.whatsapp?.gallery?.length?'carousel':'image';
  const refs=ds.filter(d=>d.status==='published'&&d.provider_id&&validSocialId(d.target,d.provider_id)&&allowedTargets.includes(d.target)).map(d=>({network:d.target as InboxNetwork,id:d.provider_id!}));
  return {key:`local:${p.id}`,...shapeOf(p,k,p.scheduled_for??p.created_at),title:p.draft.title||p.draft.caption||'Publicação sem legenda',post:p,group:[],refs,files:legacyMedia.length||1+(p.draft.gallery?.length??p.draft.whatsapp?.gallery?.length??0),thumb:coverOf([...legacyMedia.map(m=>({...m,thumbnail:null})),...copies])??photos.find(f=>f.id===p.draft.mediaId)?.url??null,video:media.find(m=>m.id===p.draft.mediaId)?.url??(legacyMedia[0]?.type==='video'?legacyMedia[0].url:null),comments:null,gone:tab==='removed'?[]:goneFrom(p),status:allGone(p)?'Fora da rede':contentStatus(p,ds,now)};
 });
 const remoteRows:Row[]=!['all','published','removed'].includes(tab)?[]:history.groups.flatMap(({posts:stored,groupId,missing}):Row[]=>{
  const whole=stored.map(p=>{const copy=live.get(`${p.network}:${p.id}`);return {...withLiveCopy(p,copy),removed:Boolean(copy?.removed)};}),here=whole.filter(p=>!p.removed);
  if((tab==='removed')===here.length>0)return [];
  const group=here.length?here:whole;
  // The network that shows the most files says what the content is: another may list only its text.
  const tube=group.find(p=>p.network==='youtube'),first=group[0],fullest=group.reduce((a,b)=>b.media.length>a.media.length?b:a),withThumb=coverOf(group.flatMap(p=>p.media));
  const counts=group.map(p=>p.commentsCount).filter((c):c is number=>typeof c==='number');
  return [{key:`remote:${group.map(p=>`${p.network}:${p.id}`).join('|')}`,groupId,missing,sourcePost:group.length===1?posts.find(p=>p.id===history.localPosts.get(contentReferenceKey(first as ContentReference))):undefined,date:first.timestamp,title:first.title||first.caption||'Publicação sem legenda',networks:group.map(p=>p.network),kind:remoteKind(fullest),duration:remoteKind(fullest)==='video'?Math.max(0,...group.map(p=>p.media[0]?.duration??0))||null:null,section:tube?youtubeSection(tube):null,files:fullest.media.length,post:null,group:whole,gone:here.length?whole.filter(p=>p.removed).map(p=>p.network):[],refs:group.map(p=>({network:p.network,id:p.id})),thumb:withThumb,video:group.flatMap(p=>p.media).find(m=>m.type==='video'&&m.url)?.url??null,comments:counts.length?counts.reduce((a,b)=>a+b,0):null,status:here.length?'Publicada':'Fora da rede'}];
 });
 const refKeys=(row:Row)=>row.post?deliveries.flatMap(d=>d.post_id===row.post!.id&&d.status==='published'&&d.provider_id&&d.account_id?[{key:contentReferenceKey({network:d.target,id:d.provider_id,accountId:d.account_id})}]:[]):row.group.flatMap(p=>p.accountId?[{key:contentReferenceKey(p as ContentReference)}]:[]);
 const every=[...ownRows,...remoteRows];
 const {riders,hidden,into}=ridersByRow(grouping||!['all','published'].includes(tab)?[]:every.map(r=>({key:r.key,groupId:r.groupId,post:r.post,sourcePost:r.sourcePost,refs:refKeys(r)})),deliveries,now);
 // What is being published stays on top until it ends.
 const busyRow=(r:Row)=>riders.get(r.key)?.some(x=>x.state==='publishing')?1:0;
 // A filter that finds the Story finds the content it came from, even when the original is much older.
 const found=new Set(every.filter(r=>matching(r.post?`${r.title} ${r.post.draft.caption}`:r.title,r)).map(r=>into.get(r.key)??r.key));
 const rows=every.filter(r=>found.has(r.key)&&!hidden.has(r.key)).sort((a,b)=>busyRow(b)-busyRow(a)||Date.parse(b.date)-Date.parse(a.date));
 // The channel only counts as missing when there is one to receive the content.
 const wa=republish?.whatsapp,moments:Target[]=[...momentTargets.filter(t=>republish?.accounts?.[t]?.ready),...(wa?.instances.length?['whatsapp_groups' as const]:[])];
 const publishTargets:Target[]=[...allowedTargets.filter(t=>!paused(t)),...(wa?.targets.some(t=>t.type==='newsletter')?['whatsapp_channel' as const]:[])];
 /** The row as something to publish elsewhere: null when nothing is live or no network is missing. */
 const republishable=(row:Row):RepublishItem|null=>{
  if(!republish||!canManage||row.kind==='text'||row.status==='Fora da rede')return null;
  const ds=row.post?deliveries.filter(d=>d.post_id===row.post!.id):[];
  const own:ContentReference[]=row.post?ds.flatMap(d=>d.status==='published'&&d.provider_id&&d.account_id&&isReadableNetwork(d.target)&&validSocialId(d.target,d.provider_id)?[{network:d.target,id:d.provider_id,accountId:d.account_id}]:[])
   :row.group.flatMap(p=>!p.removed&&p.accountId&&isReadableNetwork(p.network)&&validSocialId(p.network,p.id)?[{network:p.network,id:p.id,accountId:p.accountId}]:[]);
  if(!own.length)return null;
  const keys=new Set(own.map(contentReferenceKey)),related=joined.filter(g=>g.members.some(m=>keys.has(contentReferenceKey(m)))).flatMap(g=>g.members);
  const mine=(p:ContentPost)=>(p.draft.origin??[]).some(o=>keys.has(contentReferenceKey(o)));
  // A channel never joins a group, so its own deliveries say what it already has.
  const inChannel=deliveries.some(d=>d.target==='whatsapp_channel'&&d.status==='published'&&(d.post_id===row.post?.id||row.group.some(g=>history.localPosts.get(contentReferenceKey(g as ContentReference))===d.post_id)||posts.some(p=>p.id===d.post_id&&mine(p))));
  const published:Target[]=[...new Set([...[...own,...related].map(r=>r.network),...(inChannel?['whatsapp_channel' as const]:[])])];
  const pending=[...ds.filter(d=>!['published','failed','cancelled'].includes(d.status)).map(d=>d.target),
   ...posts.filter(mine).flatMap(p=>p.state==='draft'?p.draft.targets:deliveries.filter(d=>d.post_id===p.id&&!['failed','cancelled'].includes(d.status)).map(d=>d.target))].filter(t=>!published.includes(t));
  if(!publishTargets.some(t=>isRepublishNetwork(t)&&!published.includes(t))&&!moments.length)return null;
  const captions=row.post?[row.post.draft.caption,...Object.values(row.post.draft.captions)]:row.group.map(p=>p.caption),caption=captions.reduce((a,b)=>b.length>a.length?b:a,'');
  return {key:row.key,title:row.title,caption,thumb:row.thumb,origin:own.slice(0,7),published,pending};
 };
 /** Networks still free for this content and, when none is, the reason in one sentence. */
 const elsewhere=(item:RepublishItem|null,row:Row):{free:Target[];note:string}=>{
  if(!item)return {free:[],note:row.kind==='text'?'Esta publicação não tem foto nem vídeo para levar a outras redes.':publishTargets.every(t=>!isRepublishNetwork(t)||row.networks.includes(t))?'Este conteúdo já está em todas as redes do painel.':'A rede não informou o identificador desta publicação, então não dá para republicar com segurança.'};
  const photo=row.kind!=='video';
  const left=publishTargets.filter(t=>isRepublishNetwork(t)&&!item.published.includes(t)&&(!photo||acceptsPhotos(t))),waiting=left.filter(t=>item.pending.includes(t));
  const free=left.filter(t=>!waiting.includes(t)&&republish?.accounts?.[t]?.ready!==false&&republish?.accounts?.[t]?.availability?.enabled!==false);
  const off=left.filter(t=>!waiting.includes(t)&&!free.includes(t)),list=(t:Target[])=>t.map(n=>names[n]).join(', ');
  return {free,note:[waiting.length?`Já há rascunho, agendamento ou envio para: ${list(waiting)}.`:'',off.length?`Sem conexão liberada: ${list(off)}.`:''].filter(Boolean).join(' ')||(photo?'Este conteúdo já está em todas as redes conectadas que aceitam fotos.':'Este conteúdo já está em todas as redes conectadas.')};
 };
 const togglePick=(item:RepublishItem)=>{
  if(picked.some(p=>p.key===item.key)){setPicked(picked.filter(p=>p.key!==item.key));return;}
  if(picked.length>=maxRepublishItems){setGroupMessage(`Escolha até ${maxRepublishItems} conteúdos por vez.`);return;}
  setPicked([...picked,item]);setGroupMessage('');
 };
 const pageCount=Math.max(1,Math.ceil(rows.length/PAGE_SIZE)),current=Math.min(page,pageCount-1),visible=rows.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE);
 const visibleRefs=visible.flatMap(r=>r.refs).map(r=>`${r.network}:${r.id}`).join(',');
 useEffect(()=>{
  if(calendar||!visibleRefs)return;
  for(const n of allowedTargets){
   const ids=visibleRefs.split(',').filter(k=>k.startsWith(`${n}:`)&&metricsDue(n,live.get(k)?.timestamp,requested.current.get(k),Date.now())).map(k=>k.slice(n.length+1));
   if(!ids.length)continue;
   ids.forEach(id=>requested.current.set(`${n}:${id}`,Date.now()));
   void fetch(`${base}&network=${n}&ids=${ids.map(encodeURIComponent).join(',')}`,{cache:'no-store'}).then(async r=>{const v=await r.json();if(!r.ok)throw Error(v.error);return {metrics:v.metrics as Record<string,ContentMetrics>,missing:(v.missingPermissions??[]) as string[]};})
    .then(({metrics:m,missing})=>{setMissingPerms(s=>({...s,[n]:missing}));setMetrics(s=>({...s,...Object.fromEntries(Object.entries(m).filter(([id,v])=>!(v as {unavailable?:boolean}).unavailable||!s[`${n}:${id}`]).map(([id,v])=>[`${n}:${id}`,v]))}));})
    .catch(()=>setMetrics(s=>({...Object.fromEntries(ids.map(id=>[`${n}:${id}`,{views:null,reach:null,interactions:null,unavailable:true}])),...s})));
  }
 // eslint-disable-next-line react-hooks/exhaustive-deps -- live only tells the date of each post
 },[visibleRefs,base,calendar,allowedTargets,beat]);
 const perNetwork=(row:Row,key:MetricKey):{network:InboxNetwork;value:number|null}[]=>row.refs.map(r=>({network:r.network,value:metrics[`${r.network}:${r.id}`]?.[key]??(key==='comments'?row.group.find(p=>p.network===r.network&&p.id===r.id)?.commentsCount??null:null)}));
 const metricOf=(row:Row,key:MetricKey)=>(key==='reach'||key==='interactions')&&row.networks.length>1?null:sumOf(perNetwork(row,key).map(p=>p.value));
 const metricPending=(row:Row)=>row.refs.some(r=>!metrics[`${r.network}:${r.id}`]);
 const missingList=[...new Set(Object.values(missingPerms).flat())] as string[];
 const shownColumns=metricColumns.filter(c=>columns.includes(c.key));
 const gridStyle={'--content-cols':`minmax(16rem,1fr) 8rem 6.5rem ${shownColumns.map(()=>'5.75rem').join(' ')} 2.5rem`} as CSSProperties;
 const filtersActive=Boolean(search||network||kind);
 const resetPage=<T,>(set:(v:T)=>void)=>(v:T)=>{set(v);setPage(0);};
 const scheduled=posts.filter(p=>p.scheduled_for&&p.state!=='draft'&&p.state!=='cancelled'&&matching(`${p.draft.title} ${p.draft.caption}`,shapeOf(p,'video',p.scheduled_for)));
 const agenda=day?scheduled.filter(p=>localDay(new Date(p.scheduled_for!))===day):scheduled.filter(p=>{const d=new Date(p.scheduled_for!);return d.getMonth()===month.getMonth()&&d.getFullYear()===month.getFullYear();});
 const loadingRemote=!calendar&&allowedTargets.some(n=>!remote[n]||loading[n]);
 /** Publications of this content that went to WhatsApp: its own and the ones taken from it. */
 const whatsappPosts=(row:Row)=>{const origin=republishable(row)?.origin.map(contentReferenceKey)??[];return posts.filter(p=>(p.id===row.post?.id||p.id===row.sourcePost?.id||(p.draft.origin??[]).some(o=>origin.includes(contentReferenceKey(o))))&&deliveries.some(d=>d.post_id===p.id&&isWhatsapp(d.target)&&d.status==='published')).map(p=>p.id);};
 const open=(row:Row)=>{if(row.post&&(!row.post.legacy&&row.post.draft.targets.every(isWhatsapp)||row.status!=='Publicada'&&row.status!=='Publicação parcial'))return onOpen(row.post);setExternalKey(row.key);setExternal(row.post?row.networks.map(network=>{const d=deliveries.find(d=>d.post_id===row.post!.id&&d.target===network);const file=media.find(m=>m.id===(row.post!.draft.mediaIds?.[network]??row.post!.draft.mediaId)),copy=d?.provider_id?live.get(`${network}:${d.provider_id}`):undefined,files=row.post!.legacy?.media.map(m=>({...m,thumbnail:null}))??(file?[{type:'video' as const,url:file.url,thumbnail:null}]:[]);const shown=withLiveCopy({permalink:d?.result_url??null,commentsCount:null,media:files},copy);return {network,id:d?.provider_id??null,status:d?.status??'draft',caption:row.post!.draft.captions[network]??row.post!.draft.caption,media:shown.media,permalink:shown.permalink,timestamp:row.date};}):row.group.filter(p=>!p.removed||row.status==='Fora da rede').map(p=>({...p,status:'published'})));};
 return <div className="overflow-clip rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
    {!calendar&&groupMessage&&<p role="status" className="border-b bg-blue-50 p-3 text-sm">{groupMessage}</p>}
  {!calendar&&<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 px-3 py-2 sm:px-4"><SocialSyncBar sync={sync} names={names}/>{canManage&&<div className="flex flex-wrap gap-2">{republish&&<button className={secondary} title="Marque vários conteúdos para publicar nas redes onde cada um falta" aria-pressed={picking} disabled={groupBusy} onClick={()=>{setPicking(!picking);setPicked([]);setGrouping(false);setEditing(null);setChosen([]);setGroupMessage('');if(!picking){setTab('published');setPage(0);}}}><ListChecks size={15}/>{picking?'Cancelar seleção':'Selecionar vários'}</button>}<button className={secondary} title="Junte o mesmo conteúdo de várias redes para comparar os resultados" aria-pressed={grouping} disabled={groupBusy} onClick={()=>{setPicking(false);setPicked([]);setGrouping(!grouping);setEditing(null);setChosen([]);setGroupMessage('');if(!grouping){setTab('published');setPage(0);}}}><Group size={15}/>{grouping?'Cancelar':'Agrupar'}</button></div>}</div>}
  {!calendar&&picking&&<p role="status" className="border-b border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900 sm:px-4">Marque os conteúdos e clique em Escolher as redes. Cada um vai só para as redes onde ainda falta.</p>}
  {!calendar&&grouping&&<div className="sticky top-0 z-20 space-y-2 border-b border-blue-200 bg-blue-50 px-3 py-2 shadow-sm sm:px-4" style={{backgroundColor:'#eff6ff'}}><p className="text-xs font-medium text-blue-900" role="status">{editing?`Editando grupo de ${editing.members.length} redes · `:''}{chosen.length} {chosen.length===1?'publicação selecionada':'publicações selecionadas'} · marque o mesmo conteúdo em duas ou mais redes, uma publicação por rede.</p>{chosen.length>0&&<div className="flex flex-wrap gap-2">{chosen.map(p=><button key={contentReferenceKey(p as ContentReference)} disabled={groupBusy} className="inline-flex max-w-full items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-2 text-xs text-blue-900" onClick={()=>toggleGroup(p)} aria-label={`Remover ${names[p.network]} da seleção`}><SocialBrandMark brand={p.network} size={14}/><span className="max-w-48 truncate">{p.title||p.caption||names[p.network]}</span><X size={14}/></button>)}</div>}</div>}
  {!calendar&&<nav aria-label="Estado das publicações" className="flex flex-wrap gap-x-1 border-b border-slate-200 px-2 sm:px-3">{[...contentTabs,...(tab==='removed'||[...live.values()].some(p=>p.removed)?[{key:'removed' as const,label:'Fora da rede'}]:[])].map(t=>{const [Icon,color]=tabIcons[t.key];return <button key={t.key} type="button" aria-current={tab===t.key?'page':undefined} onClick={()=>{setTab(t.key);setPage(0);}} className={`ch-tight inline-flex min-h-9 shrink-0 items-center gap-1.5 border-b-2 px-2 py-2 sm:px-2.5 text-[13px] font-medium ${tab===t.key?'border-blue-600 text-blue-700':'border-transparent text-slate-600 hover:bg-slate-50'}`}><Icon size={15} strokeWidth={2.25} aria-hidden style={{color}}/>{t.label}</button>})}</nav>}
  <div className={`grid gap-2 p-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:px-4 ${calendar?"grid-cols-1":"grid-cols-3"}`}>
   {!calendar&&<label className="min-w-0 "><select aria-label="Tipo" className={select} value={kind} onChange={e=>resetPage(setKind)(e.target.value)}><option value="">Tipos</option>{(Object.keys(contentKindLabels) as ContentKind[]).map(k=><Fragment key={k}><option value={k}>{contentKindLabels[k]}</option>{k==='video'&&<><option value="video:short">Curto: até 3 min</option><option value="video:long">Longo: mais de 3 min</option></>}</Fragment>)}</select></label>}
   <label className="min-w-0 "><select aria-label="Rede" className={select} value={network} onChange={e=>resetPage(setNetwork)(e.target.value)}><option value="">Redes</option>{allowedTargets.map(n=><Fragment key={n}><option value={n}>{names[n]}</option>{n==='youtube'&&(Object.keys(youtubeSections) as YoutubeSection[]).map(s=><option key={s} value={`youtube:${s}`}>{s==='short'?'Shorts':'Vídeos'} do YouTube</option>)}</Fragment>)}</select></label>
   <label className={`relative order-first min-w-0 sm:order-none sm:flex-1 sm:basis-56 ${calendar?"":"col-span-3"}`}><span className="sr-only">Buscar publicação</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="ch-field w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm" placeholder="Pesquisar título ou legenda" value={search} onChange={e=>resetPage(setSearch)(e.target.value)}/></label>
   {!calendar&&<label className="min-w-0 "><select aria-label="Período" className={select} value={period} onChange={e=>resetPage(setPeriod)(e.target.value)}>{periods.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></label>}
  </div>
  {calendar?<>
   <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-200 px-4 py-3"><h2 className="flex items-center gap-2 text-lg font-semibold capitalize"><CalendarDays size={20}/>{month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</h2><div className="flex gap-2"><button className={secondary} aria-label="Mês anterior" onClick={()=>{setMonth(new Date(month.getFullYear(),month.getMonth()-1,1));setDay(null);}}><ChevronLeft size={18}/></button><button className={secondary} onClick={()=>{setMonth(new Date());setDay(null);}}>Hoje</button><button className={secondary} aria-label="Próximo mês" onClick={()=>{setMonth(new Date(month.getFullYear(),month.getMonth()+1,1));setDay(null);}}><ChevronRight size={18}/></button></div></div>
   <p className="px-4 py-2 text-xs text-slate-500">Horários no fuso {Intl.DateTimeFormat().resolvedOptions().timeZone}. Selecione um dia para ver a agenda.</p>
   <div className="grid grid-cols-7">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=><div key={d} className="border-b border-slate-200 py-2 text-center text-xs font-semibold text-slate-500">{d}</div>)}{monthDays(month).map(d=>{const key=localDay(d),events=scheduled.filter(p=>localDay(new Date(p.scheduled_for!))===key);return <button key={key} aria-label={`${d.toLocaleDateString('pt-BR')}, ${events.length} publicações`} aria-pressed={day===key} onClick={()=>setDay(day===key?null:key)} className={`min-h-20 min-w-0 border-b border-r border-slate-100 p-1 text-left align-top sm:min-h-28 sm:p-2 ${day===key?'bg-blue-50 ring-1 ring-inset ring-blue-400':d.getMonth()!==month.getMonth()?'bg-slate-50 text-slate-400':'hover:bg-slate-50'}`}><span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${key===localDay(new Date())?'bg-blue-600 font-bold text-white':''}`}>{d.getDate()}</span>{events.slice(0,2).map(p=><span key={p.id} className="mt-1 block truncate rounded bg-blue-100 px-1 py-1 text-[10px] text-blue-900 sm:text-xs"><span className="hidden sm:inline">{new Date(p.scheduled_for!).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})} · </span>{p.draft.title}</span>)}{events.length>2&&<span className="text-[10px] text-blue-700">+{events.length-2}</span>}</button>;})}</div>
   <div className="p-4"><h3 className="mb-3 font-semibold">{day?`Agenda de ${day.split('-').reverse().join('/')}`:'Agenda do mês'}</h3>{!agenda.length&&<p className="py-5 text-sm text-slate-500">Nenhuma publicação agendada neste período.</p>}{agenda.sort((a,b)=>Date.parse(a.scheduled_for!)-Date.parse(b.scheduled_for!)).map(p=><button key={p.id} className="mb-2 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-left text-sm hover:bg-slate-50" onClick={()=>onOpen(p)}><span><strong>{p.draft.title}</strong><span className="mt-1 block text-xs text-slate-500">{new Date(p.scheduled_for!).toLocaleString('pt-BR')}</span></span><span className="flex flex-wrap gap-1">{p.draft.targets.map(t=><SocialNetworkBadge target={t} key={t}/>)}</span><span>{contentStatus(p,deliveries.filter(d=>d.post_id===p.id),now)}</span></button>)}</div>
  </>:<>
   {tab==='published'&&missingList.length>0&&<div role="status" className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
    <p><strong>Algumas estatísticas exigem autorização adicional.</strong> Os dados já disponíveis continuam visíveis.</p>
    <p className="mt-1">{shell==='admin'?'Verifique as permissões aprovadas de cada aplicativo antes de solicitar uma nova autorização.':'O suporte está disponível para conferir as permissões da sua conexão.'} <Link className="underline" href={shell==='admin'?'/admin/redes-sociais/contas':'/dashboard/redes-sociais/contas'}>Contas conectadas</Link></p>
   </div>}
   <div className="hidden items-center gap-4 border-y border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 lg:grid lg:[grid-template-columns:var(--content-cols)]" style={gridStyle}><span>Conteúdo</span><span>Data</span><span>Estado</span>{shownColumns.map(c=><span key={c.key} title={c.hint} className="cursor-help text-right">{c.label}</span>)}<span className="flex justify-end"><ColumnPicker columns={columns} onChange={setColumns}/></span></div>
   {visible.map(row=>{const onAir=airing(row),date=new Date(row.date),item=republishable(row),free=item?elsewhere(item,row).free:[],taken=picking&&picked.some(p=>p.key===row.key),editable=canManage&&Boolean(row.groupId)&&!editing,eligible=canManage&&!row.post&&!row.groupId&&row.group.length===1&&Boolean(row.group[0].accountId),selected=eligible&&chosen.some(p=>contentReferenceKey(p as ContentReference)===contentReferenceKey(row.group[0] as ContentReference));return <article key={row.key} style={gridStyle} data-selected={selected||taken||undefined} className={`grid min-w-0 grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-3 gap-y-1 border-b px-3 py-2.5 sm:px-4 lg:gap-4 lg:[grid-template-columns:var(--content-cols)] ${row.groupId&&row.groupId===highlightedGroup?'border-emerald-300 bg-emerald-50 ring-2 ring-inset ring-emerald-400':selected||taken?'border-blue-200 bg-blue-50 ring-2 ring-inset ring-blue-500':'border-slate-100 hover:bg-slate-50/60'}`}>
    <div className="min-w-0"><div className="flex min-w-0 items-center gap-3">{picking&&<input type="checkbox" aria-label={`Levar a outras redes: ${row.title}`} title={item?undefined:'Este conteúdo já está em todas as redes, ainda não foi publicado ou não tem foto nem vídeo.'} checked={taken} disabled={!item} onChange={()=>item&&togglePick(item)} className="h-5 w-5 shrink-0 accent-blue-600 disabled:opacity-30"/>}{grouping&&<input type="checkbox" aria-label={row.groupId?`Adicionar ao grupo: ${row.title}`:`Selecionar ${names[row.networks[0]]}: ${row.title}`} checked={Boolean(selected)} disabled={(!eligible&&!editable)||groupBusy} onChange={()=>editable?startEdit(row):toggleGroup(row.group[0])} className="h-5 w-5 shrink-0 accent-blue-600 disabled:opacity-30"/>}<button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={()=>picking&&item?togglePick(item):grouping&&editable&&!groupBusy?startEdit(row):grouping&&eligible&&!groupBusy?toggleGroup(row.group[0]):open(row)}>
     <span className="relative h-14 w-14 shrink-0"><span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400"><RowCover key={`${row.thumb}|${row.video}`} thumb={row.thumb} video={row.video}/></span>{row.networks.length<=3&&<span className="absolute -bottom-1.5 -right-1.5 flex gap-0.5 rounded-md bg-white p-0.5 shadow-sm">{row.networks.map(n=><SocialBrandMark key={n} brand={n} size={14}/>)}</span>}</span>
     <span className="min-w-0 flex-1"><span className="line-clamp-2 break-words text-sm font-medium text-slate-900">{row.title}</span><span className="mt-1 block truncate text-xs text-slate-500">{contentKindLabels[row.kind]}{row.kind==='carousel'?` com ${row.files} mídias`:''}{row.duration?` ${lengthLabel(row.duration)}`:''} · {row.networks.length>1?`Publicação cruzada · ${row.networks.length} redes`:row.section?youtubeSections[row.section]:names[row.networks[0]]??'—'}{row.post&&!row.post.legacy?' · Criada na ConnectyHub':''}</span>{row.networks.length>3&&<span className="mt-1 flex flex-wrap items-center gap-1">{row.networks.map(n=><span key={n} title={n==='youtube'&&row.section?youtubeSections[row.section]:names[n]} className="inline-flex"><SocialBrandMark brand={n} size={14}/></span>)}</span>}{row.gone.length>0&&<span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500" title="Foi apagada ou ocultada nesta rede. O registro continua guardado.">Apagada em {row.gone.map(n=><span key={n} title={names[n]} className="inline-flex opacity-60"><SocialBrandMark brand={n} size={14}/><span className="sr-only">{names[n]}</span></span>)}</span>}{riderLines.map(([state,text])=>{const list=(riders.get(row.key)??[]).filter(r=>r.state===state&&!(state==='published'&&isMoment(r.target)));return list.length>0&&<span key={state} role={state==='publishing'?'status':undefined} className={`mt-1 flex flex-wrap items-center gap-1 text-xs font-medium ${state==='publishing'?'text-blue-700':state==='scheduled'?'text-orange-700':'text-emerald-700'}`}>{state==='publishing'&&<LoaderCircle size={13} className="animate-spin"/>}{text}{list.map(r=><span key={r.postId+r.target} title={names[r.target]} className="inline-flex"><SocialBrandMark brand={r.target} size={14}/><span className="sr-only">{names[r.target]}</span></span>)}{state==='scheduled'&&list.some(r=>r.at)&&<span>{new Set(list.map(r=>r.at)).size>1?'a partir de ':''}{shortMoment(list.map(r=>r.at!).filter(Boolean).sort()[0])}</span>}</span>;})}{onAir.length>0&&<OnAir list={onAir} now={aired.at}/>}{free.length>0&&<span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">Falta em{free.map(t=><span key={t} title={names[t]} className="inline-flex"><SocialBrandMark brand={t} size={14}/><span className="sr-only">{names[t]}</span></span>)}</span>}<span className="mt-0.5 block text-xs text-slate-500 lg:hidden">{date.toLocaleDateString('pt-BR')} {date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})} · {row.status}{metricOf(row,'views')!==null?` · ${fmt.format(metricOf(row,'views')!)} visualizações`:''}{metricOf(row,'comments')?` · ${fmt.format(metricOf(row,'comments')!)} ${metricOf(row,'comments')===1?'comentário':'comentários'}`:''}</span></span>
    </button>{selected&&<CheckCircle2 size={19} className="shrink-0 text-blue-600" aria-label="Selecionado"/>}{row.groupId&&<span className="rounded-full bg-blue-100 px-2 py-1 text-[10px] font-semibold text-blue-800">{row.groupId===highlightedGroup?'Grupo salvo':'Agrupado'}</span>}</div>{row.missing?.length?<p className="mt-1 text-xs text-amber-800">Aguardando leitura: {row.missing.map(m=>names[m.network]).join(', ')}</p>:null}{canManage&&row.groupId&&<button type="button" disabled={groupBusy||Boolean(editing)} onClick={()=>startEdit(row)} className="ch-tight mt-1 inline-flex min-h-6 items-center gap-1 text-xs font-medium text-blue-700 hover:underline disabled:opacity-50"><Plus size={13}/>Adicionar conteúdo</button>}</div>
    <span className="hidden text-xs leading-5 text-slate-600 lg:block">{date.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'})}<br/>{date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>
    <span className="hidden text-sm font-medium text-slate-700 lg:block" title={row.status==='Fora da rede'?'Foi apagada ou ocultada na rede. O registro continua guardado aqui.':undefined}>{row.status}{busyRow(row)>0&&<span className="block text-xs text-blue-700">e publicando</span>}</span>
    {shownColumns.map(c=>{const v=metricOf(row,c.key),parts=perNetwork(row,c.key);return <span key={c.key} className="hidden text-right tabular-nums lg:block" title={v===null&&!metricPending(row)&&c.key!=='comments'?'A rede não informou esta métrica para este conteúdo (permissão, tipo de mídia ou dado ainda em processamento).':undefined}>
     <span className="block text-sm font-medium text-slate-800">{(c.key==='reach'||c.key==='interactions')&&row.networks.length>1?'Por rede':v!==null?fmt.format(v):metricPending(row)&&c.key!=='comments'?'…':'—'}</span>{v!==null&&perNetwork(row,c.key).filter(p=>p.value!==null).length<row.networks.length&&<span className="text-[10px] text-amber-700">Parcial</span>}
     {parts.length>1&&<span className="mt-0.5 flex flex-col items-end gap-0.5">{parts.map(p=><span key={p.network} className="inline-flex items-center gap-1 text-[11px] text-slate-500"><SocialBrandMark brand={p.network} size={11}/>{p.value!==null?fmt.format(p.value):'—'}</span>)}</span>}
    </span>;})}
    <RowMenu row={row} shell={shell} onRoutine={onRoutine&&row.title&&row.post?.state!=='draft'?()=>onRoutine(row.title,routinePost(row)):undefined} onRepublish={item&&!picking&&!grouping?()=>setPublishing([item]):undefined} onDeleteDraft={canManage&&onDeleteDraft&&row.post?.state==='draft'?()=>onDeleteDraft(row.post!):undefined} onOpen={()=>open(row)} onManage={row.post||row.sourcePost?()=>onOpen((row.post??row.sourcePost)!):undefined} onEdit={canManage&&!editing&&!groupBusy&&row.groupId?()=>startEdit(row):undefined} onGroup={canManage&&!groupBusy&&!row.post&&!row.groupId&&row.group.length===1&&row.group[0].accountId?()=>toggleGroup(row.group[0]):undefined} selected={chosen.some(p=>p.id===row.group[0]?.id&&p.network===row.group[0]?.network)} onUngroup={canManage&&!groupBusy&&row.groupId?()=>void changeGroup('ungroup',row.groupId):undefined}/>
   </article>;})}
   {!rows.length&&<div className="px-6 py-14 text-center"><Film size={32} className="mx-auto mb-3 text-slate-300"/><h3 className="font-semibold">{loadingRemote&&tab==='published'?'Consultando publicações…':'Nenhuma publicação nesta seleção'}</h3><p className="mt-2 text-sm text-slate-500">{filtersActive?'Altere os filtros ou o período para ver outros conteúdos.':'Crie seu conteúdo e escolha em quais redes publicar.'}</p>{canManage&&!filtersActive&&!(loadingRemote&&tab==='published')&&<button className={`${secondary} mt-4`} onClick={onCreate}>Criar publicação</button>}</div>}
   <footer className="space-y-2 bg-slate-50 px-4 py-3 text-xs text-slate-500">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <p>{rows.length?`${current*PAGE_SIZE+1}–${Math.min(rows.length,(current+1)*PAGE_SIZE)} de ${rows.length} conteúdos`:'0 conteúdos'}{loadingRemote&&tab==='published'?' · consultando os perfis…':''}</p>
     {pageCount>1&&<div className="flex items-center gap-2"><button className={secondary} disabled={current===0} onClick={()=>setPage(current-1)} aria-label="Página anterior"><ChevronLeft size={16}/></button><span>Página {current+1} de {pageCount}</span><button className={secondary} disabled={current>=pageCount-1} onClick={()=>setPage(current+1)} aria-label="Próxima página"><ChevronRight size={16}/></button></div>}
    </div>
    <p>Conteúdos criados aqui são agrupados pelas entregas. Para unir publicações externas, clique em “Agrupar” acima e marque as caixas. Um grupo salvo fica sempre em uma linha; a rede que ainda não foi lida aparece como “Aguardando leitura”.</p>
    {allowedTargets.map(n=><div key={n}>{remote[n]?.error&&<p>{names[n]}: {remote[n]?.error} <Link className="underline" href={shell==='admin'?'/admin/redes-sociais/contas':'/dashboard/redes-sociais/contas'}>Ver conexão</Link></p>}{tab==='published'&&remote[n]?.after&&!loading[n]&&!kept(n)&&(periodDays===null||remote[n]!.pages>=AUTO_PAGES)&&<button className={`${secondary} mt-1`} onClick={()=>void more(n)}>Carregar publicações mais antigas do {names[n]}</button>}</div>)}
   </footer>
  </>}
  {!calendar&&picking&&<div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 border-t border-blue-200 px-3 py-2 shadow-lg sm:px-4" style={{backgroundColor:'#fff'}}><strong className="text-sm text-blue-900">{picked.length} {picked.length===1?'conteúdo escolhido':'conteúdos escolhidos'}</strong><div className="flex gap-2"><button className={secondary} disabled={!picked.length} onClick={()=>setPicked([])}>Limpar</button><button className="ch-mini ch-mini-primary" style={{color:'#FFFFFF'}} disabled={!picked.length} onClick={()=>setPublishing(picked)}>Escolher as redes</button></div></div>}
  {publishing&&republish&&<SocialRepublishDialog items={publishing} companyId={companyId} shell={shell} networks={[...publishTargets.filter(t=>!canRepeat(t)),...moments].filter(isRepublishTarget)} whatsapp={republish.whatsapp} accounts={republish.accounts} facebookVideo={republish.facebookVideo} uploads={republish.uploads} onDone={republish.onDone} onClose={()=>{setPublishing(null);setPicking(false);setPicked([]);}}/>}
  {!calendar&&grouping&&<div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 border-t border-blue-200 px-3 py-2 shadow-lg sm:px-4" style={{backgroundColor:'#fff'}}><strong className="text-sm text-blue-900">{chosen.length} selecionadas</strong><div className="flex gap-2"><button className={secondary} disabled={groupBusy||!chosen.length} onClick={()=>setChosen([])}>Limpar</button><button className="ch-mini ch-mini-primary" disabled={chosen.length<2||groupBusy} onClick={()=>{setGroupMessage('');setConfirmGroup(true);}}>{editing?'Salvar alterações':'Agrupar conteúdo'} ({chosen.length})</button></div></div>}
  <Dialog.Root open={confirmGroup} onOpenChange={setConfirmGroup}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50"/><Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white p-4 text-slate-900 shadow-2xl sm:p-5"><Dialog.Title className="text-lg font-semibold">Confirmar o mesmo conteúdo</Dialog.Title><Dialog.Description className="mt-1 text-sm text-slate-600">Confira se estas publicações representam o mesmo conteúdo. O agrupamento reúne as métricas na ConnectyHub e pode ser desfeito; os posts nas redes permanecem intactos.</Dialog.Description><ul className="my-3 min-h-0 flex-1 space-y-2 overflow-y-auto">{chosen.map(p=>{const cover=coverOf(p.media);return <li key={p.network} className="flex items-start gap-3 rounded-lg border border-slate-200 p-2.5"><span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">{cover?<img src={cover} alt="" className="h-full w-full object-cover"/>:<Film size={18}/>}</span><div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm"><SocialBrandMark brand={p.network} size={18}/><strong>{names[p.network]}</strong><span className="text-xs text-slate-500">{new Date(p.timestamp).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</span></p><p className="mt-1 line-clamp-2 break-words text-sm text-slate-700">{p.title||p.caption||'Publicação sem legenda'}</p></div></li>;})}</ul>{groupMessage&&<p role="status" className="mb-3 text-sm">{groupMessage}</p>}<div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3"><Dialog.Close className={secondary} disabled={groupBusy}>Cancelar</Dialog.Close><button className="ch-mini ch-mini-primary" disabled={groupBusy} onClick={()=>void changeGroup(editing?'edit':'group',editing?.id)}>{groupBusy?'Salvando…':editing?'Salvar alterações':'Confirmar agrupamento'}</button></div></Dialog.Content></Dialog.Portal></Dialog.Root>
  <Dialog.Root open={Boolean(external)} onOpenChange={value=>{if(!value)setExternal(null);}}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50"/><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[94dvh] w-[calc(100%-1rem)] max-w-6xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 shadow-2xl sm:p-6"><Dialog.Title className="pr-10 text-lg font-semibold">Desempenho da publicação</Dialog.Title><Dialog.Description className="mt-1 whitespace-normal text-sm text-slate-500">Resultados totais disponíveis e detalhes de cada rede.</Dialog.Description><Dialog.Close aria-label="Fechar detalhes" className="absolute right-4 top-4 rounded-lg p-2 hover:bg-slate-100"><X size={20}/></Dialog.Close>{republish&&canManage&&externalKey&&(()=>{const row=rows.find(r=>r.key===externalKey);if(!row)return null;const item=republishable(row),{free,note}=elsewhere(item,row),coming=item?comingFrom(item.origin,item.published,posts,deliveries,now).filter(c=>!paused(c.target)):[];
   return <>{(l=>l.length>0&&<AirDetails list={l} now={aired.at}/>)(airing(row))}{coming.length>0&&<section className="mt-4 rounded-xl border border-slate-200 p-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><CalendarClock size={17} className="text-orange-600"/>A caminho das outras redes</h3><ul className="mt-2 divide-y divide-slate-100">{coming.map(c=><li key={c.post.id+c.target} className="flex items-center gap-2 py-2 text-sm sm:gap-3"><span className="inline-flex w-24 shrink-0 items-center gap-2 font-medium sm:w-28"><SocialBrandMark brand={c.target} size={18}/>{names[c.target]}</span><span className={`min-w-0 flex-1 ${c.state==='failed'?'text-red-800':c.state==='uncertain'?'text-amber-800':c.state==='publishing'?'text-blue-700':c.state==='scheduled'?'text-orange-700':'text-slate-600'}`}>{c.state==='publishing'&&<LoaderCircle size={14} className="mr-1.5 inline animate-spin"/>}{comingText(c)}</span><button type="button" className={secondary} onClick={()=>{setExternal(null);onOpen(c.post);}}>Abrir</button></li>)}</ul></section>}
   {(free.length>0||!coming.length||Boolean(item&&moments.length))&&<div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">{item&&free.length?<><p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">Ainda falta em {free.map(t=><span key={t} className="inline-flex items-center gap-1"><SocialBrandMark brand={t} size={16}/>{names[t]}</span>)}</p><button type="button" className="ch-mini ch-mini-primary" style={{color:'#FFFFFF'}} onClick={()=>{setExternal(null);setPublishing([item]);}}><Send size={15}/>{free.length===1?`Publicar no ${placeName(free[0])}`:`Publicar nas ${free.length} redes que faltam`}</button></>:<><p className="text-sm text-slate-700">{note}</p>{item&&moments.length>0&&<button type="button" className="ch-mini ch-mini-primary" style={{color:'#FFFFFF'}} onClick={()=>{setExternal(null);setPublishing([item]);}}><Send size={15}/>{wa?.instances.length?'Levar a grupos, Stories e Status':'Levar aos Stories'}</button>}</>}</div>}</>;})()}
  {external&&(()=>{const row=rows.find(r=>r.key===externalKey),ids=row?whatsappPosts(row):[];return ids.length>0&&<WhatsappResults companyId={companyId} shell={shell} ids={ids}/>;})()}
  {external&&<SocialPostInsights companyId={companyId} shell={shell} destinations={external}/>}</Dialog.Content></Dialog.Portal></Dialog.Root>
 </div>;
}
const left=(until:string,now:number)=>{const m=Math.max(1,Math.round((Date.parse(until)-now)/60000));return m>=60?`${Math.floor(m/60)} h`:`${m} min`;};
const seenText=(views:number|null,few:boolean)=>views!==null?`${fmt.format(views)} ${views===1?'visualização':'visualizações'}`:few?'menos de 5 pessoas até agora':'contando';
/** The same, inside the publication, part by part. */
function AirDetails({list,now}:{list:LiveMoment[];now:number}){
 return <section className="mt-4 rounded-xl border border-emerald-200 p-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden/>No ar agora</h3><ul className="mt-1 divide-y divide-slate-100">{list.map(m=><li key={m.target} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"><span className="inline-flex items-center gap-2 font-medium sm:w-48"><SocialBrandMark brand={m.target} size={18}/>{storyNames[m.target]}</span><span className="text-slate-700">{seenText(m.views,m.few)}</span>{m.each.length>1&&m.each.some(p=>p.views!==null)&&<span className="flex flex-wrap gap-1">{m.each.map(p=><span key={p.part} title={`Parte ${p.part}: ${seenText(p.views,p.few)}`} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs tabular-nums text-slate-700">Parte {p.part}: <b>{p.views!==null?fmt.format(p.views):p.few?'<5':'…'}</b></span>)}</span>}<span className="ml-auto text-xs text-slate-500">sai em {left(m.until,now)}</span></li>)}</ul></section>;
}
/** The Stories and the Status of this publication that anyone can open right now. */
function OnAir({list,now}:{list:LiveMoment[];now:number}){
 return <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs"><span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden/>No ar</span>{list.map(m=>{const seen=seenText(m.views,m.few);
  return <span key={m.target} title={`${storyNames[m.target]}: ${m.parts>1?`${m.parts} partes, `:''}${seen}. Sai do ar em ${left(m.until,now)}.`} className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 tabular-nums text-emerald-900"><SocialBrandMark brand={m.target} size={14}/><span className="sr-only">{storyNames[m.target]}</span>{m.views!==null?<><Eye size={12} aria-hidden/>{fmt.format(m.views)}</>:m.few?'<5':'…'}<span className="sr-only">{seen}</span></span>;})}<span className="text-slate-500">sai em {left(list.map(m=>m.until).sort()[0],now)}</span></span>;
}
/** Covers saved some days ago may have expired at the network; a video without a cover shows its first scene. */
function RowCover({thumb,video}:{thumb:string|null;video:string|null}){
 const [failed,setFailed]=useState(0),sources=[thumb&&{image:thumb},video&&{video}].filter(s=>!!s) as {image?:string;video?:string}[],source=sources[failed],next=()=>setFailed(f=>f+1);
 return source?.image?<img src={source.image} alt="" loading="lazy" onError={next} className="h-full w-full object-cover"/>:source?.video?<video src={`${source.video}#t=0.1`} preload="metadata" muted playsInline onError={next} className="h-full w-full object-cover"/>:<Film size={20}/>;
}
function RowMenu({row,shell,onOpen,onManage,onGroup,onUngroup,onEdit,onRepublish,onDeleteDraft,onRoutine,selected}:{onRoutine?:()=>void;onRepublish?:()=>void;onDeleteDraft?:()=>void;row:Row;shell:SocialShell;onOpen:()=>void;onManage?:()=>void;onGroup?:()=>void;onUngroup?:()=>void;onEdit?:()=>void;selected?:boolean}){
 return <DropdownMenu modal={false}><DropdownMenuTrigger asChild><button type="button" aria-label={`Ações de ${row.title.slice(0,40)}`} className="ch-mini ch-mini-icon ml-auto"><MoreHorizontal size={16}/></button></DropdownMenuTrigger>
  <DropdownMenuContent align="end" className="min-w-60 ring-slate-200 [&_[role=menuitem]]:focus:bg-slate-100 [&_[role=menuitem]]:focus:text-slate-900" style={{backgroundColor:'#FFFFFF',color:'#0F172A'}}>
   <DropdownMenuItem onSelect={onOpen}>{row.post?.state==='draft'&&!row.post.legacy?'Editar rascunho':row.post?.legacy?'Gerenciar':'Ver detalhes'}</DropdownMenuItem>
   {onRepublish&&<DropdownMenuItem onSelect={onRepublish}><Send size={15}/>Levar a outras redes e grupos</DropdownMenuItem>}
   {onRoutine&&<DropdownMenuItem onSelect={onRoutine}><Repeat size={15}/>Criar rotina com esta postagem</DropdownMenuItem>}
   {onDeleteDraft&&<DropdownMenuItem onSelect={onDeleteDraft} className="text-red-700"><Trash2 size={15}/>Excluir rascunho</DropdownMenuItem>}
   {onManage&&<DropdownMenuItem onSelect={onManage}>Gerenciar entregas</DropdownMenuItem>}
   {onGroup&&<DropdownMenuItem onSelect={onGroup}>{selected?'Remover da seleção':'Selecionar para agrupar'}</DropdownMenuItem>}
   {onEdit&&<DropdownMenuItem onSelect={onEdit}>Editar grupo / adicionar conteúdo</DropdownMenuItem>}
   {onUngroup&&<DropdownMenuItem onSelect={onUngroup}>Desfazer agrupamento</DropdownMenuItem>}
   {row.group.filter(p=>p.permalink&&!p.removed).map(p=><DropdownMenuItem key={`${p.network}:${p.id}`} asChild><a href={p.permalink ?? undefined} target="_blank" rel="noreferrer">Abrir no {names[p.network]}</a></DropdownMenuItem>)}
   {row.group.some(p=>p.network==='facebook'||p.network==='instagram')&&<DropdownMenuItem asChild><Link href={shell==='admin'?'/admin/operacao/automacoes#comentarios':'/dashboard/automacoes#comentarios'}>Comentários e automações</Link></DropdownMenuItem>}
  </DropdownMenuContent></DropdownMenu>;
}
function ColumnPicker({columns,onChange}:{columns:MetricKey[];onChange:(c:MetricKey[])=>void}){
 return <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label="Escolher colunas" className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"><Columns3 size={15}/></button></DropdownMenuTrigger>
  <DropdownMenuContent align="end" className="min-w-48 ring-slate-200" style={{backgroundColor:'#FFFFFF',color:'#0F172A'}}><DropdownMenuLabel>Colunas</DropdownMenuLabel>{metricColumns.map(c=><DropdownMenuCheckboxItem key={c.key} checked={columns.includes(c.key)} onSelect={e=>e.preventDefault()} onCheckedChange={on=>onChange(on?metricColumns.map(x=>x.key).filter(k=>k===c.key||columns.includes(k)):columns.filter(k=>k!==c.key))}>{c.label}</DropdownMenuCheckboxItem>)}</DropdownMenuContent></DropdownMenu>;
}
/** What a routine can repeat from this content: its text, its file in the library and what went along on WhatsApp. */
function routinePost(row:Row):RoutinePost{
 const draft=row.post?.draft,photo=row.post?.legacy?.media[0],text=(draft?draft.caption||draft.title:row.group.map(p=>p.caption).reduce((a,b)=>b.length>a.length?b:a,''))||row.title;
 return {text,...(photo?{mediaUrl:photo.url,mediaKind:photo.type}:draft?.mediaId?{mediaId:draft.mediaId}:{}),...routineExtra(draft?.whatsapp?.extra)};
}
