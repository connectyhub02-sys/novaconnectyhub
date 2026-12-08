// Real components, synthetic data; no external requests, campaigns or templates.
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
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
 if(url.pathname==='/upload'){await new Promise(r=>setTimeout(r,100));return Response.json({asset:{id:crypto.randomUUID(),filename:init.body.get('file').name,previewUrl:sample}});}
 if(url.pathname==='/billing')return Response.json({billedBy:'customer_meta'});
 if(url.pathname==='/payment')return Response.json({billedBy:'customer_meta',status:url.searchParams.get('status')||'ok',paymentUrl:'https://business.facebook.com',issues:[]});
 if(url.searchParams.has('responses'))return Response.json({responses:[],next:null,total:0});
 return Response.json({error:'Desativado na prévia.'},{status:404});
};
const template={id:'template',name:'novidades',status:'APPROVED',category:'MARKETING',language:'pt_BR',components:[{type:'BODY',text:'Olá, novidades para você.'}]};
function CampaignDemo(){const [items,setItems]=useState([]),[open,setOpen]=useState(true);return <OfficialCampaignPanel campaigns={items} senders={[{phone_number_id:'12345',display_phone:'+55 11 99999-0000',status:'connected',verified_name:'Demo'}]} sender="12345" templates={[template]} busy={false} createOpen={open} setCreateOpen={setOpen} onSender={()=>{}} billingUrl={()=>'/billing'} onPrepare={async body=>{const id=crypto.randomUUID();window.__prepared=body;setItems(old=>[...old,{...body,id,phone_number_id:body.sender,scheduled_at:body.scheduledAt||new Date().toISOString(),template_name:template.name,template_snapshot:template,total:1,counts:{pending:1},status:'draft'}]);return{id};}} onAction={async(id,action,accepted)=>{window.__action={id,action,accepted};setItems(old=>old.map(c=>c.id===id?{...c,status:{start:'running',pause:'paused',cancel:'cancelled'}[action]}:c));}} onExport={async()=>{}}/>;}
function App(){const [sender,setSender]=useState(''),[result,setResult]=useState('');const auth=new URLSearchParams(location.search).has('auth');
 return <main style={{maxWidth:1500,margin:'auto',padding:16}}><p style={{fontSize:12,color:'#64748b',marginBottom:16}}>Prévia local · dados fictícios · sem envios</p><header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4"><h1 className="flex items-center gap-2 text-xl font-bold"><MetaLogo size={28}/>Chat Meta oficial</h1><div className="flex items-start gap-3"><MetaPaymentNotice url={'/payment'+location.search} placement="header"/><button className="rounded-xl border p-2 text-sm">Meus números</button></div></header><nav className="mb-4 flex flex-wrap gap-4 text-sm"><span className="flex gap-1"><AttendanceChannelIconMark icon="whatsapp"/>WhatsApp</span><span className="flex gap-1"><AttendanceChannelIconMark icon="whatsapp-official"/>WhatsApp oficial</span><a href="/editor">Modelos</a><a href="/reports">Relatórios</a><a href="/campaigns">Campanhas</a></nav>
 {location.pathname==='/reports'?<><select aria-label="Número" value={sender} onChange={e=>setSender(e.target.value)}><option value="">Todos</option><option value="12345">Número 1</option><option value="67890">Número 2</option></select><OfficialReports sender={sender} campaigns={campaigns}/><InteractionReports sender={sender} campaigns={campaigns} endpoint="/responses"/></>:location.pathname==='/campaigns'?<CampaignDemo/>:<TemplateEditor initial={{name:'novidades_e_ofertas',text:'',category:auth?'AUTHENTICATION':'MARKETING',buttons:[]}} connected busy={false} destination="Empresa de demonstração · final 0000" uploadUrl="/upload" onCancel={()=>setResult('Biblioteca')} onCreate={async body=>setResult(JSON.stringify(body))}/>}
 <output id="result" className="block break-all p-4">{result}</output></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
