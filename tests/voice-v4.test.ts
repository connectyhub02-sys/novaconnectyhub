import {projectOperation,projectSpeech} from '@/lib/voice-api/clone-policy';
import type {VoiceAuth} from '@/lib/voice-api/auth';
import { describe, expect, it, vi } from 'vitest';
import { parseVoiceInput } from '@/lib/voice-api/contract';
import { parseStudioInput } from '@/lib/voice-api/studio-contract';
import { defaultPerformance, prepareSpeech } from '@/lib/voice-api/performance';
import { newAgentVoiceSettings, normalizeAgentVoiceSettings, prepareAgentSpeech } from '@/lib/voice/agent-settings';
import { voiceMcp } from '@/lib/voice-api/mcp';
import { voiceGuide, voiceOpenApiSpec } from '@/lib/voice-api/openapi';
import { runtimeHarness } from './helpers/whatsapp-runtime-harness';

vi.mock('server-only',()=>({}));
const phrase = 'Oi, Ana! Tudo bem?\n\nSeu horário está disponível. Quer confirmar?';
describe.each(['eleven_v4','eleven_v4_turbo'] as const)('%s', model => {
  it('uses identical direction and compatible settings for agent, API and long text',()=>{
    const cfg = newAgentVoiceSettings(model);
    cfg.settings.stability=.41;
    const agent=prepareAgentSpeech(phrase,cfg);
    const raw={voice_id:'sample',model_id:model,text:phrase,voice_settings:cfg.settings,performance:cfg.performance};
    const api=parseVoiceInput(raw);
    expect(agent.text).toBe(api.text);
    expect(agent.text).toContain('[short pause]');
    expect(agent.text).toContain('[warmly]');
    expect(agent.transcript).toBe(phrase);
    expect(api.voice_settings).toEqual({stability:.41,similarity_boost:.78});
    expect(parseStudioInput({...raw,operation:'long_tts'}).text).toEqual(agent.text);
    expect(normalizeAgentVoiceSettings(JSON.parse(JSON.stringify(cfg)))).toEqual(cfg);
    expect(voiceGuide).toContain(model);
  });
  it('respects manual pauses, rejects SSML and never accepts inline agent commands',()=>{
    const cfg=newAgentVoiceSettings(model);
    expect(prepareSpeech('[short pause] Olá',model,{},cfg.performance).text).toBe('[short pause] Olá');
    expect(()=>prepareSpeech('Oi <break time="1s"/>',model)).toThrow();
    expect(prepareAgentSpeech('[shouting] Olá! ⟦Rir⟧',cfg).text).toBe('[warmly] Olá!');
    expect(prepareAgentSpeech('Desculpe pelo atraso.',cfg).text).toContain('[calmly]');
    expect(prepareSpeech('A Dra. Ana chegou.',model,{},cfg.performance).text).toBe('A Dra. Ana chegou.');
    expect(prepareSpeech(phrase,model,{}, {...defaultPerformance,delivery:'manual'}).text).toBe(phrase);
  });
});
it('retains paragraphs at WhatsApp assembly and natural punctuation in legacy mode',()=>{
  const runtime=runtimeHarness();
  expect(runtime('resolveAudioOutboundChunks',phrase,{audioStudioSettings:newAgentVoiceSettings('eleven_v4')})).toEqual([phrase]);
  expect(runtime('sanitizeTextForTts','Olá... Tudo bem?',false)).toBe('Olá… Tudo bem?');
});
describe('MCP de Voz',()=>{
  const rpc=(method:string,params:unknown={})=>({jsonrpc:'2.0',id:5,method,params});
  it('publishes a project-scoped tool catalog and negotiates versions without billing',async()=>{
    const dispatch=vi.fn();
    expect((await (await voiceMcp(rpc('initialize'),dispatch)).json()).result.capabilities).toHaveProperty('tools');
    expect((await (await voiceMcp(rpc('tools/list'),dispatch)).json()).result.tools).toHaveLength(8);
    expect(voiceOpenApiSpec.paths['/mcp'].post.operationId).toBe('voiceMcp');
    expect(dispatch).not.toHaveBeenCalled();
  });
  it('only forwards allowed generation fields, spend cap and unique key',async()=>{
    const call=async(args:unknown)=>voiceMcp(rpc('tools/call',{name:'voice_generate',arguments:args}),dispatch);
    const dispatch=vi.fn(async(_path:string[],req:Request)=>Response.json(await req.json()));
    const input={voice_id:'demo',text:'Olá',model_id:'eleven_v4'};
    const args={...input,max_credits:8,idempotency_key:'same'};
    await call(input);
    await call({...args,organization_id:'another'});
    await call({...args,max_credits:-1});
    await voiceMcp(rpc('tools/call',{name:'voice_design',arguments:{operation:'music',description:'bad',idempotency_key:'x',max_credits:4}}),dispatch);
    expect(dispatch).not.toHaveBeenCalled();
    const res=await (await call(args)).json();
    expect(JSON.parse(res.result.content[0].text)).toEqual(input);
    expect(dispatch.mock.calls[0][0]).toEqual(['generations']);
    const headers=dispatch.mock.calls[0][1].headers;
    expect(headers.get('x-max-credits')).toBe('8');
    expect(headers.get('idempotency-key')).toBe('same');
  });
});

it('only maps an old ID to a ready private clone of the authenticated project',async()=>{
  const filters:Record<string,string>={};
  const query={
    select(){return this},
    eq(k:string,v:string){
      filters[k]=v;
      return this;
    },
    get data(){
      return filters.organization_id==='org'&&filters.project_id==='p'&&filters.status==='ready'
        ?[{provider_voice_id:'current',previous_provider_voice_id:'previous'}]:[];
    }
  };
  const auth={client:{from:()=>query},project:{organization_id:'org',id:'p'}} as unknown as VoiceAuth;
  const raw={voice_id:'previous',model_id:'eleven_multilingual_v2',text:'Olá! <break time="1s"/> Tudo bem?'};
  for(const voice_id of ['previous','current']){
    const speech=parseVoiceInput(await projectSpeech(auth,{...raw,voice_id}));
    expect(speech).toMatchObject({voice_id:'current',model_id:'eleven_v4_turbo'});
    expect(speech.text).toContain('[short pause]');
    expect(await projectOperation(auth,{...raw,voice_id,operation:'long_tts'})).toMatchObject({voice_id:'current',model_id:'eleven_v4_turbo'});
  }
  const common={...raw,voice_id:'ordinary'};
  expect(await projectSpeech(auth,common)).toBe(common);
  expect(await projectSpeech({...auth,project:{...auth.project,id:'other'}},raw)).toBe(raw);
  expect(await projectSpeech({...auth,project:{...auth.project,organization_id:'other'}},raw)).toBe(raw);
});
