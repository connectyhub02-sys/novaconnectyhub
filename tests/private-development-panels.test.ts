import * as React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {beforeAll,afterAll,expect,it,vi} from 'vitest';
import {DevelopmentConsole} from '@/components/connectyhub-os/development-console';
import {AdminVoiceKeys} from '@/components/connectyhub-os/admin-voice-keys';
import {AdminConsultationKeys} from '@/components/connectyhub-os/admin-consultation-keys';

beforeAll(()=>vi.stubGlobal('React',React));
afterAll(()=>vi.unstubAllGlobals());

const companies=[{id:'a',slug:'company-a',name:'Empresa A'},{id:'b',slug:'company-b',name:'Empresa B'}];
it('apresenta os destinos privados antes da escolha de uma empresa',()=>{
 const html=renderToStaticMarkup(React.createElement(DevelopmentConsole,{companies,billing:null}));
 for(const link of ['api-whatsapp','api-oficial','documentacao','desenvolvedores?empresa=a','desenvolvedores?empresa=b']){
  expect(html).toContain('/admin/'+link);
 }
 expect(html).not.toContain('/dashboard/api-');
 expect(html).not.toContain('/docs/api');
});
it('identifica a empresa escolhida e o contrato pagador de IA',()=>{
 const html=renderToStaticMarkup(React.createElement(DevelopmentConsole,{companies,initial:'a',billing:'b'}));
 for(const label of ['Empresa A','Empresa B','saldo do contrato','Trocar empresa','Voz e MCP','Consultas'])expect(html).toContain(label);
});
it('mostra estado do MCP por projeto e gestão de Consultas',()=>{
 const html=renderToStaticMarkup(React.createElement(AdminVoiceKeys,{projects:[{
  id:'v',name:'Voz A',status:'active',monthly_credit_limit:null,mcp_enabled:false,voice_api_keys:[]
 }],endpoint:'/admin-test',onChanged:vi.fn()}));
 expect(html).toContain('Voz A');
 expect(html).toContain('aria-pressed="false"');
 expect(html).toContain('MCP');
 const keys=renderToStaticMarkup(React.createElement(AdminConsultationKeys,{data:{keys:[]},endpoint:'/admin-test',load:vi.fn()}));
 expect(keys).toContain('Chaves exclusivas');
});

it('mantém Consultas selecionada ao escolher e trocar a empresa',()=>{
 const directory=renderToStaticMarkup(React.createElement(DevelopmentConsole,{companies,billing:null,consultationKeys:true}));
 expect(directory).toContain('/admin/desenvolvedores?recurso=consultas&amp;empresa=a');
 const page=renderToStaticMarkup(React.createElement(DevelopmentConsole,{companies,billing:null,initial:'a',consultationKeys:true}));
 expect(page).toMatch(/aria-pressed="true"[^>]*>Consultas/);
 expect(page).toContain('href="/admin/desenvolvedores?recurso=consultas"');
 expect(page).toContain('Carregando credenciais');
});
