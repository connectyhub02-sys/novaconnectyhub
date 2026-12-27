'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Plus,ArrowLeft,ChevronDown,Image as ImageIcon,Clock,Film,MessageCircle} from 'lucide-react';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {SocialContentBrowser} from './social-content-browser';
import {MediaRetentionChoice} from './media-retention-choice';
import {SocialVideoUpload} from './social-video-upload';
import {SocialVideoFilePicker} from './social-video-file-picker';
import {SocialVideoStudioComposer} from './social-video-studio-composer';
import {keepForRoutine,SocialPostComposer,type PostFile} from './social-post-composer';
import type {RoutinePost} from '@/lib/whatsapp/routine-post-model';
import {LegacyPostDialog} from './legacy-post-dialog';
import {WhatsappResults} from './whatsapp-results';
import {SocialBrandMark} from './social-brand-marks';
import {extraNames,isWhatsapp} from '@/lib/social/whatsapp-extra';
import {videoDescription} from '@/lib/social/video-capabilities';
import {legacyContent,type ContentPost} from '@/lib/social/content-view';
import Link from 'next/link';
import {PanelTabs} from './panel-tabs';
import {selectUploadedVideo} from '@/lib/social/composer-readiness';
import {useRouter} from 'next/navigation';
import {Dialog} from 'radix-ui';
import {socialPath,type SocialShell} from '@/lib/social/policy';
import {targets,targetLabels,videoBlocks,postStatus,composeNetworkCaption,type SocialDraft,type Target,type VideoCheck,type CreatorInfo} from '@/lib/social/publishing-policy';
import type {SocialDestinationAccountSummary} from '@/lib/social/publishing';
import type {WhatsappPublishingOverview} from '@/lib/social/whatsapp-delivery';
import type {ClientMetaOrganicPost} from '@/lib/meta/organic-publishing';
import type {CreativeReport} from '@/lib/meta/creative-policy';

type Post={id:string;revision:number;draft:SocialDraft;state:string;scheduled_for:string|null;created_at:string};
type RetentionSummary={mode:string;state:string;due_at:string|null;deleted_at?:string|null};
const threadsFeed:readonly Target[]=['threads'];
const disconnectedFeed:readonly Target[]=[];
type Overview={threadsReview?:boolean;photos?:{id:string;url:string}[];facebookVideoEnabled?:boolean;resumableUploads?:boolean;posts:Post[];deliveries:{id:string;post_id:string;account_id?:string;target:typeof targets[number];status:string;result_url:string|null;error_message:string|null;provider_id:string|null;api_data_deleted_at:string|null}[];media:{id:string;title:string;url:string;check:VideoCheck|null;retention?:RetentionSummary|null}[];retentionByMediaId?:Record<string,RetentionSummary>;accounts?:Record<Target,SocialDestinationAccountSummary>;whatsapp?:WhatsappPublishingOverview;analyses:{id:string;status:string;result:CreativeReport|null;charge_credits:number|null;error_message:string|null;brief:{mediaId:string}}[];metaPaused:boolean;tariff:{inputPerThousand:number;outputPerThousand:number;perMedia:number;minimum:number}|null};
/** A long video goes whole, in parts, unless the owner asks for one cut. */
const empty=():SocialDraft=>({mediaId:'',title:'',caption:'',hashtags:'',targets:[],parts:['instagram_story','facebook_story','whatsapp_status'],captions:{},timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,facebook:{isAiGenerated:false},instagram:{shareToFeed:true},whatsapp:{targetIds:[]},youtube:{privacy:'private',madeForKids:undefined as unknown as boolean,synthetic:false,paidPromotion:false,categoryId:'22'},tiktok:{privacy:'',comments:false,duet:false,stitch:false,ownBrand:false,branded:false,consent:false,isAigc:false}});
const statusLabels:Record<string,string>={queued:'Na fila',processing:'Processando',published:'Publicada',failed:'Falhou',uncertain:'Conferir na rede',cancelled:'Cancelada'};
const inputClass='w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900';
const buttonClass='ch-mini';
export function SocialPublishingConsole({companyId,shell,area,canManage,initialArt=false,initialCompose=false,initialMediaId,photoPosts,legacyPosts=[]}:{companyId:string;shell:SocialShell;area:string;canManage:boolean;initialArt?:boolean;initialCompose?:boolean;initialMediaId?:string;photoPosts?:{library:PostFile[];initial?:PostFile[]};legacyPosts?:ClientMetaOrganicPost[]}){
 const router=useRouter();
 const editVersion=useRef(0),reviewLock=useRef(false),refreshSeq=useRef(0);
 const [keepFile,setKeepFile]=useState(false);
 const [data,setData]=useState<Overview|null>(null),[draft,setDraft]=useState<SocialDraft>(()=>({...empty(),mediaId:initialMediaId??""})),[selected,setSelected]=useState<{id:string;revision:number}|null>(null),[dirty,setDirty]=useState(true),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[schedule,setSchedule]=useState(''),[creatorResult,setCreatorResult]=useState<{info:CreatorInfo;key:string}|null>(null),[uploadPercent,setUploadPercent]=useState<number|null>(null);
 const [postStart,setPostStart]=useState<'all'|'whatsapp'>('all'),[legacyId,setLegacyId]=useState<string|null>(null);
 const [composer,setComposer]=useState<'video'|'post'|null>(initialArt&&photoPosts?'post':initialCompose?'video':null),[detailId,setDetailId]=useState<string|null>(null),[confirmLeave,setConfirmLeave]=useState(false);
 const [creatorReload,setCreatorReload]=useState(0),[creatorFailure,setCreatorFailure]=useState<string|null>(null),[commercial,setCommercial]=useState(false);
 const url=`/api/dashboard/social/publishing?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
 const needsCreator=composer==='video'&&area==='publicacoes'&&draft.targets.includes('tiktok')&&canManage;
 const creatorKey=`${url}:${creatorReload}`;
 const creator=creatorResult?.key===creatorKey?creatorResult.info:null;
 const creatorLoading=needsCreator&&!creator&&creatorFailure!==creatorKey;
 const commercialIncomplete=needsCreator&&commercial&&!draft.tiktok.ownBrand&&!draft.tiktok.branded;
 useEffect(()=>{
  const controller=new AbortController();
  if(!needsCreator)return()=>controller.abort();
  void (async()=>{
   try{
    const response=await fetch(url,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,action:'creator'})});
    const result=await response.json();
    if(!response.ok)throw Error(result.error??'Não foi possível consultar a conta TikTok.');
    if(controller.signal.aborted)return;
    editVersion.current++;
    setCreatorResult({info:result.info,key:creatorKey});setDirty(true);
    setDraft(d=>({...d,tiktok:{...d.tiktok,privacy:result.info.privacy_level_options.includes(d.tiktok.privacy)?d.tiktok.privacy:'',comments:d.tiktok.comments&&!result.info.comment_disabled,duet:d.tiktok.duet&&!result.info.duet_disabled,stitch:d.tiktok.stitch&&!result.info.stitch_disabled,consent:false,accountId:result.accountId}}));
   }catch(e){if(!controller.signal.aborted){setCreatorFailure(creatorKey);setError(e instanceof Error?e.message:'Não foi possível consultar a conta TikTok.');}}
  })();
  return()=>controller.abort();
 },[url,shell,companyId,needsCreator,creatorKey]);
 const refresh=useCallback(async()=>{
  const seq=++refreshSeq.current;
  const r=await fetch(url,{cache:'no-store'}),result=await r.json();
  if(!r.ok)throw Error(result.error??'Não foi possível atualizar.');
  if(seq===refreshSeq.current)setData(result);
 },[url]);
 const pendingDelivery=data?.deliveries.some(d=>d.status==='queued'||d.status==='processing')??false;
 useEffect(()=>{
  let mounted=true;
  const load=()=>refresh().catch(e=>{if(mounted)setError(e.message);});
  const onVisible=()=>{if(!document.hidden)void load();};
  void load();
  const timer=setInterval(onVisible,pendingDelivery?10000:30000);
  document.addEventListener('visibilitychange',onVisible);
  return()=>{mounted=false;clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);};
 },[refresh,pendingDelivery]);
 const change=(patch:Partial<SocialDraft>)=>{editVersion.current++;if(patch.targets&&patch.targets.includes('tiktok')!==draft.targets.includes('tiktok')){setCreatorReload(n=>n+1);}setDraft(d=>({...d,...patch,...((patch.mediaId!==undefined||patch.title!==undefined||patch.caption!==undefined||patch.hashtags!==undefined||patch.captions||patch.mediaIds||patch.titles)?{tiktok:{...(patch.tiktok??d.tiktok),consent:false}}:{})}));setDirty(true);};
 const action=async(body:Record<string,unknown>)=>{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,...body})}),result=await r.json();if(!r.ok)throw Error(result.error??'Operação não concluída.');return result;};
 const perform=async(label:string,work:()=>Promise<void>)=>{setBusy(label);setError('');setMessage('');try{await work();await refresh();}catch(e){setError(e instanceof Error?e.message:'Operação não concluída.');}finally{setBusy('');}};
 const media=data?.media.find(m=>m.id===draft.mediaId),analysis=data?.analyses.find(a=>a.brief.mediaId===draft.mediaId);
 const chooseUploaded=(id:string,name:string)=>{editVersion.current++;setDraft(d=>selectUploadedVideo(d,id,name));setDirty(true);};
 const prepareReview=async(draftOverride?:SocialDraft)=>{
  if(reviewLock.current)return null;
  reviewLock.current=true;
  const version=editVersion.current;
  const activeDraft=draftOverride??draft;
  let reviewed:{target:string;accountId:string;connectionId:string|null;label:string}[]|null=null;
  try{
   await perform('Preparando revisão',async()=>{
    const saved=dirty||!selected||draftOverride?await action({action:'save',draft:activeDraft,...selected}):selected;
    setSelected(saved);
    if(version!==editVersion.current)throw Error('O conteúdo mudou durante o salvamento. Clique em Continuar para revisão novamente.');
    setDirty(false);
    const accounts=await action({action:'review',...saved});
    if(version!==editVersion.current)throw Error('O conteúdo mudou. Confira as alterações antes de continuar.');
    reviewed=accounts;
   });
  }finally{reviewLock.current=false;}
  return reviewed;
 };
 const approvePost=async({accounts,scheduledFor,tiktokConsent}:{accounts:{target:string;accountId:string;connectionId:string|null;label:string}[];scheduledFor:string|null;tiktokConsent?:boolean})=>{
  if(reviewLock.current||!selected)return;
  reviewLock.current=true;
  try{
   await perform('Aprovando',async()=>{
    let current=selected;
    const needsConsentSave=dirty||(draft.targets.includes('tiktok')&&tiktokConsent&&!draft.tiktok.consent);
    if(needsConsentSave){
     const nextDraft=draft.targets.includes('tiktok')?{...draft,tiktok:{...draft.tiktok,consent:Boolean(tiktokConsent)}}:draft;
     current=await action({action:'save',draft:nextDraft,...selected});
     setSelected(current);
     setDirty(false);
    }
    const r=await action({action:'approve',...current,accounts,scheduledFor});
    setMessage(r.message);setSelected(null);setDraft(empty());setSchedule('');setCommercial(false);setDirty(true);setComposer(null);
   });
  }finally{reviewLock.current=false;}
 };
 const legacy=legacyContent(legacyPosts);
 const history=(data?.posts??[]).filter(p=>p.id===detailId);
 const [deleting,setDeleting]=useState<ContentPost|null>(null);
 const startNew=()=>{editVersion.current++;setDraft(empty());setSelected(null);setDirty(true);setSchedule('');setCreatorResult(null);setCommercial(false);setCreatorReload(n=>n+1);setDetailId(null);setComposer('video');setError('');setMessage('');};
 const openPost=(p:ContentPost)=>{if(p.legacy){setLegacyId(p.legacy.id);setDetailId(null);return;}if(p.state!=='draft'||area!=='publicacoes'){setDetailId(p.id);return;}setDraft({...empty(),parts:[],...p.draft,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});setSelected({id:p.id,revision:p.revision});setDirty(p.draft.timezone!==Intl.DateTimeFormat().resolvedOptions().timeZone);setCreatorResult(null);setCommercial(p.draft.tiktok.ownBrand||p.draft.tiktok.branded);setCreatorReload(n=>n+1);setSchedule('');setComposer('video');setDetailId(null);};
 const startPost=(start:'all'|'whatsapp')=>{setPostStart(start);setDetailId(null);setError('');setMessage('');setComposer('post');};
 const routineFrom=(title:string,p:RoutinePost)=>{const kept=p.mediaId?data?.media.find(m=>m.id===p.mediaId):undefined,photo=p.mediaId&&!kept?data?.photos?.find(m=>m.id===p.mediaId):undefined;keepForRoutine(title,{...p,...(kept?{mediaUrl:kept.url,mediaKind:'video' as const}:photo?{mediaUrl:photo.url,mediaKind:'image' as const}:{})});router.push(socialPath(shell,'whatsapp'));};
 const create=()=>{if(area==='publicacoes')startNew();else router.push(`${socialPath(shell,'publicacoes')}?create=1`);};
 const leave=()=>{if(composer==='video'&&dirty&&(draft.mediaId||draft.title||draft.caption))setConfirmLeave(true);else setComposer(null);};
 useEffect(()=>{if(composer!=='video'||!dirty||!(draft.mediaId||draft.title||draft.caption))return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[composer,dirty,draft.mediaId,draft.title,draft.caption]);
 const upload=(file:File)=>perform('Validando e enviando vídeo',async()=>{
  if(file.size>100*1024*1024)throw Error('Envie um vídeo de até 100 MB.');
  setUploadPercent(0);
  try{const result=await new Promise<{id:string}>((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open('POST',`${url}&upload=1&keepFile=${keepFile}&name=${encodeURIComponent(file.name)}`);xhr.setRequestHeader('Content-Type','video/mp4');xhr.timeout=240000;xhr.upload.onprogress=e=>{if(e.lengthComputable)setUploadPercent(Math.round(e.loaded/e.total*100));};xhr.onerror=()=>reject(Error('Upload interrompido. Confira a biblioteca antes de reenviar.'));xhr.ontimeout=()=>reject(Error('O envio demorou demais. Confira a biblioteca antes de reenviar.'));xhr.onload=()=>{try{const result=JSON.parse(xhr.responseText);if(xhr.status>=400)reject(Error(result.error));else resolve(result);}catch{reject(Error('Não foi possível confirmar o envio. Atualize a biblioteca.'));}};xhr.send(file);});chooseUploaded(result.id,file.name);setMessage('Vídeo validado e adicionado à biblioteca.');}finally{setUploadPercent(null);}
 });
 const browsing=!composer&&!data?.threadsReview&&(area==='publicacoes'||area==='calendario');
 return <section className="space-y-3">
  <header className="flex flex-wrap items-center justify-between gap-2"><div><h1 className={browsing?'sr-only':'text-lg font-semibold text-[#101828]'}>{composer?(selected?'Editar publicação':'Criar publicação'):area==='calendario'?'Calendário de publicações':area==='biblioteca'?'Biblioteca de vídeos':'Publicações, reels e stories'}</h1><p className={browsing?'sr-only':'hidden sm:block mt-1 max-w-2xl text-sm text-slate-600'}>{data?.threadsReview?'Publique um vídeo no seu perfil do Threads e consulte as métricas.':composer==='post'?'Escolha os lugares, monte e publique. Tudo numa página só.':composer?'Envie o vídeo, escolha as redes e confira a prévia antes de publicar.':'Crie, agende e acompanhe seus conteúdos nas suas redes sociais e no WhatsApp.'}</p>{/* Lista e calendário são duas formas de ver as mesmas publicações. */}{browsing&&<PanelTabs variant="sub" className="pb-0" label="Forma de ver as publicações" items={[{id:'publicacoes',label:'Lista'},{id:'calendario',label:'Calendário'}]} value={area as 'publicacoes'|'calendario'} onChange={next=>router.push(socialPath(shell,next))}/>}</div><div className="flex flex-wrap gap-2">{composer?<button className={`${buttonClass} inline-flex items-center gap-2`} disabled={Boolean(busy)} onClick={leave}><ArrowLeft size={16}/><span className="sm:hidden">Voltar</span><span className="hidden sm:inline">Voltar aos conteúdos</span></button>:<>{data?.threadsReview&&<Link className={buttonClass} href="/dashboard/integracoes">Contas conectadas</Link>}{photoPosts?<CreateMenu disabled={!canManage} onPhoto={()=>startPost('all')} onVideo={create} onWhatsapp={()=>startPost('whatsapp')}/>:<button className="ch-mini ch-mini-primary" disabled={!canManage} onClick={create}><Plus size={15}/>Criar publicação</button>}</>}</div></header>
  {confirmLeave&&<div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>Há alterações não salvas. Voltar descarta essas alterações; o último rascunho salvo continua no histórico.</p><div className="mt-3 flex gap-2"><button className={buttonClass} onClick={()=>{setComposer(null);setConfirmLeave(false);}}>Descartar alterações e voltar</button><button className={buttonClass} onClick={()=>setConfirmLeave(false)}>Continuar editando</button></div></div>}
  {composer&&<div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"><button aria-pressed={composer==='video'} className={`${buttonClass} inline-flex items-center gap-2 ${composer==='video'?'border-[#2F5BEA]/40 bg-[#2F5BEA]/10 text-[#2F5BEA]':''}`} disabled={Boolean(busy)} onClick={()=>setComposer('video')}><Film size={16}/>Vídeo</button>{photoPosts&&<button aria-pressed={composer==='post'} className={`${buttonClass} inline-flex items-center gap-2 ${composer==='post'?'border-[#2F5BEA]/40 bg-[#2F5BEA]/10 text-[#2F5BEA]':''}`} disabled={Boolean(busy)} onClick={()=>startPost('all')}><ImageIcon size={16}/>Foto, texto e WhatsApp</button>}</div>}
  {composer==='post'&&photoPosts&&data&&<SocialPostComposer key={postStart} shell={shell} companyId={companyId} canManage={canManage} known={data.whatsapp} accounts={data.accounts} metaPaused={data.metaPaused} library={photoPosts.library} initial={photoPosts.initial} start={postStart} onVideo={file=>void perform('Abrindo o editor de vídeo',async()=>{if(!file.id)throw Error('Escolha este vídeo na biblioteca do editor de vídeo.');startNew();await refresh();chooseUploaded(file.id,'');})} onDone={()=>{setComposer(null);router.refresh();void refresh().catch(()=>undefined);}} onRoutine={()=>router.push(socialPath(shell,'whatsapp'))}/>}
  {composer!=='video'&&error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
  {composer!=='video'&&message&&<p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}
  {!data&&!error&&<p className="text-sm text-slate-600">Carregando publicações…</p>}

  {/* New 3-step TikTok Studio-style video publishing flow */}
  {composer==='video'&&area==='publicacoes'&&(
   <SocialVideoStudioComposer
    shell={shell}
    companyId={companyId}
    canManage={canManage}
    data={data}
    draft={draft}
    selected={selected}
    dirty={dirty}
    busy={busy}
    error={error}
    message={message}
    schedule={schedule}
    commercial={commercial}
    creator={creator}
    creatorLoading={creatorLoading}
    commercialIncomplete={commercialIncomplete}
    onChangeDraft={change}
    onSelectUploadedVideo={chooseUploaded}
    onCommercialChange={setCommercial}
    onReloadCreator={()=>{setError('');setCreatorReload(n=>n+1);}}
    onScheduleChange={setSchedule}
    onSaveDraft={()=>perform('Salvando rascunho',async()=>{const version=editVersion.current;const ensuredTitle=draft.title.trim()||media?.title.replace(/\.[^.]+$/,'').slice(0,100)||'Vídeo';const result=await action({action:'save',draft:{...draft,title:ensuredTitle},...selected});setSelected(result);setDirty(version!==editVersion.current);setMessage('Rascunho salvo. Você pode continuar quando quiser.');})}
    onPrepareReview={prepareReview}
    onApprovePost={approvePost}
    onLeave={leave}
    onRefreshOverview={refresh}
    onClearFeedback={()=>{setError('');setMessage('');}}
   />
  )}

  {/* Media library tab (preserved separately for kept files and AI editorial analysis) */}
  {area==='biblioteca'&&composer!=='video'&&<div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="font-semibold text-[#101828]">Adicionar e avaliar vídeo</h2><div className="my-2 text-xs text-slate-500"><div className="py-1">Formato e análise do vídeo</div><p className="mt-2">{data?.resumableUploads?'Upload retomável com identificação automática do formato.':'MP4, até 100 MB e 10 minutos.'} A compatibilidade depende da rede escolhida. Verificação técnica incluída; análise com IA usa os créditos da conta.</p></div>
   {data?.resumableUploads?<SocialVideoUpload key={`${shell}:${companyId}`} shell={shell} companyId={companyId} canManage={canManage&&!busy} onReady={async(id,name)=>{await refresh();chooseUploaded(id,name);setMessage('Vídeo validado e selecionado.');}}/>:<><MediaRetentionChoice keep={keepFile} disabled={!data||Boolean(busy)||!canManage} onChange={setKeepFile}/><SocialVideoFilePicker disabled={!data||Boolean(busy)||!canManage} onSelect={file=>void upload(file)}/></>}
   {uploadPercent!==null&&<p className="mt-2 text-sm" role="status">{uploadPercent<100?`Enviando: ${uploadPercent}%`:'Arquivo recebido; verificando integridade e armazenando…'}</p>}
   <label className="mt-4 block text-sm">Escolher da biblioteca<select className={`${inputClass} mt-1`} id="publication-video" value={draft.mediaId} disabled={Boolean(busy)} onChange={e=>change({mediaId:e.target.value})}><option value="">Selecione um vídeo</option>{data?.media.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
   {media?.retention&&<MediaRetentionChoice title={`Armazenamento de ${media.title}`} keep={media.retention.mode==='keep'} disabled={Boolean(busy)||!canManage||media.retention.state!=='available'} onChange={keep=>void perform('Atualizando armazenamento',async()=>{const r=await action({action:'retention',mediaId:media.id,keepFile:keep});setMessage(r.message);})}/>}
   {media&&<div className="mt-4 grid gap-4 lg:grid-cols-2"><video controls preload="metadata" className="max-h-80 w-full rounded-xl bg-black" src={media.url}/><div className="space-y-3 text-sm">
    {media.check?<><p>{videoDescription(media.check)} · {media.check.videoCodec.toUpperCase()} · {media.check.audioCodec?.toUpperCase()??'Sem áudio'}</p>{media.check.warnings.map(w=><p key={w} className="text-amber-700">{w}</p>)}<ul className="space-y-2">{targets.map(t=>{const blocks=videoBlocks(media.check!,t,draft.facebookFormat);return <li key={t}><strong>{t==='facebook'?`Facebook (${draft.facebookFormat==='video'?'vídeo convencional':'Reels'})`:targetLabels[t]}:</strong> {blocks.length?blocks.join(' '):'Compatível com as verificações locais. A rede faz a validação final.'}</li>;})}</ul></>:<button className={buttonClass} disabled={Boolean(busy)||!canManage} onClick={()=>void perform('Verificando vídeo',async()=>{await action({action:'check',mediaId:media.id});})}>Verificar compatibilidade</button>}
    {media.check?.version===1&&<button className={buttonClass} disabled={Boolean(busy)||!canManage} onClick={()=>void perform('Atualizando verificação',async()=>{await action({action:'check',mediaId:media.id});})}>Atualizar verificação técnica</button>}
    <div><div className="font-medium">Custo da análise com IA</div><p className="mt-2">{data?.tariff?`Entrada: ${data.tariff.inputPerThousand} créditos/1.000 tokens; saída: ${data.tariff.outputPerThousand} créditos/1.000 tokens; mídia: ${data.tariff.perMedia} créditos; mínimo: ${data.tariff.minimum} créditos. O consumo real aparece no resultado.`:'Tabela indisponível. A análise ficará indisponível até a configuração de preços.'} Uma análise atende às quatro redes e é reaproveitada para este arquivo.</p></div>
    <button className={buttonClass} disabled={Boolean(busy)||!canManage||!data?.tariff||(media.check?.sizeBytes??0)>100*1024*1024} onClick={()=>void perform('Analisando com IA',async()=>{const r=await action({action:'analyze',mediaId:media.id});setMessage(r.message);})}>{analysis?'Consultar análise existente':'Analisar com IA usando créditos'}</button>
    {(media.check?.sizeBytes??0)>100*1024*1024&&<p className="text-sm text-slate-600">Análise com IA disponível até 100 MB. Este arquivo pode usar a verificação técnica e as redes compatíveis.</p>}
   </div></div>}
   {analysis&&<div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm"><h3 className="font-semibold">Diagnóstico editorial · {analysis.status==='completed'?'concluído':analysis.status}</h3>{analysis.error_message&&<p>{analysis.error_message}</p>}{analysis.result&&<><p className="mt-2">{analysis.result.summary}</p><p className="mt-2">Avaliação: {analysis.result.score??'Sem evidência suficiente'}/100 · Consumo: {analysis.charge_credits??'Em conferência'} créditos</p><ul className="mt-3 space-y-2">{analysis.result.platforms?.map(p=><li key={p.platform}><strong>{targetLabels[p.platform as keyof typeof targetLabels]??p.platform}:</strong> {p.verdict} — {p.reason}</li>)}</ul><div className="mt-3"><div>Melhorias e evidências</div>{analysis.result.criteria.map(c=><p className="mt-2" key={c.name}><strong>{c.name}:</strong> {c.evidence} {c.improvement}</p>)}</div><div className="mt-3"><div>Legendas sugeridas por rede</div>{analysis.result.captions.map((c,index)=>{const target=targets.find(t=>t.toLowerCase()===c.platform.toLowerCase());return <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3" key={index}><strong>{target?targetLabels[target]:c.platform}</strong><p className="mt-2 whitespace-pre-wrap break-words">{c.text}</p></div>;})}</div><p className="mt-3 text-slate-500">A nota é uma avaliação editorial, sem garantia de alcance. Você decide publicar.</p></>}</div>}
  </div>}

  {(l=>l&&<LegacyPostDialog key={l.id} post={l} companyId={companyId} canManage={canManage} onClose={()=>setLegacyId(null)} onDone={text=>{setLegacyId(null);setMessage(text);router.refresh();}}/>)(legacyPosts.find(l=>l.id===legacyId))}
  {!composer&&area!=='biblioteca'&&data&&<SocialContentBrowser key={`${shell}:${companyId}:${area}`} companyId={companyId} shell={shell} calendar={area==='calendario'} posts={[...data.posts,...legacy.posts]} deliveries={[...data.deliveries,...legacy.deliveries]} media={data.media} photos={data.photos} onOpen={openPost} onCreate={create} canManage={canManage&&!data.threadsReview} allowedTargets={data.threadsReview?(data.accounts?.threads?.ready?threadsFeed:disconnectedFeed):undefined} republish={data.threadsReview||area!=='publicacoes'?undefined:{whatsapp:data.whatsapp,accounts:data.accounts,facebookVideo:Boolean(data.facebookVideoEnabled),uploads:Boolean(data.resumableUploads),library:data.media.filter(m=>m.url&&(!m.retention||m.retention.state==='available')).map(({id,title})=>({id,title})),onDone:()=>{router.refresh();void refresh().catch(()=>{});}}} onDeleteDraft={setDeleting} onRoutine={canManage&&!data.threadsReview?routineFrom:undefined}/>}
  <Dialog.Root open={Boolean(deleting)} onOpenChange={open=>{if(!open&&!busy)setDeleting(null);}}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/50"/><Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 text-slate-900 shadow-2xl"><Dialog.Title className="text-lg font-semibold">Excluir este rascunho?</Dialog.Title><Dialog.Description className="mt-2 text-sm text-slate-600">Só o rascunho sai do painel. Publicações já feitas, grupos, métricas, histórico e o arquivo na biblioteca continuam como estão.</Dialog.Description><p className="mt-3 line-clamp-3 rounded-lg bg-slate-50 p-3 text-sm font-medium">{deleting?.draft.title||deleting?.draft.caption||'Rascunho sem título'}</p>{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<div className="mt-4 flex flex-wrap justify-end gap-2"><Dialog.Close className={buttonClass} disabled={Boolean(busy)}>Manter</Dialog.Close><button className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-700 disabled:opacity-50" style={{color:'#FFFFFF'}} disabled={Boolean(busy)} onClick={()=>void perform('Excluindo rascunho',async()=>{const r=await action({action:'delete-draft',id:deleting!.id});setMessage(r.message);setDeleting(null);setDetailId(null);router.refresh();})}>Excluir rascunho</button></div></Dialog.Content></Dialog.Portal></Dialog.Root>
  <Dialog.Root open={!composer&&Boolean(detailId)} onOpenChange={open=>{if(!open)setDetailId(null);}}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50"/><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 shadow-2xl"><Dialog.Title className="sr-only">Detalhes da publicação</Dialog.Title><Dialog.Description className="sr-only">Acompanhe o resultado independente de cada rede.</Dialog.Description><div className="space-y-3"><div className="flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Detalhes e entregas por rede</h2><button className={buttonClass} onClick={()=>setDetailId(null)}>Fechar detalhes</button></div><p className="text-sm text-slate-500">Atualização automática a cada 30 segundos. A fila verifica os envios periodicamente; o processamento pode levar alguns minutos antes de o vídeo aparecer no perfil e a moderação depende de cada rede.</p>{!history.length&&<p className="rounded-xl border border-dashed p-5 text-sm text-slate-500">Nenhuma publicação {area==='calendario'?'agendada':'criada'} nesta área.</p>}{history.map(p=>{const deliveries=data!.deliveries.filter(d=>d.post_id===p.id);const retention=data?.retentionByMediaId?.[p.draft.mediaId]??data?.media.find(m=>m.id===p.draft.mediaId)?.retention??null;return <article className="rounded-xl border border-slate-200 bg-white p-4" key={p.id}><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{p.draft.title}</h3><span className="text-sm text-[#2F5BEA] font-medium">{postStatus(deliveries,p.state)}</span></div><p className="mt-1 text-xs text-slate-500">{p.scheduled_for?`Agendada: ${new Date(p.scheduled_for).toLocaleString('pt-BR',{timeZone:p.draft.timezone})} (${p.draft.timezone})`:`Criada: ${new Date(p.created_at).toLocaleString('pt-BR')}`}</p><p className="mt-3 whitespace-pre-wrap break-words text-sm">{composeNetworkCaption(p.draft,p.draft.targets[0]??'tiktok')}</p>{data?.media.find(m=>m.id===p.draft.mediaId)?.url&&<video controls preload="none" className="mt-3 max-h-80 w-full rounded-xl bg-black" src={data.media.find(m=>m.id===p.draft.mediaId)!.url}/>}{retention&&retention.mode==='delete_after_publish'&&<div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F3F5F9] px-3.5 py-2.5 text-xs text-slate-700"><Clock size={14} className="mt-0.5 shrink-0 text-[#2F5BEA]" aria-hidden="true"/><span>{retention.state==='deleted'?`Arquivo removido da ConnectyHub${retention.deleted_at?` em ${new Date(retention.deleted_at).toLocaleString('pt-BR')}`:''}. Histórico, métricas e links permanecem preservados.`:retention.due_at?`Exclusão automática do arquivo prevista para ${new Date(retention.due_at).toLocaleString('pt-BR')} (24h após confirmação em todas as redes). Histórico, métricas e links permanecem.`:'Arquivo preservado na ConnectyHub enquanto houver entregas pendentes, agendadas, incertas ou com falha.'}</span></div>}{data?.photos?.filter(f=>f.id===p.draft.mediaId).map(f=>/* eslint-disable-next-line @next/next/no-img-element -- the company's own file */<img key={f.id} src={f.url} alt="" className="mt-3 max-h-60 rounded-xl"/>)}{p.draft.whatsapp?.extra&&<p className="mt-2 text-sm text-slate-600">Com {extraNames[p.draft.whatsapp.extra.kind].toLowerCase()}: {(p.draft.whatsapp.extra.kind==='buttons'?p.draft.whatsapp.extra.buttons.map(b=>b.label):p.draft.whatsapp.extra.kind==='list'?p.draft.whatsapp.extra.options.map(o=>o.title):p.draft.whatsapp.extra.options).join(', ')}</p>}{deliveries.some(d=>isWhatsapp(d.target)&&d.status!=='queued')&&<WhatsappResults shell={shell} companyId={companyId} ids={[p.id]}/>}<ul className="mt-3 space-y-2">{deliveries.map(d=><li key={d.id} className="rounded-lg bg-slate-50 p-3 text-sm"><strong>{targetLabels[d.target]}{isWhatsapp(d.target)&&d.account_id?` · ${data?.whatsapp?.instances.find(i=>i.id===d.account_id)?.label??'número desconectado'}`:''}</strong> · {statusLabels[d.status]??d.status}{d.result_url&&<a href={d.result_url} target="_blank" rel="noreferrer" className="ml-3 text-[#2F5BEA] underline">Abrir publicação</a>}{d.error_message&&<p className="mt-1 text-amber-800">{d.error_message}</p>}{d.status==='failed'&&!d.api_data_deleted_at&&canManage&&<button disabled={Boolean(busy)} className={`${buttonClass} mt-2`} onClick={()=>void perform('Retomando entrega',async()=>{const r=await action({action:'retry',id:d.id});setMessage(r.message);})}>Retomar somente esta rede</button>}{d.api_data_deleted_at&&<p className="mt-1 text-slate-500">Dados da integração excluídos por desconexão ou prazo de retenção. Confira vídeos já enviados na própria rede; um novo envio exige nova aprovação.</p>}{d.status==='uncertain'&&!d.api_data_deleted_at&&<p className="mt-1">O sistema não repete este envio automaticamente. Confira o resultado na conta e preserve o identificador para atendimento.</p>}</li>)}</ul><div className="mt-3 flex flex-wrap gap-2">{p.state==='draft'&&area==='publicacoes'&&<button className={buttonClass} disabled={Boolean(busy)} onClick={()=>{setDraft({...empty(),parts:[],...p.draft,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});setSelected({id:p.id,revision:p.revision});setDirty(p.draft.timezone!==Intl.DateTimeFormat().resolvedOptions().timeZone);setCreatorResult(null);setCommercial(p.draft.tiktok.ownBrand||p.draft.tiktok.branded);setCreatorReload(n=>n+1);setSchedule('');setComposer('video');setDetailId(null);}}>Editar rascunho</button>}{p.state==='draft'&&canManage&&!data?.threadsReview&&<button className={buttonClass} disabled={Boolean(busy)} onClick={()=>setDeleting(p)}>Excluir rascunho</button>}{(deliveries.some(d=>['queued','failed'].includes(d.status)))&&p.state!=='cancelled'&&canManage&&!deliveries.some(d=>['processing','uncertain'].includes(d.status))&&<button className={buttonClass} disabled={Boolean(busy)} onClick={()=>void perform('Cancelando pendências',async()=>{const r=await action({action:'cancel',id:p.id});setMessage(r.message);})}>Cancelar pendências</button>}</div></article>;})}</div></Dialog.Content></Dialog.Portal></Dialog.Root>
  {busy&&<p role="status" className="sticky bottom-3 rounded-xl bg-[#0F1B33] p-3 text-sm text-white shadow-lg">{busy}…</p>}
 </section>;
}

/** What to create, in three clear choices. */
function CreateMenu({disabled,onPhoto,onVideo,onWhatsapp}:{disabled:boolean;onPhoto:()=>void;onVideo:()=>void;onWhatsapp:()=>void}){
 return <DropdownMenu><DropdownMenuTrigger asChild><button className="ch-mini ch-mini-primary" disabled={disabled}><Plus size={15}/>Criar publicação<ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent align="end" sideOffset={8} className="w-[min(21rem,calc(100vw-1.5rem))] rounded-2xl p-2 shadow-2xl ring-slate-200" style={{backgroundColor:'#FFFFFF',color:'#0F172A'}}>{([
   {name:'Foto, carrossel ou Story',text:'Instagram, Facebook e WhatsApp juntos',Icon:ImageIcon,tint:'#DB2777',brands:['instagram','facebook','whatsapp'],go:onPhoto},
   {name:'Vídeo',text:'Todas as redes, com corte e capa',Icon:Film,tint:'#2F5BEA',brands:['tiktok','instagram','youtube','facebook','threads','linkedin','whatsapp'],go:onVideo},
   {name:'Só no WhatsApp',text:'Grupos, canais e Status, com botões, lista ou pesquisa',Icon:MessageCircle,tint:'#16A34A',brands:['whatsapp'],go:onWhatsapp},
  ] as const).map(o=><DropdownMenuItem key={o.name} onSelect={o.go} className="cursor-pointer items-start gap-3 rounded-xl p-2.5 focus:bg-slate-100 focus:text-slate-900"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{backgroundColor:o.tint}}><o.Icon size={20} style={{color:'#FFFFFF'}}/></span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">{o.name}</span><span className="block text-xs leading-4 text-slate-600">{o.text}</span><span className="mt-1.5 flex gap-1">{o.brands.map(b=><SocialBrandMark key={b} brand={b} size={14}/>)}</span></span></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>;
}
