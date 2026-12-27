import { videoCompatibility } from './video-capabilities';
import { parseContentOrigin, type ContentReference } from './content-groups-model';
import { isMoment } from './video-parts';
export const targets = [
 'instagram',
 'instagram_story',
 'facebook',
 'facebook_story',
 'threads',
 'x',
 'linkedin',
 'tiktok',
 'youtube',
 'whatsapp_status',
 'whatsapp_groups',
 'whatsapp_channel',
] as const;
export type Target = typeof targets[number];
export const targetLabels: Record<Target,string> = {
 instagram: 'Instagram Reels',
 instagram_story: 'Instagram Stories',
 facebook: 'Facebook Reels',
 facebook_story: 'Facebook Stories',
 threads: 'Threads',
 x: 'X',
 linkedin: 'LinkedIn',
 tiktok: 'TikTok',
 youtube: 'YouTube',
 whatsapp_status: 'WhatsApp Status',
 whatsapp_groups: 'WhatsApp Grupos',
 whatsapp_channel: 'Canal do WhatsApp',
};
export const youtubeCategories = [
 { id: '22', label: 'Pessoas e blogs' },
 { id: '24', label: 'Entretenimento' },
 { id: '26', label: 'Estilo e instruções' },
 { id: '27', label: 'Educação' },
 { id: '28', label: 'Ciência e tecnologia' },
 { id: '10', label: 'Música' },
 { id: '17', label: 'Esportes' },
 { id: '20', label: 'Jogos' },
 { id: '23', label: 'Comédia' },
 { id: '25', label: 'Notícias e política' },
 { id: '1', label: 'Filmes e animação' },
 { id: '2', label: 'Automóveis e veículos' },
 { id: '15', label: 'Animais' },
 { id: '19', label: 'Viagens e eventos' },
] as const;
const youtubeCategoryIds = new Set<string>(youtubeCategories.map(c => c.id));
export type VideoCheck = { version: 1 | 2; duration: number; width: number; height: number; fps: number; videoCodec: string; audioCodec: string | null; sha256: string; warnings: string[]; sizeBytes?: number; videoBitrate?: number; rotation?: number; encodedWidth?: number; encodedHeight?: number };
export type SocialDraft = {
 mediaId: string; title: string; caption: string; hashtags?: string; targets: Target[];
 captions: Partial<Record<Target,string>>; mediaIds?: Partial<Record<Target,string>>; titles?: Partial<Record<Target,string>>;
 trims?: Partial<Record<Target,{ startSec: number }>>;
 /** Stories and Status that receive the whole video, one part after the other, instead of only one cut. */
 parts?: Target[];
 facebookFormat?: 'reel'|'video';
 facebook?: { isAiGenerated?: boolean };
 instagram?: { shareToFeed?: boolean; thumbOffsetMs?: number };
 /** targetIds are groups; older drafts may still carry a channel there. */
 whatsapp?: { instanceId?: string; targetIds?: string[]; channelIds?: string[] };
 youtube: { privacy: 'private'|'unlisted'|'public'; madeForKids: boolean; synthetic: boolean; paidPromotion?: boolean; categoryId?: string; tags?: string[] };
 tiktok: { privacy: string; comments: boolean; duet: boolean; stitch: boolean; ownBrand: boolean; branded: boolean; consent: boolean; accountId?: string; isAigc?: boolean; coverTimestampMs?: number };
 timezone: string;
 /** Already published posts with this same content: the new one joins their group when it goes live. */
 origin?: ContentReference[];
};
export type CreatorInfo = {privateOnlyUntilAudit?:boolean;creator_username:string;creator_nickname:string;privacy_level_options:string[];comment_disabled:boolean;duet_disabled:boolean;stitch_disabled:boolean;max_video_post_duration_sec:number};

export function composeCaptionWithHashtags(caption: string, hashtags?: string): string {
 const body = caption.trimEnd();
 const tags = (hashtags ?? '').trim();
 if (!tags) return caption;
 if (!body) return tags;
 return body.includes(tags) ? body : `${body}\n\n${tags}`;
}

export function composeNetworkCaption(draft: Pick<SocialDraft, 'caption' | 'hashtags' | 'captions'>, target: Target): string {
 if (draft.captions?.[target] !== undefined) return draft.captions[target]!;
 return composeCaptionWithHashtags(draft.caption, draft.hashtags);
}

function parseCoverMs(value: unknown, label: string): number | undefined {
 if (value === undefined || value === null) return undefined;
 if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 3_600_000) throw Error(`${label} inválido.`);
 return Math.floor(value);
}

/** YouTube counts separators and implicit quotes around tags containing spaces. */
export function youtubeTags(value: unknown): string[] | undefined {
 if(value===undefined)return undefined;
 if(!Array.isArray(value)||value.some(v=>typeof v!=='string'||/[<>\r\n]/.test(v)))throw Error('Informe tags válidas do YouTube, separadas por vírgula.');
 const tags=[...new Set((value as string[]).map(v=>v.trim()).filter(Boolean))];
 const length=tags.reduce((n,t)=>n+t.length+(t.includes(' ')?2:0),Math.max(0,tags.length-1));
 if(length>500)throw Error('As tags do YouTube excedem 500 caracteres, incluindo separadores e aspas de termos com espaços.');
 return tags;
}
export function captionIssue(target: Target, text: string) {
 if(target==='instagram_story'||target==='facebook_story')return null;
 const limit = target==='threads'?500:target==='x'?280:target==='linkedin'?3000:target==='instagram'||target==='tiktok'||target==='whatsapp_status'||target==='whatsapp_groups'||target==='whatsapp_channel'?2200:5000;
 if(target==='youtube'&&(new TextEncoder().encode(text).length>5000||/[<>]/.test(text)))return 'A descrição do YouTube aceita até 5.000 bytes UTF-8, sem < ou >. Acentos e emojis podem ocupar mais de um byte.';
 return text.length>limit?`A legenda de ${targetLabels[target]} deve ter até ${limit} caracteres.`:null;
}
export function parseSocialDraft(raw: unknown): SocialDraft {
 const b = raw as SocialDraft;
 if (!b || !/^[a-f0-9-]{36}$/i.test(b.mediaId ?? '') || typeof b.title!=='string' || !b.title.trim() || b.title.length>100 || /[<>]/.test(b.title)) throw Error('Informe o vídeo e um título de até 100 caracteres, sem < ou >.');
 if(typeof b.caption!=='string'||b.caption.length>5000)throw Error('Legenda inválida (até 5.000 caracteres).');
 if(b.hashtags!==undefined&&(typeof b.hashtags!=='string'||b.hashtags.length>1000))throw Error('Hashtags inválidas (até 1.000 caracteres).');
 const hashtags = typeof b.hashtags === 'string' && b.hashtags.trim() ? b.hashtags.trim() : undefined;
 if(!Array.isArray(b.targets)||!b.targets.length||b.targets.some(t=>!targets.includes(t))||new Set(b.targets).size!==b.targets.length)throw Error('Escolha as redes para esta publicação.');
 if(typeof b.timezone!=='string'||!b.timezone||b.timezone.length>80)throw Error('Escolha um fuso horário.');
 try { new Intl.DateTimeFormat('pt-BR',{timeZone:b.timezone}).format(); } catch {throw Error('Fuso horário inválido.');}
 const captions: Partial<Record<Target,string>>={};
 for(const t of b.targets){
  const text=b.captions?.[t]!==undefined?b.captions[t]!:composeCaptionWithHashtags(b.caption,hashtags);
  if(typeof text!=='string')throw Error('Legenda inválida.');
  const issue=captionIssue(t,text);if(issue)throw Error(issue);
  if(b.captions?.[t]!==undefined)captions[t]=text;
 }
 if(b.targets.includes('youtube')&&(!['private','unlisted','public'].includes(b.youtube?.privacy)||typeof b.youtube?.madeForKids!=='boolean'||typeof b.youtube?.synthetic!=='boolean'))throw Error('Defina privacidade, público infantil e conteúdo sintético do YouTube.');
 if(b.youtube?.paidPromotion!==undefined&&typeof b.youtube.paidPromotion!=='boolean')throw Error('Defina se o vídeo do YouTube contém promoção paga.');
 if(b.youtube?.categoryId!==undefined&&(typeof b.youtube.categoryId!=='string'||!youtubeCategoryIds.has(b.youtube.categoryId)))throw Error('Escolha uma categoria válida do YouTube.');
 const tags=youtubeTags(b.youtube?.tags);
 const tt=b.tiktok;
 if(b.targets.includes('tiktok')&&(!tt||typeof tt.privacy!=='string'||['comments','duet','stitch','ownBrand','branded','consent'].some(k=>typeof tt[k as keyof typeof tt]!=='boolean')))throw Error('Defina as opções do TikTok.');
 if(tt?.isAigc!==undefined&&typeof tt.isAigc!=='boolean')throw Error('Defina se o conteúdo do TikTok foi gerado por IA.');
 const tiktokCoverMs=parseCoverMs(tt?.coverTimestampMs,'Quadro da capa do TikTok');
 const ig=b.instagram;
 if(ig!==undefined&&(typeof ig!=='object'||ig===null||(ig.shareToFeed!==undefined&&typeof ig.shareToFeed!=='boolean')))throw Error('Opções do Instagram inválidas.');
 const igThumbOffsetMs=parseCoverMs(ig?.thumbOffsetMs,'Quadro da capa do Instagram');
 const fb=b.facebook;
 if(fb!==undefined&&(typeof fb!=='object'||fb===null||(fb.isAiGenerated!==undefined&&typeof fb.isAiGenerated!=='boolean')))throw Error('Opções do Facebook inválidas.');
 const wa=b.whatsapp;
 if(wa!==undefined&&(typeof wa!=='object'||wa===null))throw Error('Opções do WhatsApp inválidas.');
 const waInstanceId=typeof wa?.instanceId==='string'&&wa.instanceId.trim()?wa.instanceId.trim():undefined;
 if(waInstanceId&&!/^[a-f0-9-]{36}$/i.test(waInstanceId))throw Error('Instância WhatsApp inválida.');
 const waIds=(value:unknown):string[]|undefined=>{
  if(value===undefined)return undefined;
  if(!Array.isArray(value)||value.length>50||value.some(id=>typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)))throw Error('Selecione grupos ou canais válidos do WhatsApp.');
  return [...new Set(value as string[])];
 };
 const waTargetIds=waIds(wa?.targetIds),waChannelIds=waIds(wa?.channelIds);
 if(b.targets.includes('whatsapp_groups')&&!waTargetIds?.length)throw Error('Selecione pelo menos um grupo ou canal do WhatsApp.');
 if(b.targets.includes('whatsapp_channel')&&!waChannelIds?.length)throw Error('Selecione o canal do WhatsApp.');
 const mediaIds:Partial<Record<Target,string>>={},titles:Partial<Record<Target,string>>={},trims:Partial<Record<Target,{startSec:number}>>={};
 for(const target of b.targets){
  const id=b.mediaIds?.[target],title=b.titles?.[target],trim=b.trims?.[target];
  if(id!==undefined){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))throw Error('Arquivo específico inválido.');mediaIds[target]=id;}
  if(title!==undefined){if(typeof title!=='string'||!title.trim()||title.length>100||/[<>]/.test(title))throw Error('Título específico inválido.');titles[target]=title.trim();}
  if(trim!==undefined){
   if(!trim||typeof trim!=='object'||typeof trim.startSec!=='number'||!Number.isFinite(trim.startSec)||trim.startSec<0||trim.startSec>3600)throw Error('Ponto inicial do corte inválido.');
   trims[target]={startSec:Math.round(trim.startSec*10)/10};
  }
 }
 if(b.parts!==undefined&&(!Array.isArray(b.parts)||b.parts.some(t=>!isMoment(t))))throw Error('A divisão em partes vale para Stories e Status.');
 const parts=[...new Set(b.parts??[])].filter(t=>b.targets.includes(t));
 if(b.facebookFormat!==undefined&&!['reel','video'].includes(b.facebookFormat))throw Error('Formato Facebook inválido.');
 return {
  facebookFormat:b.facebookFormat??'reel',
  ...(fb?{facebook:{...(fb.isAiGenerated!==undefined?{isAiGenerated:fb.isAiGenerated}:{})}}:{}),
  ...(ig?{instagram:{...(ig.shareToFeed!==undefined?{shareToFeed:ig.shareToFeed}:{}),...(igThumbOffsetMs!==undefined?{thumbOffsetMs:igThumbOffsetMs}:{})}}:{}),
  ...(waInstanceId||waTargetIds||waChannelIds?{whatsapp:{...(waInstanceId?{instanceId:waInstanceId}:{}),...(waTargetIds?{targetIds:waTargetIds}:{}),...(waChannelIds?{channelIds:waChannelIds}:{})}}:{}),
  ...(Object.keys(trims).length?{trims}:{}),
  ...(parts.length?{parts}:{}),
  ...(b.origin!==undefined?{origin:parseContentOrigin(b.origin)}:{}),
  mediaId:b.mediaId,title:b.title.trim(),caption:b.caption,...(hashtags?{hashtags}:{}),targets:b.targets,captions,mediaIds,titles,timezone:b.timezone,
  youtube:{...(b.youtube??{privacy:'private',madeForKids:false,synthetic:false}),...(tags!==undefined?{tags}:{})},
  tiktok:tt?{...tt,...(tiktokCoverMs!==undefined?{coverTimestampMs:tiktokCoverMs}:{})}:{privacy:'',comments:false,duet:false,stitch:false,ownBrand:false,branded:false,consent:false},
 };
}
export const destinationMediaId=(draft:SocialDraft,target:Target)=>draft.mediaIds?.[target]??draft.mediaId;
export function videoBlocks(check: VideoCheck, target: Target, facebookFormat:'reel'|'video'='reel', allowAutoAdapt=false): string[] {
 return videoCompatibility(check,target,null,facebookFormat,{allowAutoAdapt}).blocks;
}
export function validateCreator(draft: SocialDraft,info: CreatorInfo,check: VideoCheck){
 const t=draft.tiktok;
 if(!t.consent)throw Error('Confirme os termos e autorize o envio ao TikTok.');
 if(!info.privacy_level_options.includes(t.privacy))throw Error('A privacidade disponível no TikTok mudou. Revise a publicação.');
 if(check.duration>info.max_video_post_duration_sec)throw Error('O vídeo excede a duração permitida para esta conta TikTok.');
 if(typeof t.coverTimestampMs==='number'&&t.coverTimestampMs>Math.floor(check.duration*1000))throw Error('O quadro escolhido para a capa do TikTok ultrapassa a duração do vídeo.');
 if((t.comments&&info.comment_disabled)||(t.duet&&info.duet_disabled)||(t.stitch&&info.stitch_disabled))throw Error('As permissões de interação do TikTok mudaram. Revise as opções.');
 if(t.branded&&t.privacy==='SELF_ONLY')throw Error('Conteúdo de parceria paga não pode ser privado no TikTok.');
}
export function postStatus(deliveries: {status:string}[],state:string){
 if(state==='draft')return 'Rascunho';if(state==='cancelled')return 'Cancelada';
 if(deliveries.length&&deliveries.every(d=>d.status==='published'))return 'Publicada';
 if(deliveries.some(d=>d.status==='published'))return 'Publicação parcial';
 if(deliveries.some(d=>d.status==='uncertain'))return 'Conferência necessária';
 if(deliveries.some(d=>d.status==='processing'))return 'Processando';
 if(deliveries.some(d=>d.status==='queued'))return 'Na fila';return 'Falha';
}
