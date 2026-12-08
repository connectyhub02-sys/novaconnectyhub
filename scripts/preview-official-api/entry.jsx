// Real components; all calls simulated. No production credentials or outbound requests.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {OfficialApiConsole} from '../../src/components/connectyhub-os/official-api-console';
import {TemplateEditor} from '../../src/components/connectyhub-os/meta-template-editor';
import {OfficialApiDocs,OfficialApiDocsDownloads} from '../../src/components/connectyhub-os/official-api-docs';
const state={admin:location.pathname.includes('admin'),clients:[{id:'project-demo',name:'Empresa de demonstração',organization_id:'org-demo',status:'active'}],projects:[{client_id:'project-demo',enabled:true,monthly_limit:1000,per_minute:60}],connections:[{organization_id:'org-demo',phone_number_id:'123456789012345',display_phone:'+55 11 99999-0000',verified_name:'Empresa de demonstração',status:'connected',billing_mode:'customer_meta'}],grants:[],keys:[],operations:[],webhooks:[],deliveries:[]};
window.fetch=async(input,init={})=>{
 const url=new URL(typeof input==='string'?input:input.url,location.origin);
 if(url.pathname==='/api/dashboard/official-api'){
  if(init.method==='POST'){
   const body=JSON.parse(init.body);
   if(body.action==='grant')state.grants.push({client_id:body.client_id,phone_number_id:body.connection_id});
   if(body.action==='revoke_grant')state.grants=state.grants.filter(g=>g.phone_number_id!==body.connection_id);
   if(body.action==='configure')Object.assign(state.projects[0],{enabled:body.enabled,monthly_limit:body.monthly_limit,per_minute:body.per_minute});
   if(body.action==='create_key'){state.keys.push({id:'key-demo',client_id:body.client_id,name:body.name,key_prefix:'ch_demo_only',status:'active'});return Response.json({ok:true,secret:'ch_demo_sem_acesso_a_qualquer_servico'});}
   if(body.action==='revoke_key')state.keys.forEach(k=>{if(k.id===body.key_id)k.status='revoked';});
   if(body.action==='create_webhook'){state.webhooks.push({id:'hook-demo',client_id:body.client_id,url:body.url,status:'active'});return Response.json({ok:true,secret:'wh_demo_sem_acesso_real'});}
   return Response.json({ok:true});
  }
  return Response.json(state);
 }
 return Response.json({error:'Serviço desativado na prévia visual.'},{status:404});
};
function App(){return <><nav style={{padding:12,display:'flex',gap:14,flexWrap:'wrap',fontSize:13,background:'#dbeafe',color:'#1e3a8a'}}><strong>Prévia local · dados fictícios</strong><a href="/dashboard/api-oficial">Painel do usuário</a><a href="/admin/api-oficial">Administrativo</a><a href="/editor">Modelo de autenticação</a><a href="/docs">Documentação</a></nav>{location.pathname==='/editor'?<div style={{maxWidth:1400,margin:'24px auto',padding:16}}><TemplateEditor initial={{name:'codigo_de_acesso',text:'',category:'AUTHENTICATION',buttons:[]}} destination="Empresa de demonstração" connected busy={false} uploadUrl="/disabled" onCancel={()=>location.href='/dashboard/api-oficial'} onCreate={async(body)=>{document.getElementById('result').textContent='Submissão simulada: '+JSON.stringify(body);}}/><p id="result" role="status" style={{padding:16,overflowWrap:'anywhere'}}/></div>:location.pathname.startsWith('/docs')?<div style={{background:'#05070a',padding:24,maxWidth:1100,margin:'auto'}}><OfficialApiDocs/><OfficialApiDocsDownloads/></div>:<OfficialApiConsole admin={state.admin}/>}</>;}
createRoot(document.getElementById('root')).render(<App/>);
