import 'server-only';
import {socialPostingPause,socialProviderAvailability} from './provider-availability';
import {isSocialProvider,socialNetworkVisible,type SocialProvider} from './policy';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase/service';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { assertPublishingContract } from '@/lib/billing/publishing-service-access';
import { loadMetaOrganicCredentials } from '@/lib/meta/organic-publishing';
import { metaFeatureLaunchPaused } from '@/lib/meta/launch-status';
import { runCreativeJob,creativeTariffs } from '@/lib/meta/creative-studio';
import { parseCreativeBrief } from '@/lib/meta/creative-policy';
import { parseSocialDraft,validateCreator,videoBlocks,destinationMediaId,type SocialDraft,type Target } from './publishing-policy';
import type { SocialShell } from './policy';
import { computeMediaRetentionDueAt,type RetentionRecord } from './retention-schedule';
import { socialMedia,checkStoredVideo,whatsappFiles } from './media';
import { isWhatsapp } from './whatsapp-extra';
import { largeUploadsEnabled } from './uploads';
import { socialToken,creatorInfo,advanceSocialDelivery,PublishError,type Delivery,type Progress } from './publishers';
import { listWhatsappPublishingOverview,loadAuthorizedWhatsappInstance } from './whatsapp-delivery';
import { autoAdaptSpec } from './video-capabilities';
import { ensureAdaptedVideoForDelivery, planVideoCuts } from './video-trim';
import { canSplit } from './video-parts';
import { keepPostComments } from './post-comments';
import { joinOriginGroup,type Republished } from './origin-group';
import {assertContentFree,duplicateMessage,isDuplicateError} from './republish-state';

export type SocialDestinationAccountSummary = {
 target: Target;
 connected: boolean;
 ready: boolean;
 accountId: string | null;
 label: string | null;
 username: string | null;
 needsSelection: boolean;
 availability?: {enabled:boolean;reason:string|null;/** Out of every place that publishes, for now. */paused?:boolean};
};

function readMetaAccountLabels(metaData: { status?: string | null; external_account_label?: string | null; metadata?: Record<string, unknown> | null } | null) {
 const connected = metaData?.status === 'connected';
 const meta = (metaData?.metadata ?? {}) as Record<string, unknown>;
 const pageId = (typeof meta.selected_facebook_page_id === 'string' && meta.selected_facebook_page_id)
  || (typeof meta.facebook_page_id === 'string' && meta.facebook_page_id)
  || null;
 const igId = (typeof meta.selected_instagram_business_id === 'string' && meta.selected_instagram_business_id)
  || (typeof meta.instagram_business_id === 'string' && meta.instagram_business_id)
  || null;
 const pages = Array.isArray(meta.facebook_pages) ? meta.facebook_pages as Array<Record<string, unknown>> : [];
 const matchedPage = pageId ? pages.find(item => item?.id === pageId) : null;
 const pageName = (typeof matchedPage?.name === 'string' && matchedPage.name)
  || (typeof meta.selected_facebook_page_name === 'string' && meta.selected_facebook_page_name)
  || (typeof meta.facebook_page_name === 'string' && meta.facebook_page_name)
  || null;
 const igFromPage = matchedPage?.instagram_business_account as Record<string, unknown> | undefined;
 const igAccounts = Array.isArray(meta.instagram_accounts) ? meta.instagram_accounts as Array<Record<string, unknown>> : [];
 const matchedIg = igId ? igAccounts.find(item => item?.id === igId) : null;
 const igUsername = (typeof matchedIg?.username === 'string' && matchedIg.username)
  || (typeof igFromPage?.username === 'string' && igFromPage.username)
  || (typeof meta.selected_instagram_username === 'string' && meta.selected_instagram_username)
  || (typeof meta.instagram_username === 'string' && meta.instagram_username)
  || null;
 const igName = (typeof matchedIg?.name === 'string' && matchedIg.name)
  || (typeof igFromPage?.name === 'string' && igFromPage.name)
  || (igUsername ? `@${igUsername.replace(/^@/, '')}` : null)
  || null;
 return {
  facebook: {
   target: 'facebook' as const,
   connected,
   ready: connected && Boolean(pageId),
   accountId: pageId,
   label: pageName,
   username: null,
   needsSelection: connected && !pageId,
  },
  instagram: {
   target: 'instagram' as const,
   connected,
   ready: connected && Boolean(igId),
   accountId: igId,
   label: igName,
   username: igUsername ? igUsername.replace(/^@/, '') : null,
   needsSelection: connected && !igId,
  },
 };
}

const deliveryFields='id,post_id,target,status,account_id,provider_id,result_url,error_message,updated_at,next_attempt_at,api_data_deleted_at,parts:progress->parts';
export async function publishingOverview(client:SupabaseClient,org:string,shell:SocialShell='client'){
 const [posts,deliveries,media,analyses,tariffs,retention,connections,metaIntegration,whatsappOverview]=await Promise.all([
  client.from('social_posts').select('id,revision,draft,state,scheduled_for,timezone,approved_at,created_at').eq('organization_id',org).is('archived_at',null).order('created_at',{ascending:false}).limit(100),
  client.from('social_deliveries').select(deliveryFields).eq('organization_id',org).order('created_at',{ascending:false}).limit(400),
  client.from('content_pipeline_items').select('id,title,metadata,created_at').eq('organization_id',org).eq('scope','organization').eq('content_type','meta_organic_media').contains('metadata',{content_type:'video/mp4'}).order('created_at',{ascending:false}).limit(100),
  client.from('meta_creative_jobs').select('id,status,result,charge_credits,error_message,brief').eq('organization_id',org).eq('mode','analysis').order('created_at',{ascending:false}).limit(100),
  creativeTariffs(client,org).catch(()=>null),
  client.from('social_media_retention').select('media_id,mode,state,selected_at,due_at,deleted_at').eq('organization_id',org),
  client.from('social_connections').select('provider,status,accounts,selected_account_id').eq('organization_id',org),
  (async():Promise<{data:{status?:string|null;external_account_label?:string|null;metadata?:Record<string,unknown>|null}|null;error:unknown}>=>{
   try{
    const q=client.from('organization_integrations').select('status,external_account_label,metadata').eq('organization_id',org).eq('provider_id','meta-ads');
    return typeof q.maybeSingle==='function'?await q.maybeSingle():{data:null,error:null};
   }catch{return {data:null,error:true};}
  })(),
  typeof listWhatsappPublishingOverview==='function'?listWhatsappPublishingOverview(client,org,shell).catch(()=>({instances:[],targets:[]})):Promise.resolve({instances:[],targets:[]}),
 ]);
 if(posts.error||deliveries.error||media.error||analyses.error||retention.error)throw Error('Não foi possível carregar a área de publicação. Verifique a preparação do banco.');
 const retentionRows=(retention.data??[]) as RetentionRecord[];
 const retentionByMediaId:Record<string,{mode:string;state:string;due_at:string|null;deleted_at:string|null}>={};
 for(const row of retentionRows){
  retentionByMediaId[row.media_id]={
   mode:row.mode,
   state:row.state,
   due_at:computeMediaRetentionDueAt(row,posts.data,deliveries.data),
   deleted_at:row.deleted_at??null,
  };
 }
 // Photos of WhatsApp publications are not in the video library: the list needs them to show what went out.
 const listed=new Set(media.data.map(m=>m.id)),loose=[...new Set(posts.data.filter(p=>p.draft?.whatsapp&&p.draft.mediaId&&!listed.has(p.draft.mediaId)).map(p=>p.draft.mediaId as string))];
 const photoRows=loose.length?await client.from('content_pipeline_items').select('id,metadata').eq('organization_id',org).eq('content_type','meta_organic_media').in('id',loose):{data:[],error:null};
 const metaAccounts=readMetaAccountLabels(metaIntegration.error?null:metaIntegration.data);
 const connRows=(connections.error?[]:connections.data??[]) as Array<{provider:string;status:string;accounts?:Array<{id:string;name:string;handle?:string|null}>;selected_account_id?:string|null}>;
 const providerSummary=(provider:SocialProvider):SocialDestinationAccountSummary=>{
  const row=connRows.find(r=>r.provider===provider);
  const connected=row?.status==='connected';
  const accountList=Array.isArray(row?.accounts)?row.accounts:[];
  const selected=row?.selected_account_id?accountList.find(a=>a.id===row.selected_account_id):accountList.length===1?accountList[0]:null;
  const ready=connected&&Boolean(row?.selected_account_id&&selected);
  return {
   target:provider,
   availability:!socialNetworkVisible(provider,shell)?{enabled:false,reason:'X é exclusivo do painel administrativo da ConnectyHub.'}:socialPostingPause(provider,org)?{enabled:false,reason:socialPostingPause(provider,org),paused:true}:socialProviderAvailability(provider,org),
   connected,
   ready,
   accountId:selected?.id??null,
   label:selected?.name??null,
   username:selected?.handle?selected.handle.replace(/^@/,''):null,
   needsSelection:connected&&!ready,
  };
 };
 const primaryWa=whatsappOverview.instances[0]??null;
 const waSummary=(target:'whatsapp_status'|'whatsapp_groups'):SocialDestinationAccountSummary=>({
  target,
  connected:Boolean(primaryWa),
  ready:Boolean(primaryWa),
  accountId:primaryWa?.id??null,
  label:primaryWa?.label??null,
  username:primaryWa?.phoneNumber??null,
  needsSelection:false,
 });
 const channels=whatsappOverview.targets.filter(t=>t.type==='newsletter');
 const accounts:Record<Target,SocialDestinationAccountSummary>={
  instagram:metaAccounts.instagram,
  instagram_story:{...metaAccounts.instagram,target:'instagram_story'},
  facebook:metaAccounts.facebook,
  facebook_story:{...metaAccounts.facebook,target:'facebook_story'},
  threads:providerSummary('threads'),
  x:providerSummary('x'),
  linkedin:providerSummary('linkedin'),
  tiktok:providerSummary('tiktok'),
  youtube:providerSummary('youtube'),
  whatsapp_status:waSummary('whatsapp_status'),
  whatsapp_groups:waSummary('whatsapp_groups'),
  whatsapp_channel:{target:'whatsapp_channel',connected:Boolean(primaryWa),ready:channels.length>0,accountId:channels[0]?.instanceId??null,label:channels.length===1?channels[0].name:null,username:null,needsSelection:false},
 };
 return {
  posts:posts.data,
  deliveries:deliveries.data,
  media:media.data.filter(m=>!m.metadata?.storage_removed_at&&!m.metadata?.social_hidden_from_library&&!retentionRows.some(r=>r.media_id===m.id&&r.state!=='available')).map(m=>({
   retention:retentionByMediaId[m.id]??null,
   id:m.id,title:m.title,url:m.metadata?.storage_url,check:m.metadata?.social_video_check??null,
  })),
  photos:(photoRows.data??[]).filter(p=>String(p.metadata?.content_type??'').startsWith('image/')&&!p.metadata?.storage_removed_at).map(p=>({id:p.id as string,url:p.metadata.storage_url as string})),
  retentionByMediaId,
  accounts,
  whatsapp:whatsappOverview,
  analyses:analyses.data.filter(a=>a.brief?.socialPlatforms?.length),
  tariff:tariffs?.find(t=>t.feature==='media_video_analysis')??null,
  facebookVideoEnabled:process.env.FACEBOOK_VIDEO_PUBLISHING_ENABLED==='true',
  metaPaused:metaFeatureLaunchPaused,
  resumableUploads:largeUploadsEnabled(org),
 };
}
/** The photos of a post that has no video, in the order they go. */
const photoFiles=async(client:SupabaseClient,org:string,draft:SocialDraft)=>{
 const files=await whatsappFiles(client,org,[draft.mediaId,...draft.gallery??[]]);
 if(!files.length||files.some(f=>f.type!=='image'))throw Error('Aqui entram só fotos.');
 return files;
};
const whatsappMediaIds=(draft:SocialDraft)=>[draft.mediaId,...(draft.whatsapp?.gallery??[])];
export async function saveSocialDraft(client:SupabaseClient,org:string,user:string,raw:unknown,id?:string,revision?:number,shell:SocialShell='client',newId?:string){
 const draft=parseSocialDraft(raw);
 if(draft.targets.some(target=>!socialNetworkVisible(target,shell)))throw Error('X é exclusivo do painel administrativo da ConnectyHub.');
 const paused=draft.targets.map(t=>socialPostingPause(t,org)).find(Boolean);if(paused)throw Error(paused);
 if(draft.targets.includes('x')){const availability=socialProviderAvailability('x',org);if(!availability.enabled)throw Error(availability.reason!);}
 if(draft.targets.every(isWhatsapp))await whatsappFiles(client,org,whatsappMediaIds(draft));
 else if(draft.gallery)await photoFiles(client,org,draft);
 else for(const id of new Set([draft.mediaId,...Object.values(draft.mediaIds??{})]))await socialMedia(client,org,id);
 if(id){
  if(!Number.isInteger(revision))throw Error('Atualize a versão do rascunho.');
  const r=await client.from('social_posts').update({draft,revision:revision!+1,timezone:draft.timezone,approved_at:null,approved_by:null,updated_at:new Date().toISOString()}).eq('organization_id',org).eq('id',id).eq('revision',revision!).eq('state','draft').select('id,revision').maybeSingle();
  if(r.error||!r.data)throw Error('O rascunho mudou ou já foi aprovado. Atualize a página.');return r.data;
 }
 const r=await client.from('social_posts').insert({id:newId??randomUUID(),organization_id:org,created_by:user,draft,timezone:draft.timezone}).select('id,revision').single();
 if(r.error)throw Error('Não foi possível salvar o rascunho.');return r.data;
}
export async function reviewSocialDestinations(client:SupabaseClient,org:string,id:string,shell:SocialShell='client'){
 const post=await client.from('social_posts').select('draft,state').eq('organization_id',org).eq('id',id).single();
 if(post.error||post.data.state!=='draft')throw Error('Selecione um rascunho desta empresa.');
 const draft=parseSocialDraft(post.data.draft),results=[];
 const hasMeta=draft.targets.some(t=>t==='facebook'||t==='facebook_story'||t==='instagram'||t==='instagram_story');
 const hasWhatsapp=draft.targets.some(t=>t==='whatsapp_status'||t==='whatsapp_groups'||t==='whatsapp_channel');
 let metaLabels:ReturnType<typeof readMetaAccountLabels>|null=null;
 if(hasMeta){
  const metaRow=await Promise.resolve().then(()=>{
   const q=client.from('organization_integrations').select('status,external_account_label,metadata').eq('organization_id',org).eq('provider_id','meta-ads');
   return typeof q.maybeSingle==='function'?q.maybeSingle():q.single();
  }).catch(()=>({error:true,data:null}));
  metaLabels=readMetaAccountLabels(metaRow.error?null:metaRow.data);
 }
 // Any connected number can publish, with or without an agent answering on it.
 const waPlaces:{target:Target;accountId:string;label:string}[]=[];
 if(hasWhatsapp){
  const wa=await listWhatsappPublishingOverview(client,org,shell),choice=draft.whatsapp??{};
  if(!wa.instances.length)throw Error('Conecte uma instância WhatsApp antes de publicar em Status, Grupos ou Canais.');
  const numbers=(ids:string[])=>ids.map(id=>{const found=wa.instances.find(i=>i.id===id);if(!found)throw Error('Um dos números de WhatsApp escolhidos não está mais conectado.');return found;});
  if(draft.targets.includes('whatsapp_status'))for(const n of numbers(choice.statusIds??[choice.instanceId??wa.instances[0].id]))waPlaces.push({target:'whatsapp_status',accountId:n.id,label:`WhatsApp · ${n.label}`});
  for(const [target,ids] of [['whatsapp_groups',choice.targetIds],['whatsapp_channel',choice.channelIds]] as const){
   if(!draft.targets.includes(target))continue;
   const places=(ids??[]).map(id=>wa.targets.find(t=>t.id===id&&(target==='whatsapp_groups'||t.type==='newsletter')));
   if(!places.length||places.some(p=>!p))throw Error(target==='whatsapp_groups'?'Selecione grupos ou canais da instância WhatsApp conectada.':'Selecione um canal que este WhatsApp administra.');
   for(const n of numbers([...new Set(places.map(p=>p!.instanceId))])){
    const mine=places.filter(p=>p!.instanceId===n.id).map(p=>p!.name);
    waPlaces.push({target,accountId:n.id,label:`WhatsApp · ${n.label} · ${target==='whatsapp_groups'?`${mine.length} grupo(s)`:mine.join(', ')}`});
   }
  }
 }
 for(const target of draft.targets){
  if(isSocialProvider(target)){
   if(!socialNetworkVisible(target,shell))throw Error('X é exclusivo do painel administrativo da ConnectyHub.');
   const paused=socialPostingPause(target,org);if(paused)throw Error(paused);
   const availability=socialProviderAvailability(target,org);if(!availability.enabled)throw Error(availability.reason!);
   const r=await client.from('social_connections').select('id,status,accounts,selected_account_id').eq('organization_id',org).eq('provider',target).single();
   const account=r.data?.accounts?.find((a:{id:string})=>a.id===r.data?.selected_account_id);
   if(r.error||r.data.status!=='connected'||!account)throw Error(`Selecione a conta ${target} em Contas conectadas.`);
   results.push({target,accountId:account.id as string,connectionId:r.data.id as string,label:account.name as string});
  }else if(target==='whatsapp_status'||target==='whatsapp_groups'||target==='whatsapp_channel'){
   results.push(...waPlaces.filter(p=>p.target===target).map(p=>({...p,connectionId:null})));
  }else{
   const isFb=target==='facebook'||target==='facebook_story';
   const config=await loadMetaOrganicCredentials(client,org),accountId=isFb?config.pageId:config.instagramBusinessId;
   if(!accountId)throw Error('Selecione os ativos Meta.');
   const friendly=isFb?metaLabels?.facebook.label:metaLabels?.instagram.label;
   results.push({target,accountId,connectionId:null,label:friendly?`${isFb?'Facebook':'Instagram'} · ${friendly}`:`${isFb?'Facebook':'Instagram'} · ${accountId}`});
  }
 }return results;
}
export async function approveSocialPost(client:SupabaseClient,org:string,user:string,id:string,revision:number,when:unknown,reviewed:unknown,shell:SocialShell='client'){
 await assertOrganicPublishingAccess(client,org);await assertPublishingContract(org,client);
 const post=await client.from('social_posts').select('draft,revision,state').eq('organization_id',org).eq('id',id).single();
 if(post.error||post.data.state!=='draft'||post.data.revision!==revision)throw Error('O rascunho mudou. Confira antes de aprovar.');
 const draft=parseSocialDraft(post.data.draft);
 let scheduled:string|null=null;
 if(when){if(typeof when!=='string'||!Number.isFinite(Date.parse(when))||Date.parse(when)<Date.now()+60000||Date.parse(when)>Date.now()+28*86400000)throw Error('Agende entre um minuto e 28 dias no futuro.');scheduled=new Date(when).toISOString();}
 const deliveries=[];
 const expected=await reviewSocialDestinations(client,org,id,shell);
 if(!Array.isArray(reviewed)||expected.length!==reviewed.length||expected.some(e=>!reviewed.some(r=>r.target===e.target&&r.accountId===e.accountId&&r.connectionId===e.connectionId)))throw Error('As contas de destino mudaram. Revise novamente.');
 for(const target of draft.targets){
  if(isWhatsapp(target)){
   const files=await whatsappFiles(client,org,draft.mediaIds?.[target]?[draft.mediaIds[target]!]:whatsappMediaIds(draft));
   if(files[0]?.type==='video'){const blocks=videoBlocks(await checkStoredVideo(client,org,files[0].id),target,draft.facebookFormat,!draft.mediaIds?.[target]);if(blocks.length)throw Error(blocks.join(' '));}
   for(const e of expected.filter(e=>e.target===target)){await loadAuthorizedWhatsappInstance(client,org,e.accountId,shell==='admin');deliveries.push({target,accountId:e.accountId});}
   continue;
  }
  if(draft.gallery&&isSocialProvider(target)){
   await photoFiles(client,org,draft);
   const connection=await socialToken(client,org,target);
   if(!expected.some(e=>e.target===target&&e.accountId===connection.accountId&&e.connectionId===connection.connectionId))throw Error('A conta mudou durante a revisão. Confira novamente.');
   deliveries.push({target,accountId:connection.accountId,connectionId:connection.connectionId});
   continue;
  }
  const check=await checkStoredVideo(client,org,destinationMediaId(draft,target));
  if(target==='facebook'&&draft.facebookFormat==='video'&&process.env.FACEBOOK_VIDEO_PUBLISHING_ENABLED!=='true')throw Error('Vídeo convencional Facebook aguarda homologação. Escolha Reels ou outro destino.');
  if(target==='instagram'&&typeof draft.instagram?.thumbOffsetMs==='number'&&draft.instagram.thumbOffsetMs>Math.floor(check.duration*1000))throw Error('O quadro escolhido para a capa do Instagram ultrapassa a duração do vídeo.');
  if(typeof draft.trims?.[target]?.startSec==='number'&&draft.trims[target]!.startSec>Math.max(0,check.duration-3))throw Error('O início do corte ultrapassa a duração disponível do vídeo.');
  const allowAutoAdapt=!draft.mediaIds?.[target];
  if(target==='facebook'&&draft.facebookFormat==='video'&&draft.facebook?.isAiGenerated)throw Error('O rótulo de IA está disponível em Reels. Para vídeo completo com esse rótulo, publique pelo Meta Business Suite.');
  const blocks=videoBlocks(check,target,draft.facebookFormat,allowAutoAdapt);if(blocks.length)throw Error(blocks.join(' '));
  if(isSocialProvider(target)){
   const connection=await socialToken(client,org,target);
   if(!expected.some(e=>e.target===target&&e.accountId===connection.accountId&&e.connectionId===connection.connectionId))throw Error('A conta mudou durante a revisão. Confira novamente.');
   if(target==='tiktok'){if(draft.tiktok.accountId!==connection.accountId)throw Error('Carregue as opções atuais e confirme a conta TikTok.');validateCreator(draft,await creatorInfo(connection.token),check);}
   deliveries.push({target,accountId:connection.accountId,connectionId:connection.connectionId});
  }else{
   if(metaFeatureLaunchPaused)throw Error('A publicação Meta ainda aguarda liberação. Desmarque as redes Meta para testar as demais.');
   const isFb=target==='facebook'||target==='facebook_story';
   const config=await loadMetaOrganicCredentials(client,org),accountId=isFb?config.pageId:config.instagramBusinessId;
   if(!accountId)throw Error('Selecione a Página e o Instagram em Contas conectadas.');
   if(!expected.some(e=>e.target===target&&e.accountId===accountId))throw Error('O ativo Meta mudou durante a revisão.');deliveries.push({target,accountId});
  }
 }
 await keepPostComments(client,org,id,draft.title,draft.targets,draft.comments);
 const result=await client.rpc('approve_social_post',{p_org:org,p_id:id,p_revision:revision,p_actor:user,p_deliveries:deliveries,p_when:scheduled});
 if(result.error&&isDuplicateError(result.error))throw Error(duplicateMessage);
 if(result.error)throw Error('A publicação mudou ou já foi aprovada. Atualize o histórico.');
 return {message:scheduled?'Publicação agendada.':'Publicação aprovada e colocada na fila.'};
}
export async function analyzeSocialVideo(client:SupabaseClient,org:string,user:string,mediaId:string){
 const check=await checkStoredVideo(client,org,mediaId);
 if((check.sizeBytes??0)>100*1024*1024)throw Error('A análise com IA aceita vídeos de até 100 MB nesta etapa. A publicação e a verificação técnica continuam disponíveis.');
 // The same file uses the same request identity across all four platforms and across retries.
 const analysisPlatforms=['instagram','facebook','tiktok','youtube'];
 const brief={...parseCreativeBrief({mode:'analysis',mediaId,prompt:'Avalie este vídeo para publicação orgânica em Instagram Reels, Facebook Reels, TikTok e YouTube. Não crie roteiro.',goal:'Publicação orgânica multiplataforma'}),socialPlatforms:analysisPlatforms};
 const existing=await client.from('meta_creative_jobs').select('id').eq('organization_id',org).eq('mode','analysis').contains('brief',{mediaId,socialPlatforms:analysisPlatforms}).order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(existing.error)throw Error('Não foi possível consultar as análises existentes.');
 // A deterministic UUID serializes concurrent requests, even from separate browser tabs.
 const {createHash}=await import('node:crypto');const h=createHash('sha256').update(`${org}:${mediaId}:social-video-v1`).digest('hex');
 const id=existing.data?.id??`${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;
 await runCreativeJob(client,org,user,id,brief);return {message:'Análise disponível no diagnóstico do vídeo.'};
}
/** Its numbers start to be read in the next minutes. A story already on the air never fails because of this. */
const wake=async(client:SupabaseClient,d:Delivery)=>{if(d.target==='instagram_story'||d.target==='facebook_story')await import('./stories').then(m=>m.wakeStories(client,d.organization_id,d.target)).catch(()=>undefined);};
export async function processSocialDeliveries(){
 const client=createServiceClient();
 const claimed=await client.rpc('claim_social_deliveries',{p_limit:4});
 if(claimed.error)throw Error('Fila social indisponível.');
 const republished:Republished[]=[];
 const results=await Promise.all(((claimed.data??[]) as Delivery[]).map(async d=>{
  const save=async(progress:Progress,extra:Record<string,unknown>={})=>{
   const r=await client.from('social_deliveries').update({progress,updated_at:new Date().toISOString(),...extra}).eq('organization_id',d.organization_id).eq('id',d.id).eq('lease_id',d.lease_id).eq('status','processing').select('id').maybeSingle();
   if(r.error||!r.data)throw Error('Não foi possível registrar o progresso.');
  };
  // Scheduled before the pause: it leaves the queue without calling the network. One already started goes on to its end.
  const paused=!Object.keys(d.progress??{}).length&&socialPostingPause(d.target,d.organization_id);
  if(paused){await save(d.progress,{status:'cancelled',error_message:paused,lease_id:null,lease_until:null});return {id:d.id,status:'cancelled'};}
  try{
   await assertOrganicPublishingAccess(client,d.organization_id);await assertPublishingContract(d.organization_id,client);
   const post=await client.from('social_posts').select('draft,state,created_by').eq('id',d.post_id).eq('organization_id',d.organization_id).single();
   if(post.error||post.data.state!=='approved')throw new PublishError('A publicação não está aprovada.');
   const draft=parseSocialDraft(post.data.draft);
   // Only before the first send: later rounds follow what this network already received.
   if(draft.origin?.length&&Object.keys(d.progress??{}).every(k=>k==='adaptedMediaId'||(k==='parts'&&!d.progress.parts?.index)))await assertContentFree(client,d.organization_id,draft.origin,d.target,d.post_id).catch(e=>{throw new PublishError(e instanceof Error?e.message:'Não foi possível conferir a rede.',!(e instanceof Error&&e.message===duplicateMessage));});
   const files=draft.gallery?await photoFiles(client,d.organization_id,draft):isWhatsapp(d.target)&&!draft.mediaIds?.[d.target]?await whatsappFiles(client,d.organization_id,whatsappMediaIds(draft)):null;
   if(files&&files[0]?.type!=='video'){
    // Photos, a text, a list or a poll: there is no video to check, adapt or cut.
    const sent=await advanceSocialDelivery({client,delivery:d,draft,media:null,files,save});
    await save(d.progress,{status:sent.done?'published':'processing',provider_id:sent.id??null,result_url:draft.gallery?sent.url??null:null,error_message:null,lease_id:null,lease_until:null,...(draft.gallery?{next_attempt_at:new Date(Date.now()+15000).toISOString()}:{})});
    if(draft.gallery&&sent.done&&sent.id&&draft.origin?.length)republished.push({organizationId:d.organization_id,userId:post.data.created_by,origin:draft.origin,published:{network:d.target,id:sent.id,accountId:d.account_id}});
    return {id:d.id,status:sent.done?'published':'processing'};
   }
   let media=await socialMedia(client,d.organization_id,destinationMediaId(draft,d.target));
   if(!media.check||videoBlocks(media.check,d.target,draft.facebookFormat,true).length)throw new PublishError('O vídeo exige nova validação técnica.');
   const split=Boolean(draft.parts?.includes(d.target)&&canSplit(media.check,d.target));
   if(split&&!d.progress.parts){const cuts=await planVideoCuts(media,d.target);d.progress.parts={index:0,total:cuts.length-1,cuts,ids:[]};await save(d.progress);}
   const parts=split?d.progress.parts!:null;
   if(d.progress.adaptedMediaId){
    media=await socialMedia(client,d.organization_id,d.progress.adaptedMediaId);
   }else if(typeof ensureAdaptedVideoForDelivery==='function'&&autoAdaptSpec(media.check,d.target,draft.facebookFormat)){
    media=await ensureAdaptedVideoForDelivery({
     client,
     organizationId:d.organization_id,
     userId:String(post.data.created_by??d.organization_id),
     postId:d.post_id,
     target:d.target,
     media,
     facebookFormat:draft.facebookFormat,
     ...(parts?{startSec:parts.cuts[parts.index],part:{number:parts.index+1,seconds:parts.cuts[parts.index+1]-parts.cuts[parts.index]}}:{startSec:draft.trims?.[d.target]?.startSec}),
    });
    d.progress.adaptedMediaId=media.id;
    await save(d.progress);
   }
   if(!media.check||videoBlocks(media.check,d.target,draft.facebookFormat,false).length)throw new PublishError('O vídeo adaptado exige nova validação técnica.');
   if(Date.now()-Date.parse(d.created_at)>100*86400000||d.attempts>200)throw Error('O acompanhamento excedeu o limite. Confira o resultado na plataforma.');
   let result=await advanceSocialDelivery({client,delivery:d,draft,media,save});
   if(parts&&result.done){
    // The next part starts only after this one is live, so they always appear in order.
    parts.ids.push(String(result.id??''));parts.url??=result.url??null;if(!parts.index)await wake(client,d);
    if(parts.index+1<parts.total){
     parts.index++;delete d.progress.adaptedMediaId;delete d.progress.meta;delete d.progress.whatsapp;
     await save(d.progress,{status:'processing',error_message:null,attempts:0,lease_id:null,lease_until:null,next_attempt_at:new Date().toISOString()});
     return {id:d.id,status:'processing'};
    }
    result={done:true,id:parts.ids[0]||null,url:parts.url??null};
   }
   await save(d.progress,{status:result.done?'published':'processing',provider_id:result.id??null,result_url:result.url??null,error_message:null,lease_id:null,lease_until:null,next_attempt_at:new Date(Date.now()+(d.target==='tiktok'?15000:60000)).toISOString()});
   if(result.done&&!parts)await wake(client,d);
   if(result.done&&result.id&&draft.origin?.length)republished.push({organizationId:d.organization_id,userId:post.data.created_by,origin:draft.origin,published:{network:d.target,id:result.id,accountId:d.account_id}});
   return {id:d.id,status:result.done?'published':'processing'};
  }catch(error){
   if(error instanceof PublishError&&error.restartSafe)d.progress={phase:'ready',previousIds:[...(d.progress.previousIds??[]),d.progress.publishId??d.progress.videoId??''].filter(Boolean)};
   const uncertain=d.progress.extended?.phase==='sending'||d.progress.phase==='sending'||d.progress.meta?.phase==='sending'||d.progress.facebookVideo?.phase==='sending'||d.progress.whatsapp?.phase==='sending';
   const resumable=Boolean(d.progress.extended?.mediaId||d.progress.extended?.photoIds?.length||d.progress.session||d.progress.publishId||d.progress.videoId||d.progress.facebookVideo?.id||(d.progress.meta&&d.progress.meta.phase!=='sending'));
   const retry=!uncertain&&d.attempts<200&&(error instanceof PublishError?error.retryable:resumable);
   const status=uncertain?'uncertain':retry?'processing':'failed';
   const inParts=d.progress.parts,message=(inParts?`Parte ${inParts.index+1} de ${inParts.total}: `:'')+(error instanceof Error?error.message:'Não foi possível concluir o envio.');
   await save(d.progress,{status,error_message:message.slice(0,500),lease_id:null,lease_until:null,next_attempt_at:new Date(Date.now()+Math.min(3600000,60000*2**Math.min(d.attempts,6))).toISOString()});
   return {id:d.id,status};
  }
 }));
 // One at a time: two networks of the same content join the same group.
 for(const item of republished)await joinOriginGroup(client,item);
 return results;
}
