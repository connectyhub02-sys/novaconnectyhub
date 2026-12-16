import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AgentVoiceControls } from '@/components/connectyhub-os/agent-voice-controls';
import { VoiceStudioComposer } from '@/components/connectyhub-os/voice-studio-composer';
import { TooltipProvider } from '@/components/ui/tooltip';
import { newAgentVoiceSettings } from '@/lib/voice/agent-settings';
import { voiceModelName } from '@/lib/voice-api/model-presentation';

beforeAll(()=>vi.stubGlobal('React',React));
afterAll(()=>vi.unstubAllGlobals());

describe.each(['eleven_v4','eleven_v4_turbo'] as const)('Voz %s nos painéis',model=>{
  it.each(['sectorId','companyId'] as const)('oferece personalidade e ajustes compatíveis em %s',scopeKey=>{
    const html=renderToStaticMarkup(React.createElement(AgentVoiceControls,{
      value:newAgentVoiceSettings(model),onChange:vi.fn(),voiceId:'fixture',scopeId:'example',scopeKey,
      endpoint:scopeKey==='sectorId'?'/api/admin/whatsapp/internal/voices':'/api/dashboard/voices'
    }));
    expect(html).toContain('Personalidade vocal');
    expect(html).toContain('Semelhança com a voz');
    expect(html).toContain('Adaptar ao contexto');
    expect(html).not.toContain('Velocidade');
  });
  it('renderiza o editor, custos e o controle de pausas no Estúdio',()=>{
    const component=React.createElement(VoiceStudioComposer,{
      project:'example',voices:[],models:[{model_id:model,name:voiceModelName(model),available:true,credits_per_character:.12,minimum_credits:5}],
      dictionaryId:'',availableCredits:100,onDone:vi.fn(),sidePanel:'settings',onSidePanelChange:vi.fn()
    });
    const html=renderToStaticMarkup(React.createElement(TooltipProvider,null,component));
    expect(html).toContain(voiceModelName(model));
    expect(html).toContain('Personalidade vocal');
    expect(html).toContain('Pausa curta');
    expect(html).toContain('120 créditos / mil caracteres');
  });
});

it('fixa Turbo nos controles de clones mesmo com um modelo antigo salvo',()=>{
  for(const scopeKey of ['sectorId','companyId'] as const){
    const html=renderToStaticMarkup(React.createElement(AgentVoiceControls,{
      cloned:true,value:newAgentVoiceSettings('eleven_multilingual_v2'),onChange:vi.fn(),voiceId:'fixture',
      scopeId:'example',scopeKey,endpoint:scopeKey==='sectorId'?'/api/admin/whatsapp/internal/voices':'/api/dashboard/voices'
    }));
    expect(html).toContain('Voz clonada · v4 Turbo');
    expect(html).not.toContain('eleven_multilingual_v2');
    expect(html).not.toContain('Velocidade');
  }
});
it('usa o preço do Turbo e oculta outros modelos quando o Estúdio abre um clone',()=>{
  const component=React.createElement(VoiceStudioComposer,{
    project:'example',selectedVoice:'fixture',voices:[{voice_id:'fixture',kind:'private',status:'ready',name:'Teste',preview_url:null}],
    models:[{model_id:'eleven_v4',name:'Modelo alternativo',available:true,credits_per_character:.24,minimum_credits:5},
      {model_id:'eleven_v4_turbo',name:'v4 Turbo',available:true,credits_per_character:.12,minimum_credits:5}],
    dictionaryId:'',availableCredits:100,onDone:vi.fn(),sidePanel:'settings',onSidePanelChange:vi.fn()
  });
  const html=renderToStaticMarkup(React.createElement(TooltipProvider,null,component));
  expect(html).toContain('Voz clonada · v4 Turbo');
  expect(html).not.toContain('Modelo alternativo');
  expect(html).toContain('120 créditos / mil caracteres');
});
