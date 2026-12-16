import {parseSpeechEffects,validateEffectsFormat} from './speech-options';
import { isV4, normalizeSpeech, prepareSpeech, type SpeechScript } from './performance';
export const voiceLimits = { characters: 4800, audioBytes: 40000000, requestsPerMinute: 10, concurrentPerWallet: 2 } as const;
/** Output formats offered to customers, with the stored file type of each. */
export const voiceFormats = {
  mp3_44100_128: { ext: 'mp3', mime: 'audio/mpeg' }, mp3_44100_64: { ext: 'mp3', mime: 'audio/mpeg' }, mp3_22050_32: { ext: 'mp3', mime: 'audio/mpeg' },
  pcm_16000: { ext: 'pcm', mime: 'audio/pcm' }, pcm_22050: { ext: 'pcm', mime: 'audio/pcm' }, pcm_24000: { ext: 'pcm', mime: 'audio/pcm' },
  ulaw_8000: { ext: 'ulaw', mime: 'audio/basic' }, opus_48000_64: { ext: 'ogg', mime: 'audio/ogg' },
} as const;
export type VoiceFormat = keyof typeof voiceFormats;
export const isVoiceFormat = (value: unknown): value is VoiceFormat => typeof value === 'string' && Object.hasOwn(voiceFormats, value);
export class VoiceError extends Error {
  constructor(public code: string, public status: number, message: string, public requestId?: string) { super(message); }
}
export type VoiceInput = ReturnType<typeof parseVoiceInput>;
export function parseVoiceInput(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new VoiceError('invalid_input',422,'Envie um objeto JSON.');
  const b = raw as Record<string,unknown>;
  if (Object.keys(b).some(k=>!['text','voice_id','model_id','voice_settings','dictionary_ids','language_code','output_format','with_timestamps','seed','previous_text','next_text','apply_text_normalization','performance','audio_effects'].includes(k))) throw new VoiceError('unsupported_parameter',422,'Parâmetro não suportado. Consulte a documentação de Voz.');
  const source = typeof b.text === 'string' ? normalizeSpeech(b.text) : '';
  let text=source;
  if (!text || text.length>voiceLimits.characters) throw new VoiceError('text_limit',422,'Envie entre 1 e 4800 caracteres.');
  if (typeof b.voice_id!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(b.voice_id)) throw new VoiceError('invalid_voice',422,'Escolha uma voz disponível no catálogo.');
  const model = b.model_id ?? 'eleven_multilingual_v2';
  if (typeof model!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(model)) throw new VoiceError('invalid_model',422,'Modelo inválido.');
  const settings: { stability:number; similarity_boost:number; style:number; use_speaker_boost:boolean; speed?:number } = { stability:(model==='eleven_v3'||isV4(model))?.5:.48, similarity_boost:.78, style:.22, use_speaker_boost:true };
  if (b.voice_settings!==undefined) {
    if (!b.voice_settings || typeof b.voice_settings!=='object' || Array.isArray(b.voice_settings)) throw new VoiceError('invalid_settings',422,'Configuração de voz inválida.');
    for(const [key,value] of Object.entries(b.voice_settings)) {
      if(key==='use_speaker_boost' && typeof value==='boolean') settings.use_speaker_boost=value;
      else if(['stability','similarity_boost','style'].includes(key) && typeof value==='number' && Number.isFinite(value) && value>=0 && value<=1) settings[key as 'stability'|'similarity_boost'|'style']=value;
      else if(key==='speed' && typeof value==='number' && Number.isFinite(value) && value>=0.7 && value<=1.2) settings.speed=value;
      else throw new VoiceError('invalid_settings',422,'Estabilidade, similaridade e estilo: 0 a 1; velocidade: 0,7 a 1,2; speaker boost: booleano.');
    }
  }
  const dictionaryIds = b.dictionary_ids === undefined ? [] : b.dictionary_ids;
  if(!Array.isArray(dictionaryIds)||dictionaryIds.length>3||new Set(dictionaryIds).size!==dictionaryIds.length||dictionaryIds.some(id=>typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)))throw new VoiceError('invalid_dictionary',422,'Selecione até três dicionários do projeto.');
  if(b.language_code!==undefined && (typeof b.language_code!=='string' || !/^[a-z]{2,3}$/.test(b.language_code))) throw new VoiceError('invalid_language',422,'Idioma: código de duas ou três letras minúsculas, como pt ou en.');
  if(b.output_format!==undefined && !isVoiceFormat(b.output_format)) throw new VoiceError('invalid_format',422,`Formato de saída inválido. Use: ${Object.keys(voiceFormats).join(', ')}.`);
  if(b.with_timestamps!==undefined && typeof b.with_timestamps!=='boolean') throw new VoiceError('invalid_timestamps',422,'with_timestamps deve ser verdadeiro ou falso.');
  if(b.seed!==undefined && (typeof b.seed!=='number' || !Number.isInteger(b.seed) || b.seed<0 || b.seed>4294967295)) throw new VoiceError('invalid_seed',422,'seed deve ser um inteiro entre 0 e 4294967295.');
  for(const key of ['previous_text','next_text'] as const) if(b[key]!==undefined && (typeof b[key]!=='string' || !b[key] || (b[key] as string).length>1000)) throw new VoiceError('invalid_context',422,`${key}: texto de 1 a 1.000 caracteres.`);
  if(b.apply_text_normalization!==undefined && !['auto','on','off'].includes(String(b.apply_text_normalization))) throw new VoiceError('invalid_normalization',422,'apply_text_normalization: auto, on ou off.');
  const extras = {
    ...(b.with_timestamps===true?{with_timestamps:true as const}:{}),
    ...(typeof b.seed==='number'?{seed:b.seed}:{}),
    ...(typeof b.previous_text==='string'?{previous_text:b.previous_text}:{}),
    ...(typeof b.next_text==='string'?{next_text:b.next_text}:{}),
    ...(b.apply_text_normalization!==undefined?{apply_text_normalization:b.apply_text_normalization as 'auto'|'on'|'off'}:{}),
  };
  let prepared;
  try { prepared=prepareSpeech(source,model,settings,b.performance); } catch(e) { throw new VoiceError('invalid_direction',422,(e as Error).message); }
  if(prepared.performance.preview&&source.length>600)throw new VoiceError('preview_limit',422,'Selecione até 600 caracteres para a prévia.');
  text=prepared.text;
  if(text.length>voiceLimits.characters)throw new VoiceError('text_limit',422,'Texto e interpretação excedem 4800 caracteres.');
  let audioEffects;try{audioEffects=parseSpeechEffects(b.audio_effects);validateEffectsFormat(audioEffects,String(b.output_format??'mp3_44100_128'));}catch(e){throw new VoiceError('invalid_effect',422,(e as Error).message);}
  const options={...(audioEffects?{audio_effects:audioEffects}:{}),...(b.output_format!==undefined?{output_format:String(b.output_format)}:{})};
  const script:SpeechScript={...options,text:source,voice_id:b.voice_id,model_id:model,voice_settings:isV4(model)?prepared.voiceSettings:settings,...(typeof b.language_code==='string'?{language_code:b.language_code}:{}),dictionary_ids:dictionaryIds as string[],performance:prepared.performance};
  return { ...extras, ...(audioEffects?{audio_effects:audioEffects}:{}), script, ...(dictionaryIds.length?{dictionary_ids:dictionaryIds as string[]}:{}),...(typeof b.language_code==='string'?{language_code:b.language_code}:{}),text, voice_id:b.voice_id, model_id:model, voice_settings:prepared.voiceSettings, output_format:(isVoiceFormat(b.output_format)?b.output_format:'mp3_44100_128') as VoiceFormat };
}
export function voiceIdempotency(request: Request) {
  const key=request.headers.get('idempotency-key');
  if(!key || !/^[\x21-\x7e]{1,128}$/.test(key)) throw new VoiceError('idempotency_required',422,'Envie Idempotency-Key com até 128 caracteres ASCII sem espaços.');
  return key;
}
export function voiceFailure(error: unknown) {
  if(error instanceof VoiceError) return Response.json({error:{code:error.code,message:error.message,request_id:error.requestId}},{status:error.status,headers:{'Cache-Control':'no-store'}});
  return Response.json({error:{code:'service_unavailable',message:'Não foi possível concluir. Consulte a solicitação antes de tentar novamente.'}},{status:503,headers:{'Cache-Control':'no-store'}});
}
export function voiceJson(data:unknown,status=200) { return Response.json(data,{status,headers:{'Cache-Control':'no-store'}}); }
export async function voiceBody(request:Pick<Request,'headers'|'body'>,limit:number) {
  if(Number(request.headers.get('content-length')??0)>limit)throw new VoiceError('body_limit',413,'Corpo acima do limite.');
  const reader=request.body?.getReader();if(!reader)return new Uint8Array();const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw new VoiceError('body_limit',413,'Corpo acima do limite.');chunks.push(value);}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}
  const result=new Uint8Array(size);let position=0;for(const chunk of chunks){result.set(chunk,position);position+=chunk.length;}return result;
}
