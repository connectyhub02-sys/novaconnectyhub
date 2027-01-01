'use client';
/* eslint-disable @next/next/no-img-element -- Meta thumbnails are short-lived CDN URLs. */
import {routineExtra,type RoutinePost} from '@/lib/whatsapp/routine-post-model';
import {Fragment,useCallback,useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import Link from 'next/link';
import {Dialog} from 'radix-ui';
import {Columns3,Film,ListChecks,MoreHorizontal,Search,X,Group,CheckCircle2,Send,Trash2,CalendarClock,CircleAlert,LayoutGrid,LoaderCircle,PencilLine,Eye,type LucideIcon,Repeat,Copy,EyeOff,Undo2} from 'lucide-react';
import {DropdownMenu,DropdownMenuCheckboxItem,DropdownMenuContent,DropdownMenuItem,DropdownMenuLabel,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import type {ContentMetrics} from '@/lib/meta/content-metrics';
import {plainError,wentWrong,contentKindLabels,contentMatches,contentStatus,contentTabs,inKindFilter,inNetworkFilter,inPeriod,lengthLabel,youtubeSection,youtubeSections,type YoutubeSection,remoteKind,withLiveCopy,type ContentKind,type ContentTab,type ContentPost,type ContentDelivery} from '@/lib/social/content-view';
import {type Target,type VideoCheck} from '@/lib/social/publishing-policy';
import {youtubeKind} from '@/lib/social/video-capabilities';
import {socialNetworkVisible,socialPath,type SocialShell} from '@/lib/social/policy';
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
import {findRepeats,type RepeatedPost,type Scattered} from '@/lib/social/content-repeats';
import {ListPager} from './social-list-pager';
import {SocialRemoveDialog} from './social-remove-dialog';
import {DuplicatedList,RepeatSections,ScatteredList,type RepeatSection} from './social-repeats-list';
import {SocialRepublishDialog,type RepublishItem} from './social-republish-dialog';
import {liveMoments,storyNames,type LiveMoment,type StoryRow} from '@/lib/social/stories-model';
import {isMoment,momentTargets} from '@/lib/social/video-parts';
import {contentLinks} from '@/lib/social/republish-invite';
import {isRepublishTarget,isReadableNetwork,isRepublishNetwork,placeName,maxRepublishItems,type RepublishAccount} from '@/lib/social/republish-plan';
const feedTargets: readonly Target[] = ['facebook','instagram','youtube','tiktok','threads','x','linkedin'];
const names:Record<Target,string>={threads:'Threads',x:'X',linkedin:'LinkedIn',facebook:'Facebook',facebook_story:'Facebook Stories',instagram:'Instagram',instagram_story:'Instagram Stories',youtube:'YouTube',tiktok:'TikTok',whatsapp_status:'WhatsApp Status',whatsapp_groups:'WhatsApp Grupos',whatsapp_channel:'Canal do WhatsApp'};
const tones:Record<Target,string>={threads:'bg-slate-100 text-slate-800',x:'bg-slate-100 text-slate-800',linkedin:'bg-blue-50 text-blue-700',facebook:'bg-blue-50 text-blue-700',facebook_story:'bg-blue-50 text-blue-700',instagram:'bg-fuchsia-50 text-fuchsia-700',instagram_story:'bg-fuchsia-50 text-fuchsia-700',youtube:'bg-red-50 text-red-700',tiktok:'bg-slate-100 text-slate-800',whatsapp_status:'bg-emerald-50 text-emerald-700',whatsapp_groups:'bg-emerald-50 text-emerald-700',whatsapp_channel:'bg-emerald-50 text-emerald-700'};
const secondary='ch-mini';
const select='ch-field block w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm sm:w-auto';
const PAGE_SIZE=10, AUTO_PAGES=8, JOIN_AT_ONCE=12;
const tabIcons:Record<ContentTab,[LucideIcon,string]>={all:[LayoutGrid,'#2563eb'],published:[CheckCircle2,'#16a34a'],processing:[LoaderCircle,'#0891b2'],scheduled:[CalendarClock,'#ea580c'],drafts:[PencilLine,'#7c3aed'],attention:[CircleAlert,'#e11d48'],removed:[Trash2,'#64748b'],repeated:[Copy,'#d97706'],hidden:[EyeOff,'#64748b']};
const periods:{value:string;label:string;days:number|null}[]=[{value:'7',label:'7 dias',days:7},{value:'30',label:'30 dias',days:30},{value:'90',label:'90 dias',days:90},{value:'365',label:'12 meses',days:365},{value:'all',label:'Tudo',days:null}];
type Props={companyId:string;shell:SocialShell;/** False while the publications made here are still coming: the list waits to appear whole. */ready?:boolean;posts:ContentPost[];deliveries:ContentDelivery[];media:{id:string;url:string;check?:VideoCheck|null}[];/** Photos of WhatsApp publications. */photos?:{id:string;url:string}[];onOpen:(post:ContentPost)=>void;onCreate:()=>void;canManage:boolean;allowedTargets?:readonly Target[];
 /** What publishing a content again needs; without it the option does not appear. */
 republish?:{accounts?:Partial<Record<Target,RepublishAccount>>;facebookVideo:boolean;uploads:boolean;whatsapp?:WhatsappPublishingOverview;onDone:()=>void};onDeleteDraft?:(post:ContentPost)=>void;/** Opens the automation page with this text ready. */onRoutine?:(title:string,post:RoutinePost)=>void};
type MetricRef={network:InboxNetwork;id:string};
type Row={key:string;groupId?:string;sourcePost?:ContentPost;date:string;title:string;networks:Target[];kind:ContentKind;duration:number|null;section:YoutubeSection|null;post:ContentPost|null;group:InboxPost[];refs:MetricRef[];files:number;thumb:string|null;video:string|null;comments:number|null;status:string;gone:Target[];missing?:ContentReference[];/** Places where it did not go out. */wrong?:Target[];note?:string};
type MetricKey='views'|'reach'|'interactions'|'comments';
const metricColumns:{key:MetricKey;label:string;hint:string}[]=[{key:'views',label:'Visualizações',hint:'Quantas vezes o conteúdo foi exibido ou reproduzido.'},{key:'reach',label:'Alcance',hint:'Contas alcançadas na rede. Não somamos pessoas entre plataformas.'},{key:'interactions',label:'Interações',hint:'Curtidas ou reações, comentários, compartilhamentos e salvamentos informados pela rede.'},{key:'comments',label:'Comentários',hint:'Comentários informados pela rede.'}];
const shortMoment=(v:string)=>new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(', ',' às ');
const comingText=(c:Coming)=>c.state==='scheduled'?`Agendada para ${new Date(c.at!).toLocaleString('pt-BR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}`:c.state==='publishing'?'Publicando agora':c.state==='draft'?'Em rascunho, ainda não enviada':c.state==='failed'?'Não saiu. Abra para ver o motivo':'A rede não confirmou. Confira lá antes de repetir';
const riderLines:[RiderState,string][]=[['publishing','Publicando em'],['scheduled','Agendada em'],['published','Publicada também em']];
const fmt=new Intl.NumberFormat('pt-BR');
const sumOf=(values:(number|null|undefined)[])=>{const ok=values.filter((v):v is number=>typeof v==='number');return ok.length?ok.reduce((a,b)=>a+b,0):null;};
export function SocialNetworkBadge({target}:{target:Target}) {return <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${tones[target]}`}>{names[target]}</span>;}
export function SocialContentBrowser({companyId,shell,ready=true,posts,deliveries:sentDeliveries,media,photos=[],onOpen,onCreate,canManage,allowedTargets:requestedTargets=feedTargets,republish,onDeleteDraft,onRoutine}:Props){
 const allowedTargets=useMemo(()=>requestedTargets.filter(socialNetworkVisible),[requestedTargets]);
 const [tab,setTab]=useState<ContentTab>(()=>typeof window!=='undefined'&&window.location.hash==='#agendado'?'scheduled':'all'),[search,setSearch]=useState(''),[network,setNetwork]=useState(''),[kind,setKind]=useState(''),[period,setPeriod]=useState('all'),[page,setPage]=useState(0);
 const [external,setExternal]=useState<InsightDestination[]|null>(null),[externalKey,setExternalKey]=useState<string|null>(null);
 const [remote,setRemote]=useState<Partial<Record<InboxNetwork,{posts:InboxPost[];after:string|null;pages:number;error?:string}>>>({});
 const [loading,setLoading]=useState<Partial<Record<InboxNetwork,boolean>>>({});
 const [now]=useState(()=>Date.now()),sync=useSocialSync(companyId,shell,true);
 // The same Reel has two numbers in Facebook: everything here speaks of it by the one of the list.
 const saved=sync.posts,aliases=useMemo(()=>facebookAliases([...saved,...(remote.facebook?.posts??[]) as typeof saved]),[saved,remote.facebook]);
 const deliveries=useMemo(()=>sentDeliveries.map(d=>d.target==='facebook'&&d.provider_id?{...d,provider_id:listedId(aliases,'facebook',d.account_id,d.provider_id)}:d),[sentDeliveries,aliases]);
 const [aired,setAired]=useState<{stories:StoryRow[];at:number}>({stories:[],at:now}),sentMoments=deliveries.filter(d=>isMoment(d.target)&&d.status==='published').length;
 // What is on the air is asked again now and then: the numbers grow and the stories leave.
 useEffect(()=>{
  const c=new AbortController();
  const ask=()=>void fetch(`/api/dashboard/social/stories?shell=${shell}&companyId=${encodeURIComponent(companyId)}`,{cache:'no-store',signal:c.signal}).then(async r=>{const b=r.ok?await r.json():null;if(!c.signal.aborted)setAired(v=>({stories:Array.isArray(b?.stories)?b.stories:v.stories,at:Date.now()}));}).catch(()=>{/* the next one may answer */});
  ask();const t=setInterval(ask,180000);return()=>{c.abort();clearInterval(t);};
 },[companyId,shell,sentMoments]);
 const airing=(row:Row)=>liveMoments({post:row.post,sourcePost:row.sourcePost,refs:refKeys(row)},posts,deliveries,aired.stories,aired.at);
 const [metrics,setMetrics]=useState<Record<string,ContentMetrics&{unavailable?:boolean}>>({}),[columns,setColumns]=useState<MetricKey[]>(['views','reach','interactions','comments']);
 const requested=useRef(new Map<string,number>()),[beat,setBeat]=useState(0);
 const [missingPerms,setMissingPerms]=useState<Partial<Record<InboxNetwork,string[]>>>({});
 const base=`/api/dashboard/social/content?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
 const [groups,setGroups]=useState<ConfirmedContentGroup[]>([]),[chosen,setChosen]=useState<InboxPost[]>([]),[confirmGroup,setConfirmGroup]=useState(false),[groupBusy,setGroupBusy]=useState(false),[groupMessage,setGroupMessage]=useState('');
 const [highlightedGroup,setHighlightedGroup]=useState<string|null>(null),[groupsReady,setGroupsReady]=useState(false),[choices,setChoices]=useState<{hidden:string[];different:string[]}>({hidden:[],different:[]}),[undo,setUndo]=useState<string[]>([]);
 const [erasing,setErasing]=useState<{posts:RepeatedPost[];row?:Row}|null>(null),[erased,setErased]=useState<ReadonlySet<string>>(()=>new Set()),[section,setSection]=useState<RepeatSection>('scattered');
 const listTop=useRef<HTMLDivElement>(null),hiddenKeys=useMemo(()=>new Set(choices.hidden),[choices.hidden]);
 const takeGroups=useCallback((b:{groups?:ConfirmedContentGroup[];hidden?:string[];different?:string[]})=>{if(b.groups)setGroups(b.groups);if(b.hidden&&b.different)setChoices({hidden:b.hidden,different:b.different});},[]);
 const [grouping,setGrouping]=useState(false),[editing,setEditing]=useState<ConfirmedContentGroup|null>(null);
 const [picking,setPicking]=useState(false),[picked,setPicked]=useState<RepublishItem[]>([]),[publishing,setPublishing]=useState<RepublishItem[]|null>(null);
 function startEdit(row:Row){
  setPicking(false);setPicked([]);
  const existing=groups.find(g=>g.id===row.groupId);if(!existing||editing||groupBusy)return;
  try{
   const next=extendGroupSelection(row.group.filter(p=>!p.removed) as (InboxPost&ContentReference)[],chosen as (InboxPost&ContentReference)[]);
   // What was not read yet stays in the group: saving never drops it.
   for(const m of row.missing??[])if(!next.some(p=>p.network===m.network))next.push({...m,caption:'',timestamp:'',permalink:null,media:[],commentsCount:null} as unknown as InboxPost&ContentReference);
   setEditing(existing);setChosen(next);setGrouping(true);if(tab!=='all'&&tab!=='published'){setTab('all');setPage(0);}
   setGroupMessage('');
  }catch(e){setGroupMessage(e instanceof Error?e.message:'Não foi possível selecionar o grupo.');}
 }
 useEffect(()=>{
  const controller=new AbortController();
  void fetch(base.replace('/content?','/groups?'),{signal:controller.signal,cache:'no-store'}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error);if(!controller.signal.aborted)takeGroups(b);}).catch(e=>{if(!controller.signal.aborted)setGroupMessage(e.message||'Agrupamento indisponível.');}).finally(()=>{if(!controller.signal.aborted)setGroupsReady(true);});
  return()=>controller.abort();
 },[base,takeGroups]);
 // A republished content joins its group on the server right after going live: ask again so the row shows it.
 const arrived=deliveries.filter(d=>d.status==='published'&&posts.some(p=>p.id===d.post_id&&p.draft.origin?.length)).map(d=>d.id).sort().join(',');
 const seenArrived=useRef(arrived),wasSyncing=useRef(false);
 useEffect(()=>{
  // The same after a synchronization, which also puts together the copies that had stayed alone.
  const synced=wasSyncing.current&&!sync.busy;wasSyncing.current=sync.busy;
  if((!synced&&arrived===seenArrived.current))return;
  seenArrived.current=arrived;
  const ask=()=>void fetch(base.replace('/content?','/groups?'),{cache:'no-store'}).then(async r=>{if(r.ok)takeGroups(await r.json());}).catch(()=>{/* the next one may answer */});
  for(const wait of [1000,12000,45000])setTimeout(ask,wait);
  if(synced)setTimeout(()=>{for(const k of [...requested.current.keys()])if(!k.startsWith('x:'))requested.current.delete(k);setBeat(b=>b+1);},1500);
 },[arrived,base,sync.busy,takeGroups]);
 // An open screen renews itself: groups made elsewhere (by Max, on the phone) and numbers whose time has come. Hidden, it asks nothing.
 useEffect(()=>{
  const c=new AbortController(),tick=()=>{if(document.hidden)return;setBeat(b=>b+1);
   void fetch(base.replace('/content?','/groups?'),{cache:'no-store',signal:c.signal}).then(async r=>{const b=r.ok?await r.json():null;if(b&&!c.signal.aborted)takeGroups(b);}).catch(()=>{/* the next one may answer */});};
  const t=setInterval(tick,60_000);document.addEventListener('visibilitychange',tick);
  return()=>{c.abort();clearInterval(t);document.removeEventListener('visibilitychange',tick);};
 },[base,takeGroups]);
 async function changeGroup(action:'group'|'ungroup'|'edit',id?:string){
  setGroupBusy(true);setGroupMessage('');
  try{
   const r=await fetch('/api/dashboard/social/groups',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,action,id,expected:editing?.members,members:chosen.map(p=>({network:p.network,id:p.id,accountId:p.accountId}))})});
   const b=await r.json();if(!r.ok)throw Error(b.error||'Não foi possível atualizar o grupo.');
   setGroups(b.groups);setHighlightedGroup(b.savedGroupId??(action==='edit'?id??null:null));setChosen([]);setGrouping(false);setEditing(null);setConfirmGroup(false);setGroupMessage(action!=='ungroup'?'Pronto, agora estão em uma linha só.':'Agrupamento desfeito. Nas redes nada mudou.');
  }catch(e){setGroupMessage(e instanceof Error?e.message:'Agrupamento indisponível.');}finally{setGroupBusy(false);}
 }
 const askGroups=async(body:object)=>{const r=await fetch('/api/dashboard/social/groups',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,...body})}),b=await r.json();if(!r.ok)throw Error(b.error||'Não foi possível concluir.');takeGroups(b);return b;};
 async function choose(action:'hide'|'show'|'different',keys:string[]){
  setGroupBusy(true);setUndo([]);
  try{await askGroups({action,keys});if(action==='hide')setUndo(keys);setGroupMessage(action==='hide'?'Saiu da lista. Está guardada na aba Ocultas.':action==='show'?'Voltou para a lista.':'Certo, não vou mais sugerir esta.');}
  catch(e){setGroupMessage(e instanceof Error?e.message:'Não foi possível concluir.');}finally{setGroupBusy(false);}
 }
 /** One suggestion or all the sure ones, a few at a time. */
 async function joinRepeats(list:Scattered[]){
  setGroupBusy(true);setUndo([]);setGroupMessage('');let saved=0,failed=0;
  const refOf=(p:ContentReference)=>({network:p.network,id:p.id,accountId:p.accountId});
  const items=list.map(s=>{const group=groups.find(g=>g.id===s.groupId);return group?{id:group.id,expected:group.members,members:[...group.members.filter(m=>!live.get(`${m.network}:${listedId(aliases,m.network,m.accountId,m.id)}`)?.removed),...s.posts.map(refOf)]}:{members:s.posts.map(refOf)};});
  try{for(let i=0;i<items.length;i+=JOIN_AT_ONCE){const b=await askGroups({action:'group-many',items:items.slice(i,i+JOIN_AT_ONCE)});saved+=b.saved;failed+=b.failed;setGroupMessage(`Juntando… ${saved} de ${items.length}`);}
   setGroupMessage(`${saved===1?'Conteúdo junto em uma linha só.':`${saved} conteúdos juntos, cada um em uma linha só.`}${failed?` ${failed} não ${failed===1?'pôde':'puderam'} ser ${failed===1?'junto':'juntos'}: confira a conta dessas redes.`:''}`);}
  catch(e){setGroupMessage(`${saved?`${saved} juntos. `:''}${e instanceof Error?e.message:'Não foi possível juntar.'}`);}finally{setGroupBusy(false);}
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
  if(!sync.settled||!ready)return;
  const controller=new AbortController();
  for(const n of allowedTargets){
   // X answers from what is saved; the sync asks it only for what is new.
   if(n==='x'&&savedX){setRemote(s=>({...s,x:{posts:[],after:null,pages:1}}));continue;}
   void fetch(`${base}&network=${n}`,{cache:'no-store',signal:controller.signal}).then(async response=>{const r=await response.json();if(!response.ok)throw Error(r.error||'Consulta indisponível.');return r;}).then(r=>setRemote(s=>({...s,[n]:{...r,pages:1}}))).catch(e=>{if(!controller.signal.aborted)setRemote(s=>({...s,[n]:{posts:[],after:null,pages:1,error:e.message}}));});
  }
  return()=>controller.abort();
 },[base,allowedTargets,sync.settled,savedX,ready]);
 async function more(n:InboxNetwork){setLoading(s=>({...s,[n]:true}));try{
  const r=await fetch(`${base}&network=${n}&after=${encodeURIComponent(remote[n]?.after??'')}`,{cache:'no-store'}),result=await r.json();if(!r.ok)throw Error(result.error||'Consulta indisponível.');
  setRemote(s=>({...s,[n]:{posts:[...new Map([...(s[n]?.posts??[]),...result.posts].map((p:InboxPost)=>[p.id,p])).values()],after:result.after,pages:(s[n]?.pages??1)+1}}));
 }catch(e){setRemote(s=>({...s,[n]:{posts:s[n]?.posts??[],after:null,pages:s[n]?.pages??1,error:e instanceof Error?e.message:'Consulta indisponível.'}}));}finally{setLoading(s=>({...s,[n]:false}));}}
 // Busca páginas mais antigas automaticamente até cobrir o período escolhido (com limite).
 useEffect(()=>{
  if(periodDays===null)return;
  for(const n of allowedTargets){
   const r=remote[n];if(!r?.after||loading[n]||r.pages>=AUTO_PAGES)continue;
   const oldest=r.posts.reduce((min,p)=>Math.min(min,Date.parse(p.timestamp)),Infinity);
   if(Number.isFinite(oldest)&&inPeriod(new Date(oldest).toISOString(),periodDays,now))void more(n);
  }
 // eslint-disable-next-line react-hooks/exhaustive-deps -- more() reads the latest remote state
 },[remote,periodDays,now]);
 const matching=(text:string,r:Pick<Row,'date'|'networks'|'kind'|'duration'|'section'>)=>
  text.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))&&inNetworkFilter(network,r.networks,r.section)&&inKindFilter(kind,r.kind,r.duration)&&inPeriod(r.date,periodDays,now);
 /** What the filters ask of a content made here: its own file tells the length and the side of YouTube. */
 const shapeOf=(p:ContentPost,rowKind:ContentKind,date:string)=>{const check=p.legacy?null:media.find(m=>m.id===p.draft.mediaId)?.check,section:YoutubeSection|null=check&&p.draft.targets.includes('youtube')?youtubeKind(check):null;return {date,networks:tab==='removed'?p.draft.targets:p.draft.targets.filter(t=>!goneFrom(p).includes(t)),kind:rowKind,duration:check?.duration??null,section};};
 const delivered=new Set(deliveries.filter(d=>d.status==='published').map(d=>`${d.target}:${d.provider_id}`));
 // Saved posts first; what the network has just answered replaces them.
 const live=new Map([...sync.posts.filter(p=>allowedTargets.includes(p.network)),...Object.values(remote).flatMap(r=>r?.posts??[])].map(p=>[`${p.network}:${p.id}`,erased.has(`${p.network}:${p.id}`)?{...p,removed:true}:p]));
 const coverOf=(files:InboxPost['media'])=>{const m=files.find(m=>m.thumbnail||(m.type==='image'&&m.url));return m?m.thumbnail||m.url:null;};
 const joined=useMemo(()=>groups.map(g=>({...g,members:g.members.map(m=>({...m,id:listedId(aliases,m.network,m.accountId,m.id)}))})),[groups,aliases]);
 const history=groupedPublicationHistory([...live.values()].filter(p=>!delivered.has(`${p.network}:${p.id}`)),joined,posts,deliveries,media,{selectableReceipts:true});
 // Deleted or hidden in the network: the record stays saved, out of the lists of what is live.
 const goneFrom=(p:ContentPost)=>deliveries.filter(d=>d.post_id===p.id&&d.status==='published'&&live.get(`${d.target}:${d.provider_id}`)?.removed).map(d=>d.target);
 const allGone=(p:ContentPost)=>{const gone=goneFrom(p);return gone.length>0&&deliveries.every(d=>d.post_id!==p.id||d.status==='cancelled'||gone.includes(d.target));};
 // A network out of the posts for now leaves no unfinished try on the screen: the record stays saved and returns with it.
 const paused=(t:Target)=>Boolean(republish?.accounts?.[t]?.availability?.paused);
 const sentBy=new Map<string,ContentDelivery[]>();for(const d of deliveries){const list=sentBy.get(d.post_id);if(list)list.push(d);else sentBy.set(d.post_id,[d]);}
 const sentOf=(p:ContentPost)=>(sentBy.get(p.id)??[]).filter(d=>d.status==='published'||!paused(d.target));
 const halted=(p:ContentPost)=>{const ds=sentBy.get(p.id)??[];return ds.length>0&&ds.every(d=>d.status!=='published'&&paused(d.target));};
 const wanted=(p:ContentPost,t:ContentTab)=>!halted(p)&&!allGone(p)&&contentMatches(p,sentOf(p),t,now);
 const ownRows:Row[]=tab==='repeated'?[]:posts.filter(p=>(!['all','published','removed'].includes(tab)||!history.hiddenPostIds.has(p.id))&&(tab==='hidden'?hiddenKeys.has(`post:${p.id}`):tab==='removed'?!halted(p)&&allGone(p):wanted(p,tab))).map(p=>{
  const ds=sentOf(p),failing=ds.filter(wentWrong),sentWell=ds.filter(d=>!wentWrong(d)&&d.status!=='cancelled'),mixed=failing.length>0&&sentWell.length>0,legacyMedia=p.legacy?.media??[],copies=ds.flatMap(d=>live.get(`${d.target}:${d.provider_id}`)?.media??[]);
  const k:ContentKind=p.legacy?(legacyMedia.length>1?'carousel':legacyMedia[0]?.type==='video'?'video':legacyMedia.length?'image':'text'):!p.draft.mediaId?'text':media.some(m=>m.id===p.draft.mediaId)||(!p.draft.gallery&&!p.draft.targets.every(isWhatsapp))?'video':p.draft.gallery?.length||p.draft.whatsapp?.gallery?.length?'carousel':'image';
  const refs=ds.filter(d=>d.status==='published'&&d.provider_id&&validSocialId(d.target,d.provider_id)&&allowedTargets.includes(d.target)).map(d=>({network:d.target as InboxNetwork,id:d.provider_id!}));
  const shape=shapeOf(p,k,p.scheduled_for??p.created_at),only=tab==='attention'?failing:mixed?sentWell:[];
  return {key:`local:${p.id}`,...shape,...(only.length?{networks:[...new Set(only.map(d=>d.target))]}:{}),wrong:[...new Set(failing.map(d=>d.target))],note:tab==='attention'||!sentWell.length?failing[0]&&plainError(failing[0].error_message):undefined,title:p.draft.title||p.draft.caption||'Publicação sem legenda',post:p,group:[],refs,files:legacyMedia.length||1+(p.draft.gallery?.length??p.draft.whatsapp?.gallery?.length??0),thumb:coverOf([...legacyMedia.map(m=>({...m,thumbnail:null})),...copies])??photos.find(f=>f.id===p.draft.mediaId)?.url??null,video:media.find(m=>m.id===p.draft.mediaId)?.url??(legacyMedia[0]?.type==='video'?legacyMedia[0].url:null),comments:null,gone:tab==='removed'?[]:goneFrom(p),status:allGone(p)?'Fora da rede':tab==='attention'?failing.some(d=>d.status==='failed')?'Não saiu':'Conferir na rede':mixed?contentStatus(p,sentWell,now):contentStatus(p,ds,now)};
 });
 const remoteRows:Row[]=!['all','published','removed','hidden'].includes(tab)?[]:history.groups.flatMap(({posts:stored,groupId,missing}):Row[]=>{
  const whole=stored.map(p=>{const copy=live.get(`${p.network}:${p.id}`);return {...withLiveCopy(p,copy),removed:Boolean(copy?.removed)};}),here=whole.filter(p=>!p.removed);
  if(tab!=='hidden'&&(tab==='removed')===here.length>0)return [];
  const group=here.length?here:whole;
  // The network that shows the most files says what the content is: another may list only its text.
  const tube=group.find(p=>p.network==='youtube'),first=group[0],fullest=group.reduce((a,b)=>b.media.length>a.media.length?b:a),withThumb=coverOf(group.flatMap(p=>p.media));
  const counts=group.map(p=>p.commentsCount).filter((c):c is number=>typeof c==='number');
  return [{key:`remote:${group.map(p=>`${p.network}:${p.id}`).join('|')}`,groupId,missing,sourcePost:group.length===1?posts.find(p=>p.id===history.localPosts.get(contentReferenceKey(first as ContentReference))):undefined,date:first.timestamp,title:first.title||first.caption||'Publicação sem legenda',networks:group.map(p=>p.network),kind:remoteKind(fullest),duration:remoteKind(fullest)==='video'?Math.max(0,...group.map(p=>p.media[0]?.duration??0))||null:null,section:tube?youtubeSection(tube):null,files:fullest.media.length,post:null,group:whole,gone:here.length?whole.filter(p=>p.removed).map(p=>p.network):[],refs:group.map(p=>({network:p.network,id:p.id})),thumb:withThumb,video:group.flatMap(p=>p.media).find(m=>m.type==='video'&&m.url)?.url??null,comments:counts.length?counts.reduce((a,b)=>a+b,0):null,status:here.length?'Publicada':'Fora da rede'}];
 });
 const refKeys=(row:Row)=>row.post?deliveries.flatMap(d=>d.post_id===row.post!.id&&d.status==='published'&&d.provider_id&&d.account_id?[{key:contentReferenceKey({network:d.target,id:d.provider_id,accountId:d.account_id})}]:[]):row.group.flatMap(p=>p.accountId?[{key:contentReferenceKey(p as ContentReference)}]:[]);
 /** How the panel calls this line when it leaves or returns to the list. */
 const lineKeys=(row:Row)=>row.post?[`post:${row.post.id}`]:row.group.flatMap(p=>p.accountId?[contentReferenceKey(p as ContentReference)]:[]);
 const isHidden=(row:Row)=>{const keys=lineKeys(row);return keys.length>0&&keys.every(k=>hiddenKeys.has(k));};
 const postById=new Map(posts.map(p=>[p.id,p]));
 const kinOf=(row:Row)=>[row.post,row.sourcePost,...row.group.map(p=>postById.get(history.localPosts.get(contentReferenceKey(p as ContentReference))??''))].flatMap(p=>p?.draft.origin??[]).map(contentReferenceKey);
 const every=[...ownRows,...remoteRows];
 const {riders,hidden,into}=ridersByRow(!['all','published'].includes(tab)?[]:every.map(r=>({key:r.key,groupId:r.groupId,post:r.post,sourcePost:r.sourcePost,refs:refKeys(r),kin:kinOf(r)})),deliveries.filter(d=>!wentWrong(d)),now);
 // What is being published stays on top until it ends.
 const busyRow=(r:Row)=>riders.get(r.key)?.some(x=>x.state==='publishing')?1:0;
 // A filter that finds the Story finds the content it came from, even when the original is much older.
 const found=new Set(every.filter(r=>matching(r.post?`${r.title} ${r.post.draft.caption}`:r.title,r)).map(r=>into.get(r.key)??r.key));
 const rows=every.filter(r=>found.has(r.key)&&!hidden.has(r.key)&&isHidden(r)===(tab==='hidden')).sort((a,b)=>busyRow(b)-busyRow(a)||Date.parse(b.date)-Date.parse(a.date));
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
  return {key:row.key,title:row.title,caption,thumb:row.thumb,origin:own.slice(0,7),published,pending,links:contentLinks([...row.group.filter(p=>!p.removed).map(p=>({network:p.network as Target,url:p.permalink})),...ds.filter(d=>d.status==='published').map(d=>({network:d.target,url:d.result_url}))])};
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
 // Everything at once: the list only appears when what was made here, what is saved and the groups have all arrived.
 const loaded=ready&&sync.settled&&groupsReady;
 const repeats=useMemo(()=>canManage&&loaded?findRepeats(saved.filter(p=>allowedTargets.includes(p.network)&&!erased.has(`${p.network}:${p.id}`)&&!hiddenKeys.has(contentReferenceKey(p as ContentReference))),joined,choices.different):{scattered:[],duplicated:[]},[canManage,loaded,saved,allowedTargets,erased,hiddenKeys,joined,choices.different]);
 const repeatCount=repeats.scattered.length+repeats.duplicated.length,certain=repeats.scattered.filter(s=>s.certain),words=search.toLocaleLowerCase('pt-BR');
 const inRepeats=(list:RepeatedPost[])=>list.some(p=>`${p.title??''} ${p.caption}`.toLocaleLowerCase('pt-BR').includes(words)&&inNetworkFilter(network,[p.network],null)&&inKindFilter(kind,remoteKind(p),p.media[0]?.duration??null)&&inPeriod(p.timestamp,periodDays,now));
 const scattered=repeats.scattered.filter(s=>inRepeats(s.posts)),duplicated=repeats.duplicated.filter(d=>inRepeats(d.posts));
 const total=tab==='repeated'?(section==='scattered'?scattered:duplicated).length:rows.length;
 const pageCount=Math.max(1,Math.ceil(total/PAGE_SIZE)),current=Math.min(page,pageCount-1),cut=<T,>(list:T[])=>list.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE),visible=loaded?cut(rows):[];
 const shownRepeats=tab!=='repeated'?[]:cut<{posts:RepeatedPost[]}>(section==='scattered'?scattered:duplicated);
 const visibleRefs=[...visible.flatMap(r=>r.refs),...shownRepeats.flatMap(s=>s.posts)].map(r=>`${r.network}:${r.id}`).join(',');
 const repeatedTimes=new Map(repeats.duplicated.flatMap(d=>d.posts.map(p=>[`${p.network}:${p.id}`,d] as const)));
 const tabCount=(t:ContentTab)=>t==='repeated'?repeatCount:t==='hidden'?choices.hidden.length:['attention','processing','scheduled','drafts'].includes(t)?posts.filter(p=>!hiddenKeys.has(`post:${p.id}`)&&wanted(p,t)).length:0;
 /** The line as posts the networks know, for the deletion. */
 const erasable=(row:Row):RepeatedPost[]=>(row.post?sentOf(row.post).flatMap((d):InboxPost[]=>{const copy=d.status==='published'&&d.provider_id?live.get(`${d.target}:${d.provider_id}`):undefined;return copy?[copy]:[];}):row.group).filter((p):p is RepeatedPost=>Boolean(p.accountId)&&!p.removed&&isReadableNetwork(p.network)&&!erased.has(`${p.network}:${p.id}`)).slice(0,7);
 const goTo=(p:number)=>{setPage(p);const top=listTop.current;if(top&&top.getBoundingClientRect().top<0)top.scrollIntoView({block:'start'});};
 const stopGrouping=()=>{setGrouping(false);setEditing(null);setChosen([]);setGroupMessage('');};
 const pager=(where:'acima'|'abaixo')=><ListPager where={where} page={current} size={PAGE_SIZE} total={total} noun={tab==='repeated'?['conteúdo repetido','conteúdos repetidos']:['conteúdo','conteúdos']} onPage={goTo}/>;
 const groupButtons=<div className="flex flex-wrap gap-2"><button className={secondary} disabled={groupBusy} onClick={stopGrouping}>Cancelar</button><button className="ch-mini ch-mini-primary" disabled={chosen.length<2||groupBusy} onClick={()=>{setGroupMessage('');setConfirmGroup(true);}}><Group size={14}/>{editing?'Salvar grupo':'Agrupar conteúdo'} ({chosen.length})</button></div>;
 const pickButtons=<div className="flex flex-wrap gap-2"><button className={secondary} onClick={()=>{setPicking(false);setPicked([]);}}>Cancelar</button><button className="ch-mini ch-mini-primary" disabled={!picked.length} onClick={()=>setPublishing(picked)}><Send size={14}/>Escolher as redes ({picked.length})</button></div>;
 const unread=allowedTargets.filter(n=>remote[n]?.error);
 useEffect(()=>{
  if(!visibleRefs)return;
  for(const n of allowedTargets){
   const ids=visibleRefs.split(',').filter(k=>k.startsWith(`${n}:`)&&metricsDue(n,live.get(k)?.timestamp,requested.current.get(k),Date.now())).map(k=>k.slice(n.length+1));
   if(!ids.length)continue;
   ids.forEach(id=>requested.current.set(`${n}:${id}`,Date.now()));
   void fetch(`${base}&network=${n}&ids=${ids.map(encodeURIComponent).join(',')}`,{cache:'no-store'}).then(async r=>{const v=await r.json();if(!r.ok)throw Error(v.error);return {metrics:v.metrics as Record<string,ContentMetrics>,missing:(v.missingPermissions??[]) as string[]};})
    .then(({metrics:m,missing})=>{setMissingPerms(s=>({...s,[n]:missing}));setMetrics(s=>({...s,...Object.fromEntries(Object.entries(m).filter(([id,v])=>!(v as {unavailable?:boolean}).unavailable||!s[`${n}:${id}`]).map(([id,v])=>[`${n}:${id}`,v]))}));})
    .catch(()=>setMetrics(s=>({...Object.fromEntries(ids.map(id=>[`${n}:${id}`,{views:null,reach:null,interactions:null,unavailable:true}])),...s})));
  }
 // eslint-disable-next-line react-hooks/exhaustive-deps -- live only tells the date of each post
 },[visibleRefs,base,allowedTargets,beat]);
 const perNetwork=(row:Row,key:MetricKey):{network:InboxNetwork;value:number|null}[]=>row.refs.map(r=>({network:r.network,value:metrics[`${r.network}:${r.id}`]?.[key]??(key==='comments'?row.group.find(p=>p.network===r.network&&p.id===r.id)?.commentsCount??null:null)}));
 const metricOf=(row:Row,key:MetricKey)=>key==='reach'&&row.networks.length>1?null:sumOf(perNetwork(row,key).map(p=>p.value));
 const metricPending=(row:Row)=>row.refs.some(r=>!metrics[`${r.network}:${r.id}`]);
 const missingList=[...new Set(Object.values(missingPerms).flat())] as string[];
 const shownColumns=metricColumns.filter(c=>columns.includes(c.key));
 const gridStyle={'--content-cols':`minmax(16rem,1fr) 8rem 6.5rem ${shownColumns.map(()=>'5.75rem').join(' ')} 2.5rem`} as CSSProperties;
 const filtersActive=Boolean(search||network||kind);
 const resetPage=<T,>(set:(v:T)=>void)=>(v:T)=>{set(v);setPage(0);};
 /** Publications of this content that went to WhatsApp: its own and the ones taken from it. */
 const whatsappPosts=(row:Row)=>{const origin=republishable(row)?.origin.map(contentReferenceKey)??[];return posts.filter(p=>(p.id===row.post?.id||p.id===row.sourcePost?.id||(p.draft.origin??[]).some(o=>origin.includes(contentReferenceKey(o))))&&deliveries.some(d=>d.post_id===p.id&&isWhatsapp(d.target)&&d.status==='published')).map(p=>p.id);};
 const open=(row:Row)=>{if(row.post&&(!row.post.legacy&&row.post.draft.targets.every(isWhatsapp)||row.status!=='Publicada'&&row.status!=='Publicação parcial'))return onOpen(row.post);setExternalKey(row.key);setExternal(row.post?row.networks.map(network=>{const d=deliveries.find(d=>d.post_id===row.post!.id&&d.target===network);const file=media.find(m=>m.id===(row.post!.draft.mediaIds?.[network]??row.post!.draft.mediaId)),copy=d?.provider_id?live.get(`${network}:${d.provider_id}`):undefined,files=row.post!.legacy?.media.map(m=>({...m,thumbnail:null}))??(file?[{type:'video' as const,url:file.url,thumbnail:null}]:[]);const shown=withLiveCopy({permalink:d?.result_url??null,commentsCount:null,media:files},copy);return {network,id:d?.provider_id??null,status:d?.status??'draft',caption:row.post!.draft.captions[network]??row.post!.draft.caption,media:shown.media,permalink:shown.permalink,timestamp:row.date};}):row.group.filter(p=>!p.removed||row.status==='Fora da rede').map(p=>({...p,status:'published'})));};
 return <div data-free-sticky className="overflow-clip rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 px-3 py-2 sm:px-4"><SocialSyncBar sync={sync} names={names}/>{canManage&&<div className="flex flex-wrap gap-2">{republish&&<button className={secondary} title="Marque vários conteúdos para levar às redes onde cada um falta" aria-pressed={picking} disabled={groupBusy} onClick={()=>{setPicking(!picking);setPicked([]);setGrouping(false);setEditing(null);setChosen([]);setGroupMessage('');if(!picking&&tab!=='all'&&tab!=='published'){setTab('all');setPage(0);}}}><ListChecks size={15}/>{picking?'Cancelar seleção':'Levar a outras redes'}</button>}<button className={secondary} title="Junte o mesmo conteúdo de várias redes para comparar os resultados" aria-pressed={grouping} disabled={groupBusy} onClick={()=>{setPicking(false);setPicked([]);setGrouping(!grouping);setEditing(null);setChosen([]);setGroupMessage('');if(!grouping&&tab!=='all'&&tab!=='published'){setTab('all');setPage(0);}}}><Group size={15}/>{grouping?'Cancelar':'Agrupar'}</button></div>}</div>
  {(picking||grouping||groupMessage)&&<div className="sticky top-14 z-20 border-b border-blue-200 shadow-sm" style={{backgroundColor:'#eff6ff'}}>
   {picking&&<div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4"><p className="text-sm text-blue-950" role="status">Marque os conteúdos. Cada um vai só para as redes onde falta.</p>{pickButtons}</div>}
   {grouping&&<div className="space-y-2 px-3 py-2 sm:px-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-blue-950" role="status">{editing?'Editando o grupo. Marque o que falta ou toque para tirar.':'Marque o mesmo conteúdo, um de cada rede.'}</p>{groupButtons}</div>{chosen.length>0&&<div className="flex flex-wrap gap-1.5">{chosen.map(p=><button key={contentReferenceKey(p as ContentReference)} disabled={groupBusy} className="ch-tight inline-flex max-w-full items-center gap-1.5 rounded-full border border-blue-200 bg-white px-2.5 py-1 text-xs text-blue-900" onClick={()=>toggleGroup(p)} aria-label={`Remover ${names[p.network]} da seleção`}><SocialBrandMark brand={p.network} size={14}/><span className="max-w-40 truncate">{p.title||p.caption||names[p.network]}</span><X size={13}/></button>)}</div>}</div>}
   {groupMessage&&<p role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-blue-950 sm:px-4"><span className="min-w-0 flex-1">{groupMessage}</span>{undo.length>0&&<button className={secondary} disabled={groupBusy} onClick={()=>void choose('show',undo)}><Undo2 size={14}/>Desfazer</button>}<button type="button" className="ch-mini ch-mini-icon" aria-label="Fechar aviso" onClick={()=>{setGroupMessage('');setUndo([]);}}><X size={14}/></button></p>}
  </div>}
  <nav aria-label="Estado das publicações" className="flex flex-wrap gap-x-1 border-b border-slate-200 px-2 sm:px-3">{[...contentTabs,...(tab==='removed'||[...live.values()].some(p=>p.removed)?[{key:'removed' as const,label:'Fora da rede'}]:[]),...(tab==='repeated'||repeatCount?[{key:'repeated' as const,label:'Repetidos'}]:[]),...(tab==='hidden'||choices.hidden.length?[{key:'hidden' as const,label:'Ocultas'}]:[])].map(t=>{const [Icon,color]=tabIcons[t.key],count=loaded&&t.key!=='hidden'?tabCount(t.key):0;return <button key={t.key} type="button" aria-current={tab===t.key?'page':undefined} onClick={()=>{setTab(t.key);setPage(0);if(t.key!=='all'&&t.key!=='published'){setPicking(false);setPicked([]);setGrouping(false);setEditing(null);setChosen([]);}}} className={`ch-tight inline-flex min-h-9 shrink-0 items-center gap-1.5 border-b-2 px-2 py-2 sm:px-2.5 text-[13px] font-medium ${tab===t.key?'border-blue-600 text-blue-700':'border-transparent text-slate-600 hover:bg-slate-50'}`}><Icon size={15} strokeWidth={2.25} aria-hidden style={{color}}/>{t.label}{count>0&&<span className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${t.key==='attention'?'bg-red-100 text-red-800':t.key==='repeated'?'bg-amber-100 text-amber-900':'bg-slate-100 text-slate-700'}`}>{count}</span>}</button>})}</nav>
  <div className="grid grid-cols-3 gap-2 p-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:px-4">
   <label className="min-w-0 "><select aria-label="Tipo" className={select} value={kind} onChange={e=>resetPage(setKind)(e.target.value)}><option value="">Tipos</option>{(Object.keys(contentKindLabels) as ContentKind[]).map(k=><Fragment key={k}><option value={k}>{contentKindLabels[k]}</option>{k==='video'&&<><option value="video:short">Curto: até 3 min</option><option value="video:long">Longo: mais de 3 min</option></>}</Fragment>)}</select></label>
   <label className="min-w-0 "><select aria-label="Rede" className={select} value={network} onChange={e=>resetPage(setNetwork)(e.target.value)}><option value="">Redes</option>{allowedTargets.map(n=><Fragment key={n}><option value={n}>{names[n]}</option>{n==='youtube'&&(Object.keys(youtubeSections) as YoutubeSection[]).map(s=><option key={s} value={`youtube:${s}`}>{s==='short'?'Shorts':'Vídeos'} do YouTube</option>)}</Fragment>)}</select></label>
   <label className="relative order-first col-span-3 min-w-0 sm:order-none sm:flex-1 sm:basis-56"><span className="sr-only">Buscar publicação</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="ch-field w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm" placeholder="Pesquisar título ou legenda" value={search} onChange={e=>resetPage(setSearch)(e.target.value)}/></label>
   <label className="min-w-0 "><select aria-label="Período" className={select} value={period} onChange={e=>resetPage(setPeriod)(e.target.value)}>{periods.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></label>
  </div>
  <>
   {tab==='published'&&missingList.length>0&&<div role="status" className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
    <p><strong>Algumas estatísticas exigem autorização adicional.</strong> Os dados já disponíveis continuam visíveis.</p>
    <p className="mt-1">{shell==='admin'?'Verifique as permissões aprovadas de cada aplicativo antes de solicitar uma nova autorização.':'O suporte está disponível para conferir as permissões da sua conexão.'} <Link className="underline" href={shell==='admin'?'/admin/redes-sociais/contas':'/dashboard/redes-sociais/contas'}>Contas conectadas</Link></p>
   </div>}
   {unread.length>0&&<p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 sm:px-4">{unread.map(n=><span key={n} className="inline-flex items-center gap-1" title={remote[n]?.error}><SocialBrandMark brand={n} size={14}/>{names[n]}</span>)} não {unread.length===1?'respondeu':'responderam'} agora. Mostrando o que já estava guardado. <Link className="underline" href={shell==='admin'?'/admin/redes-sociais/contas':'/dashboard/redes-sociais/contas'}>Ver conexão</Link></p>}
   {tab==='repeated'&&loaded&&<RepeatSections section={section} counts={{scattered:repeats.scattered.length,duplicated:repeats.duplicated.length}} onSection={v=>{setSection(v);setPage(0);}}/>}
   <div ref={listTop} className="scroll-mt-16">{loaded&&total>0&&pager('acima')}</div>
   {!loaded&&<div role="status" aria-label="Carregando publicações" className="divide-y divide-slate-100 border-t border-slate-200">{Array.from({length:6},(_,i)=><div key={i} className="flex animate-pulse items-center gap-3 px-3 py-2.5 sm:px-4"><span className="h-14 w-14 shrink-0 rounded-lg bg-slate-200"/><span className="flex-1 space-y-2"><span className="block h-3.5 w-3/5 rounded bg-slate-200"/><span className="block h-3 w-2/5 rounded bg-slate-100"/></span></div>)}</div>}
   {tab==='repeated'&&loaded&&total>0&&(section==='scattered'?<ScatteredList items={shownRepeats as typeof scattered} certain={certain.length} names={names} busy={groupBusy} views={p=>metrics[`${p.network}:${p.id}`]?.views??null} groupPosts={id=>(joined.find(g=>g.id===id)?.members??[]).flatMap(m=>{const p=live.get(`${m.network}:${m.id}`);return p?[p as RepeatedPost]:[];})} onJoin={i=>void joinRepeats([i])} onJoinAll={()=>void joinRepeats(certain)} onDifferent={id=>void choose('different',[id])}/>:<DuplicatedList items={shownRepeats as typeof duplicated} names={names} busy={groupBusy} views={p=>metrics[`${p.network}:${p.id}`]?.views??null} onErase={p=>setErasing({posts:[p]})} onDifferent={id=>void choose('different',[id])}/>)}
   {loaded&&tab!=='repeated'&&<div className="hidden items-center gap-4 border-y border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 lg:grid lg:[grid-template-columns:var(--content-cols)]" style={gridStyle}><span>Conteúdo</span><span>Data</span><span>Estado</span>{shownColumns.map(c=><span key={c.key} title={c.hint} className="cursor-help text-right">{c.label}</span>)}<span className="flex justify-end"><ColumnPicker columns={columns} onChange={setColumns}/></span></div>}
   {visible.map(row=>{const onAir=airing(row),date=new Date(row.date),item=republishable(row),free=item?elsewhere(item,row).free:[],taken=picking&&picked.some(p=>p.key===row.key),editable=canManage&&Boolean(row.groupId)&&!editing,eligible=canManage&&!row.post&&!row.groupId&&row.group.length===1&&Boolean(row.group[0].accountId),selected=(Boolean(editing)&&row.groupId===editing?.id)||(eligible&&chosen.some(p=>contentReferenceKey(p as ContentReference)===contentReferenceKey(row.group[0] as ContentReference))),twice=row.refs.map(r=>repeatedTimes.get(`${r.network}:${r.id}`)).find(Boolean);return <article key={row.key} style={gridStyle} data-selected={selected||taken||undefined} className={`grid min-w-0 grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-3 gap-y-1 border-b px-3 py-2.5 sm:px-4 lg:gap-4 lg:[grid-template-columns:var(--content-cols)] ${row.groupId&&row.groupId===highlightedGroup?'border-emerald-300 bg-emerald-50 ring-2 ring-inset ring-emerald-400':selected||taken?'border-blue-200 bg-blue-50 ring-2 ring-inset ring-blue-500':'border-slate-100 hover:bg-slate-50/60'}`}>
    <div className="min-w-0"><div className="flex min-w-0 items-center gap-3">{picking&&<input type="checkbox" aria-label={`Levar a outras redes: ${row.title}`} title={item?undefined:'Este conteúdo já está em todas as redes, ainda não foi publicado ou não tem foto nem vídeo.'} checked={taken} disabled={!item} onChange={()=>item&&togglePick(item)} className="h-5 w-5 shrink-0 accent-blue-600 disabled:opacity-30"/>}{grouping&&<input type="checkbox" aria-label={row.groupId?`Adicionar ao grupo: ${row.title}`:`Selecionar ${names[row.networks[0]]}: ${row.title}`} checked={Boolean(selected)} disabled={(!eligible&&!editable)||groupBusy} onChange={()=>editable?startEdit(row):toggleGroup(row.group[0])} className="h-5 w-5 shrink-0 accent-blue-600 disabled:opacity-30"/>}<button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={()=>picking&&item?togglePick(item):grouping&&editable&&!groupBusy?startEdit(row):grouping&&eligible&&!groupBusy?toggleGroup(row.group[0]):open(row)}>
     <span className="relative h-14 w-14 shrink-0"><span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400"><RowCover key={`${row.thumb}|${row.video}`} thumb={row.thumb} video={row.video}/></span>{row.networks.length<=3&&<span className="absolute -bottom-1.5 -right-1.5 flex gap-0.5 rounded-md bg-white p-0.5 shadow-sm">{row.networks.map(n=><SocialBrandMark key={n} brand={n} size={14}/>)}</span>}</span>
     <span className="min-w-0 flex-1"><span className="line-clamp-2 break-words text-sm font-medium text-slate-900">{row.title}</span><span className="mt-1 block truncate text-xs text-slate-500">{row.kind==='text'&&row.networks.every(t=>isMoment(t))?'Story':contentKindLabels[row.kind]}{row.kind==='carousel'?` com ${row.files} mídias`:''}{row.duration?` ${lengthLabel(row.duration)}`:''} · {row.networks.length>1?`Em ${row.networks.length} redes`:row.section?youtubeSections[row.section]:names[row.networks[0]]??'—'}{row.post&&!row.post.legacy?' · Criada na ConnectyHub':''}</span>{row.networks.length>3&&<span className="mt-1 flex flex-wrap items-center gap-1">{row.networks.map(n=><span key={n} title={n==='youtube'&&row.section?youtubeSections[row.section]:names[n]} className="inline-flex"><SocialBrandMark brand={n} size={14}/></span>)}</span>}{row.gone.length>0&&<span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500" title="Foi apagada ou ocultada nesta rede. O registro continua guardado.">Apagada em {row.gone.map(n=><span key={n} title={names[n]} className="inline-flex opacity-60"><SocialBrandMark brand={n} size={14}/><span className="sr-only">{names[n]}</span></span>)}</span>}{riderLines.map(([state,text])=>{const list=(riders.get(row.key)??[]).filter(r=>r.state===state&&!(state==='published'&&isMoment(r.target)&&!row.networks.every(isMoment)));return list.length>0&&<span key={state} role={state==='publishing'?'status':undefined} className={`mt-1 flex flex-wrap items-center gap-1 text-xs font-medium ${state==='publishing'?'text-blue-700':state==='scheduled'?'text-orange-700':'text-emerald-700'}`}>{state==='publishing'&&<LoaderCircle size={13} className="animate-spin"/>}{text}{list.map(r=><span key={r.postId+r.target} title={names[r.target]} className="inline-flex"><SocialBrandMark brand={r.target} size={14}/><span className="sr-only">{names[r.target]}</span></span>)}{state==='scheduled'&&list.some(r=>r.at)&&<span>{new Set(list.map(r=>r.at)).size>1?'a partir de ':''}{shortMoment(list.map(r=>r.at!).filter(Boolean).sort()[0])}</span>}</span>;})}{onAir.length>0&&<OnAir list={onAir} now={aired.at}/>}{free.length>0&&<span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">Falta em{free.map(t=><span key={t} title={names[t]} className="inline-flex"><SocialBrandMark brand={t} size={14}/><span className="sr-only">{names[t]}</span></span>)}</span>}<span className="mt-0.5 block text-xs text-slate-500 lg:hidden">{date.toLocaleDateString('pt-BR')} {date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})} · {row.status}{metricOf(row,'views')!==null?` · ${fmt.format(metricOf(row,'views')!)} visualizações`:''}{metricOf(row,'comments')?` · ${fmt.format(metricOf(row,'comments')!)} ${metricOf(row,'comments')===1?'comentário':'comentários'}`:''}</span></span>
    </button>{selected&&<CheckCircle2 size={19} className="shrink-0 text-blue-600" aria-label="Selecionado"/>}{row.groupId&&row.groupId===highlightedGroup&&<span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-800">Grupo salvo</span>}</div>{row.missing?.length?<p className="mt-1 text-xs text-amber-800">Ainda lendo: {row.missing.map(m=>names[m.network]).join(', ')}</p>:null}{tab==='attention'&&row.note&&<p className="mt-1.5 text-xs font-medium text-red-700">{row.note}</p>}{(tab==='all'||tab==='published')&&Boolean(row.wrong?.length)&&<button type="button" className="ch-tight mt-1 inline-flex min-h-6 items-center gap-1 text-xs font-medium text-red-700 hover:underline" onClick={()=>{setTab('attention');setPage(0);}}><CircleAlert size={13}/>Não saiu em {row.wrong!.map(t=>names[t]).join(', ')}</button>}{twice&&!picking&&!grouping&&tab!=='removed'&&<button type="button" className="ch-tight mt-1 inline-flex min-h-6 items-center gap-1 text-xs font-medium text-amber-800 hover:underline" onClick={()=>{setSection('duplicated');setTab('repeated');setPage(0);}}><Copy size={12}/>Repetida no {names[twice.network]} ({twice.posts.length} vezes)</button>}</div>
    <span className="hidden text-xs leading-5 text-slate-600 lg:block">{date.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'})}<br/>{date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>
    <span className="hidden text-sm font-medium text-slate-700 lg:block" title={row.status==='Fora da rede'?'Foi apagada ou ocultada na rede. O registro continua guardado aqui.':undefined}><span className={tab==='attention'?'text-red-700':undefined}>{row.status}</span>{busyRow(row)>0&&<span className="block text-xs text-blue-700">e publicando</span>}</span>
    {shownColumns.map(c=>{const v=metricOf(row,c.key),parts=perNetwork(row,c.key);return <span key={c.key} className="hidden text-right tabular-nums lg:block" title={v===null&&!metricPending(row)&&c.key!=='comments'?'A rede não informou esta métrica para este conteúdo (permissão, tipo de mídia ou dado ainda em processamento).':undefined}>
     <span className="block text-sm font-medium text-slate-800">{c.key==='reach'&&row.networks.length>1?<span className="sr-only">Por rede</span>:v!==null?fmt.format(v):metricPending(row)&&c.key!=='comments'?'…':'—'}</span>{v!==null&&perNetwork(row,c.key).filter(p=>p.value!==null).length<row.networks.length&&<span className="text-[10px] text-amber-700">Parcial</span>}
     {parts.length>1&&<span className="mt-0.5 flex flex-col items-end gap-0.5">{parts.map(p=><span key={p.network} className="inline-flex items-center gap-1 text-[11px] text-slate-500"><SocialBrandMark brand={p.network} size={11}/>{p.value!==null?fmt.format(p.value):'—'}</span>)}</span>}
    </span>;})}
    <RowMenu row={row} shell={shell} hiddenNow={tab==='hidden'} onHide={canManage&&!groupBusy&&row.post?.state!=='draft'&&lineKeys(row).length?()=>void choose(tab==='hidden'?'show':'hide',lineKeys(row)):undefined} onErase={canManage&&tab!=='removed'&&erasable(row).length?()=>setErasing({posts:erasable(row),row}):undefined} onRoutine={onRoutine&&row.title&&row.post?.state!=='draft'?()=>onRoutine(row.title,routinePost(row)):undefined} onRepublish={item&&!picking&&!grouping?()=>setPublishing([item]):undefined} onDeleteDraft={canManage&&onDeleteDraft&&row.post?.state==='draft'?()=>onDeleteDraft(row.post!):undefined} onOpen={()=>open(row)} onManage={row.post||row.sourcePost?()=>onOpen((row.post??row.sourcePost)!):undefined} onEdit={canManage&&!editing&&!groupBusy&&row.groupId?()=>startEdit(row):undefined} onGroup={canManage&&!groupBusy&&!row.post&&!row.groupId&&row.group.length===1&&row.group[0].accountId?()=>toggleGroup(row.group[0]):undefined} selected={chosen.some(p=>p.id===row.group[0]?.id&&p.network===row.group[0]?.network)} onUngroup={canManage&&!groupBusy&&row.groupId?()=>void changeGroup('ungroup',row.groupId):undefined}/>
   </article>;})}
   {loaded&&!total&&<div className="border-t border-slate-200 px-6 py-12 text-center"><Film size={30} className="mx-auto mb-3 text-slate-300"/><h3 className="font-semibold">{filtersActive||periodDays!==null?'Nada com estes filtros':tab==='attention'?'Nenhum erro':tab==='repeated'?'Nenhum conteúdo repetido aqui':tab==='processing'?'Nada sendo enviado agora':tab==='scheduled'?'Nada agendado':tab==='drafts'?'Nenhum rascunho':'Nenhuma publicação'}</h3>{(filtersActive||periodDays!==null)?<button className={`${secondary} mt-4`} onClick={()=>{setSearch('');setNetwork('');setKind('');setPeriod('all');setPage(0);}}>Limpar filtros</button>:canManage&&!['attention','repeated','removed','hidden','processing'].includes(tab)&&<button className={`${secondary} mt-4`} onClick={onCreate}>Criar publicação</button>}</div>}
   {loaded&&total>0&&<footer className="bg-slate-50">
    {grouping&&<div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 px-3 py-2 sm:px-4" style={{backgroundColor:'#eff6ff'}}><strong className="text-sm text-blue-950">{chosen.length} {chosen.length===1?'selecionada':'selecionadas'}</strong>{groupButtons}</div>}
    {picking&&<div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 px-3 py-2 sm:px-4" style={{backgroundColor:'#eff6ff'}}><strong className="text-sm text-blue-950">{picked.length} {picked.length===1?'conteúdo escolhido':'conteúdos escolhidos'}</strong>{pickButtons}</div>}
    {pager('abaixo')}
    {(tab==='all'||tab==='published')&&allowedTargets.some(n=>remote[n]?.after&&!loading[n]&&!kept(n)&&(periodDays===null||remote[n]!.pages>=AUTO_PAGES))&&<div className="flex flex-wrap gap-2 px-3 pb-3 sm:px-4">{allowedTargets.filter(n=>remote[n]?.after&&!loading[n]&&!kept(n)).map(n=><button key={n} className={secondary} onClick={()=>void more(n)}>Mais antigas do {names[n]}</button>)}</div>}
   </footer>}
  </>
  {erasing&&<SocialRemoveDialog posts={erasing.posts} companyId={companyId} shell={shell} names={names} onRemoved={list=>{if(list.length)setErased(e=>new Set([...e,...list.map(p=>`${p.network}:${p.id}`)]));}} onHide={erasing.row?()=>{const keys=lineKeys(erasing.row!);setErasing(null);void choose('hide',keys);}:undefined} onClose={()=>setErasing(null)}/>}
  {publishing&&republish&&<SocialRepublishDialog items={publishing} companyId={companyId} shell={shell} networks={[...publishTargets.filter(t=>!canRepeat(t)),...moments].filter(isRepublishTarget)} whatsapp={republish.whatsapp} accounts={republish.accounts} facebookVideo={republish.facebookVideo} uploads={republish.uploads} onDone={republish.onDone} onClose={()=>{setPublishing(null);setPicking(false);setPicked([]);}}/>}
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
function RowMenu({row,shell,onOpen,onManage,onGroup,onUngroup,onEdit,onRepublish,onDeleteDraft,onRoutine,onHide,onErase,hiddenNow,selected}:{onHide?:()=>void;onErase?:()=>void;hiddenNow?:boolean;onRoutine?:()=>void;onRepublish?:()=>void;onDeleteDraft?:()=>void;row:Row;shell:SocialShell;onOpen:()=>void;onManage?:()=>void;onGroup?:()=>void;onUngroup?:()=>void;onEdit?:()=>void;selected?:boolean}){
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
   {row.group.some(p=>p.network==='facebook'||p.network==='instagram')&&<DropdownMenuItem asChild><Link href={socialPath(shell,'comentarios')}>Comentários e automações</Link></DropdownMenuItem>}
   {onHide&&<DropdownMenuItem onSelect={onHide}>{hiddenNow?<><Eye size={15}/>Mostrar de novo na lista</>:<><EyeOff size={15}/>Tirar da lista</>}</DropdownMenuItem>}
   {onErase&&<DropdownMenuItem onSelect={onErase} className="text-red-700"><Trash2 size={15}/>Apagar da rede…</DropdownMenuItem>}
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
