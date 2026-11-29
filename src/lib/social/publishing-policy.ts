import { videoCompatibility } from './video-capabilities';
export const targets = ['instagram','facebook','tiktok','youtube'] as const;
export type Target = typeof targets[number];
export const targetLabels: Record<Target,string> = { instagram:'Instagram Reels',facebook:'Facebook Reels',tiktok:'TikTok',youtube:'YouTube' };
export type VideoCheck = { version: 1 | 2; duration: number; width: number; height: number; fps: number; videoCodec: string; audioCodec: string | null; sha256: string; warnings: string[]; sizeBytes?: number; videoBitrate?: number; rotation?: number; encodedWidth?: number; encodedHeight?: number };
export type SocialDraft = { mediaId: string; title: string; caption: string; targets: Target[]; captions: Partial<Record<Target,string>>; mediaIds?: Partial<Record<Target,string>>; titles?: Partial<Record<Target,string>>;
 facebookFormat?: 'reel'|'video';
 youtube: {privacy: 'private'|'unlisted'|'public'; madeForKids: boolean; synthetic: boolean; tags?: string[]};
 tiktok: {privacy: string; comments: boolean; duet: boolean; stitch: boolean; ownBrand: boolean; branded: boolean; consent: boolean; accountId?:string}; timezone: string };
export type CreatorInfo = {creator_username:string;creator_nickname:string;privacy_level_options:string[];comment_disabled:boolean;duet_disabled:boolean;stitch_disabled:boolean;max_video_post_duration_sec:number};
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
 const limit = target==='instagram'||target==='tiktok'?2200:5000;
 if(target==='youtube'&&(new TextEncoder().encode(text).length>5000||/[<>]/.test(text)))return 'A descrição do YouTube aceita até 5.000 bytes UTF-8, sem < ou >. Acentos e emojis podem ocupar mais de um byte.';
 return text.length>limit?`A legenda de ${targetLabels[target]} deve ter até ${limit} caracteres.`:null;
}
export function parseSocialDraft(raw: unknown): SocialDraft {
 const b = raw as SocialDraft;
 if (!b || !/^[a-f0-9-]{36}$/i.test(b.mediaId ?? '') || typeof b.title!=='string' || !b.title.trim() || b.title.length>100 || /[<>]/.test(b.title)) throw Error('Informe o vídeo e um título de até 100 caracteres, sem < ou >.');
 if(typeof b.caption!=='string'||b.caption.length>5000)throw Error('Legenda inválida (até 5.000 caracteres).');
 if(!Array.isArray(b.targets)||!b.targets.length||b.targets.some(t=>!targets.includes(t))||new Set(b.targets).size!==b.targets.length)throw Error('Escolha as redes para esta publicação.');
 if(typeof b.timezone!=='string'||!b.timezone||b.timezone.length>80)throw Error('Escolha um fuso horário.');
 try { new Intl.DateTimeFormat('pt-BR',{timeZone:b.timezone}).format(); } catch {throw Error('Fuso horário inválido.');}
 const captions: Partial<Record<Target,string>>={};
 for(const t of b.targets){const text=b.captions?.[t]??b.caption;if(typeof text!=='string')throw Error('Legenda inválida.');const issue=captionIssue(t,text);if(issue)throw Error(issue);if(b.captions?.[t]!==undefined)captions[t]=text;}
 if(b.targets.includes('youtube')&&(!['private','unlisted','public'].includes(b.youtube?.privacy)||typeof b.youtube?.madeForKids!=='boolean'||typeof b.youtube?.synthetic!=='boolean'))throw Error('Defina privacidade, público infantil e conteúdo sintético do YouTube.');
 const tags=youtubeTags(b.youtube?.tags);
 const tt=b.tiktok;
 if(b.targets.includes('tiktok')&&(!tt||typeof tt.privacy!=='string'||['comments','duet','stitch','ownBrand','branded','consent'].some(k=>typeof tt[k as keyof typeof tt]!=='boolean')))throw Error('Defina as opções do TikTok.');
 const mediaIds:Partial<Record<Target,string>>={},titles:Partial<Record<Target,string>>={};
 for(const target of b.targets){
  const id=b.mediaIds?.[target],title=b.titles?.[target];
  if(id!==undefined){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))throw Error('Arquivo específico inválido.');mediaIds[target]=id;}
  if(title!==undefined){if(typeof title!=='string'||!title.trim()||title.length>100||/[<>]/.test(title))throw Error('Título específico inválido.');titles[target]=title.trim();}
 }
 if(b.facebookFormat!==undefined&&!['reel','video'].includes(b.facebookFormat))throw Error('Formato Facebook inválido.');
 return {facebookFormat:b.facebookFormat??'reel',mediaId:b.mediaId,title:b.title.trim(),caption:b.caption,targets:b.targets,captions,mediaIds,titles,timezone:b.timezone,youtube:{...(b.youtube??{privacy:'private',madeForKids:false,synthetic:false}),...(tags!==undefined?{tags}:{})},tiktok:tt??{privacy:'',comments:false,duet:false,stitch:false,ownBrand:false,branded:false,consent:false}};
}
export const destinationMediaId=(draft:SocialDraft,target:Target)=>draft.mediaIds?.[target]??draft.mediaId;
export function videoBlocks(check: VideoCheck, target: Target, facebookFormat:'reel'|'video'='reel'): string[] {
 return videoCompatibility(check,target,null,facebookFormat).blocks;
}
export function validateCreator(draft: SocialDraft,info: CreatorInfo,check: VideoCheck){
 const t=draft.tiktok;
 if(!t.consent)throw Error('Confirme os termos e autorize o envio ao TikTok.');
 if(!info.privacy_level_options.includes(t.privacy))throw Error('A privacidade disponível no TikTok mudou. Revise a publicação.');
 if(check.duration>info.max_video_post_duration_sec)throw Error('O vídeo excede a duração permitida para esta conta TikTok.');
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
