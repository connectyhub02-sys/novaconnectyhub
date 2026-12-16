import type {VoiceAuth} from './auth';
import {VoiceError} from './contract';
import {defaultPerformance} from './performance';

type Payload=Record<string,unknown>;
const record=(x:unknown):x is Payload=>!!x && typeof x==='object' && !Array.isArray(x);
export function forPrivateVoice(raw:Payload,voiceId:string) {
  const performance=raw.performance===undefined ? defaultPerformance : raw.performance;
  const text=typeof raw.text==='string'?raw.text.replace(/<break\s+time=["'](\d+(?:\.\d+)?)s["']\s*\/>/gi,(tag,n)=>
    Number(n)>0&&Number(n)<=3?(Number(n)>1?'[long pause]':'[short pause]'):tag):raw.text;
  return {...raw,text,voice_id:voiceId,model_id:'eleven_v4_turbo',
    performance:record(performance)?{delivery:'adaptive',...performance}:performance};
}

// Resolve ownership from the authenticated project, never from a supplied voice kind.
// A rotated ID remains valid for synthesis within the same project.
export async function projectSpeech(auth:VoiceAuth,raw:unknown) {
  if(!record(raw)||typeof raw.voice_id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(raw.voice_id))return raw;
  const {data,error}=await auth.client.from('voice_clones').select('provider_voice_id,previous_provider_voice_id')
    .eq('organization_id',auth.project.organization_id).eq('project_id',auth.project.id).eq('status','ready');
  if(error)throw new VoiceError('catalog_unavailable',503,'Não foi possível conferir o modelo do clone.');
  const clone=data?.find(c=>c.provider_voice_id===raw.voice_id||c.previous_provider_voice_id===raw.voice_id);
  return clone?.provider_voice_id?forPrivateVoice(raw,clone.provider_voice_id):raw;
}
export async function projectOperation(auth:VoiceAuth,raw:unknown) {
  return record(raw)&&raw.operation==='long_tts'?projectSpeech(auth,raw):raw;
}
