// Real components, synthetic data; no external requests, campaigns or templates.
import React,{useState} from 'react';
import {useCampaignFeed} from '../../src/components/connectyhub-os/use-campaign-feed';
import {ContactLists} from '../../src/components/connectyhub-os/meta-contact-lists';
import {parseContactText} from '../../src/lib/meta/contact-list-policy';
import {createRoot} from 'react-dom/client';
import {OfficialModels} from '../../src/components/connectyhub-os/meta-whatsapp-models';
import {TemplateEditor} from '../../src/components/connectyhub-os/meta-template-editor';
import {OfficialReports,OfficialCampaignPanel} from '../../src/components/connectyhub-os/meta-whatsapp-campaigns';
import {InteractionReports} from '../../src/components/connectyhub-os/meta-interaction-reports';
import {MetaPaymentNotice} from '../../src/components/connectyhub-os/meta-payment-notice';
import {MetaLogo} from '../../src/components/brand/meta-logo';
import {AttendanceChannelIconMark} from '../../src/components/connectyhub-os/attendance-channel-icon';
const sample='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="350"><rect width="600" height="350" fill="#dbeafe"/><path d="M0 350L200 90 360 300 500 150 600 350" fill="#315bf5"/></svg>');
const campaigns=[{id:'00000000-0000-4000-8000-000000000001',name:'Pesquisa de satisfação',phone_number_id:'12345',total:100,counts:{read:40,delivered:30,sent:20,failed:10}},{id:'00000000-0000-4000-8000-000000000002',name:'Novidades',phone_number_id:'67890',total:50,counts:{read:20,delivered:20,pending:10}}];
window.fetch=async(input,init={})=>{
 const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.origin);
 if(url.pathname==='/campaign-feed'){window.__feedCalls=(window.__feedCalls||0)+1;const data=structuredClone(window.__feedItems||[]);const fail=window.__feedError;await new Promise(r=>setTimeout(r,window.__feedDelay||0));return fail?Response.json({error:'Falha simulada'},{status:503}):Response.json({campaigns:data});}
 if(url.pathname.endsWith('/whatsapp/lists')){
  let lists=JSON.parse(localStorage.getItem('preview-contact-lists')||'[]');const id=url.searchParams.get('id');
  if(init.method==='DELETE'){lists=lists.filter(l=>l.id!==id);localStorage.setItem('preview-contact-lists',JSON.stringify(lists));return Response.json({archived:true});}
  if(init.method==='POST'){await new Promise(r=>setTimeout(r,window.__listsDelay||0));const f=init.body,file=f.get('file'),text=file?await file.text():f.get('text');let report;try{report=parseContactText(text,file?.name.endsWith('.txt'));}catch(e){return Response.json({error:e.message},{status:422});}
   if(!report.valid)return Response.json({error:'Nenhum contato com formato válido. Corrija o arquivo.',report},{status:422});
   if(f.get('action')==='preview')return Response.json({report});
   const existing=lists.find(l=>l.id===f.get('id'));const list={id:f.get('id'),name:f.get('name'),revision:(existing?.revision||0)+1,contacts:report.contacts,report:report.rows.filter(r=>r.status!=='valid'),contact_count:report.valid,created_at:existing?.created_at||new Date().toISOString(),updated_at:new Date().toISOString(),campaigns:[]};
   lists=[list,...lists.filter(l=>l.id!==list.id)];localStorage.setItem('preview-contact-lists',JSON.stringify(lists));return Response.json({list});
  }
  if(id){const list=lists.find(l=>l.id===id);return list?Response.json({list}):Response.json({error:'Lista não encontrada.'},{status:422});}
  const q=url.searchParams.get('q')||'';return Response.json({lists:lists.filter(l=>l.name.toLowerCase().includes(q.toLowerCase())),next:null,total:lists.length});
 }
 if(url.pathname.endsWith('/whatsapp/library')){if(init.method==='POST'){window.__submissions=(window.__submissions||0)+1;await new Promise(r=>setTimeout(r,1300));return Response.json({id:'123456789',name:'modelo_oficial',status:'PENDING',monitoring:true,notification:'enabled'});}return Response.json({data:[{id:'12345',name:'modelo_oficial',language:'pt_BR',category:'UTILITY',body:'Seu pedido foi recebido.',buttons:[]}],after:null});}
 if(url.pathname==='/upload'){await new Promise(r=>setTimeout(r,100));return Response.json({asset:{id:crypto.randomUUID(),filename:init.body.get('file').name,previewUrl:sample}});}
 if(url.pathname==='/billing')return Response.json({billedBy:'customer_meta'});
 if(url.pathname==='/payment')return Response.json({billedBy:'customer_meta',status:url.searchParams.get('status')||'ok',paymentUrl:'https://business.facebook.com',issues:[]});
 if(url.searchParams.has('responses'))return Response.json({responses:[],next:null,total:0});
 return Response.json({error:'Desativado na prévia.'},{status:404});
};
const template={id:'template',name:'novidades',status:'APPROVED',category:'MARKETING',language:'pt_BR',components:[{type:'BODY',text:new URLSearchParams(location.search).has('personalized')?'Olá, {{1}}! Temos novidades para você.':'Olá, novidades para você.'}]};
function CampaignDemo(){
 const existing=new URLSearchParams(location.search).has('existing');
 const carousel={...template,media:{assets:Array.from({length:8},()=>({previewUrl:sample}))},components:[{type:'BODY',text:'Olá, {{1}}! Confira as novidades.'},{type:'CAROUSEL',cards:Array.from({length:8},(_,i)=>({components:[{type:'HEADER',format:'IMAGE',example:{header_handle:[sample]}},{type:'BODY',text:'Imagem '+(i+1)},{type:'BUTTONS',buttons:[{type:'QUICK_REPLY',text:'Quero conhecer'},{type:'QUICK_REPLY',text:'Sair da lista'}]}]}))}]};
 const fixture={id:'saved',name:'Campanha de demonstração',phone_number_id:'12345',total:250,counts:{pending:250},scheduled_at:new Date().toISOString(),template_name:'novidades',template_snapshot:carousel,parameters:[{source:'recipient_name',fallback:''}],status:'draft'};
 const [items,setItems]=useState(existing?[fixture]:[]),[open,setOpen]=useState(!existing);
 const feed=useCampaignFeed('/campaign-feed',existing);
 if(existing && !window.__feedItems)window.__feedItems=[fixture];
 window.__updateCampaign=(patch)=>{window.__feedItems=window.__feedItems.map(c=>({...c,...patch}));return feed.refresh();};
 return <OfficialCampaignPanel campaigns={existing?feed.campaigns:items} updatedAt={feed.updatedAt} refreshError={feed.error} senders={[{phone_number_id:'12345',display_phone:'+55 11 99999-0000',status:'connected',verified_name:'Demo'}]} sender="12345" templates={[template]} busy={false} createOpen={open} setCreateOpen={setOpen} onSender={()=>{}} billingUrl={()=>'/billing'}
 onPrepare={async body=>{window.__prepareCalls=(window.__prepareCalls||0)+1;await new Promise(r=>setTimeout(r,window.__prepareDelay||0));if(window.__prepareError)throw Error('Erro ao preparar');const id=crypto.randomUUID();window.__prepared=body;const list=JSON.parse(localStorage.getItem('preview-contact-lists')||'[]').find(l=>l.id===body.listId);setItems(old=>[...old,{...body,id,phone_number_id:body.sender,scheduled_at:body.scheduledAt||new Date().toISOString(),template_name:template.name,template_snapshot:template,contact_list_name:list?.name,contact_list_revision:list?.revision,total:list?.contact_count||1,counts:{pending:list?.contact_count||1},status:'draft'}]);return{id};}}
 onAction={async(id,action,accepted)=>{window.__actionCalls=(window.__actionCalls||0)+1;window.__action={id,action,accepted};await new Promise(r=>setTimeout(r,window.__actionDelay||0));if(window.__actionError)throw Error('Falha simulada ao iniciar. Revise a conexão.');const status={start:'running',pause:'paused',cancel:'cancelled'}[action];if(existing){window.__feedItems=window.__feedItems.map(c=>c.id===id?{...c,status,auto_resume:false}:c);feed.confirmAction(id,status);await feed.refresh().catch(()=>{});}else setItems(old=>old.map(c=>c.id===id?{...c,status,auto_resume:false}:c));}} onExport={async()=>{}}/>;
}
function App(){const [sender,setSender]=useState(''),[result,setResult]=useState('');const auth=new URLSearchParams(location.search).has('auth');
 return <main style={{maxWidth:1500,margin:'auto',padding:16}}><p style={{fontSize:12,color:'#64748b',marginBottom:16}}>Prévia local · dados fictícios · sem envios</p><header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4"><h1 className="flex items-center gap-2 text-xl font-bold"><MetaLogo size={28}/>Chat Meta oficial</h1><div className="flex items-start gap-3"><MetaPaymentNotice url={'/payment'+location.search} placement="header"/><button className="rounded-xl border p-2 text-sm">Meus números</button></div></header><nav className="mb-4 flex flex-wrap gap-4 text-sm"><span className="flex gap-1"><AttendanceChannelIconMark icon="whatsapp"/>WhatsApp</span><span className="flex gap-1"><AttendanceChannelIconMark icon="whatsapp-official"/>WhatsApp oficial</span><a href="/editor">Modelos</a><a href="/reports">Relatórios</a><a href="/campaigns">Campanhas</a></nav>
 {location.pathname==='/lists'?<ContactLists/>:location.pathname==='/reports'?<><select aria-label="Número" value={sender} onChange={e=>setSender(e.target.value)}><option value="">Todos</option><option value="12345">Número 1</option><option value="67890">Número 2</option></select><OfficialReports sender={sender} campaigns={campaigns}/><InteractionReports sender={sender} campaigns={campaigns} endpoint="/responses"/></>:location.pathname==='/campaigns'?<CampaignDemo/>:location.pathname==='/submission'?<OfficialModels templates={[]} connected busy={false} librarySender="12345" libraryDestination="Empresa de demonstração" onCreate={async body=>{window.__submissions=(window.__submissions||0)+1;setResult(JSON.stringify(body));const mode=new URLSearchParams(location.search).get('submit');await new Promise(r=>setTimeout(r,mode?1300:100));if(mode==='error')throw Object.assign(new Error('Modelo recusado: revise o texto.'),{uncertain:false});if(mode==='uncertain')throw new Error('Conexão interrompida.');return {id:'123456789',status:'PENDING',monitoring:true,notification:'enabled'};}}/>:<TemplateEditor initial={{name:'novidades_e_ofertas',text:'',category:auth?'AUTHENTICATION':'MARKETING',buttons:[]}} connected busy={false} destination="Empresa de demonstração · final 0000" uploadUrl="/upload" onCancel={()=>setResult('Biblioteca')} onCreate={async body=>{window.__submissions=(window.__submissions||0)+1;setResult(JSON.stringify(body));const mode=new URLSearchParams(location.search).get('submit');await new Promise(r=>setTimeout(r,mode?1300:100));if(mode==='error')throw Object.assign(new Error('Modelo recusado: revise o texto.'),{uncertain:false});if(mode==='uncertain')throw new Error('Conexão interrompida.');return {id:'123456789',status:'PENDING',monitoring:true,notification:'enabled'};}}/>}
 <output id="result" className="block break-all p-4">{result}</output></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
