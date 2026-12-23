"use client";
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Upload,Download,X,LoaderCircle,ArrowLeft,Check} from 'lucide-react';
import {contactsCsv,contactReportCsv,type ContactList,type ContactReport,type ContactRow} from '@/lib/meta/contact-list-policy';
import {campaignContactExample} from '@/lib/meta/campaign-contacts';
import {officialField as field,officialPrimary as primary,officialSecondary as secondary,officialStatus} from './meta-whatsapp-types';
export function downloadContactFile(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function listUrl(endpoint:string,params:Record<string,string>={}){const url=new URL(endpoint,window.location.origin);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);return url.pathname+url.search;}
export async function listRequest(url:string,init?:RequestInit){const r=await fetch(url,{cache:'no-store',...init});const data=await r.json();if(!r.ok)throw new Error(data.error||'Não foi possível carregar a lista.');return data;}
export function ContactListEditor({endpoint,initial,onClose,onSaved,inline=false,seed}:{inline?:boolean;seed?:string;endpoint:string;initial?:ContactList;onClose:()=>void;onSaved:(list:ContactList)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),fileInput=useRef<HTMLInputElement>(null),id=useRef(initial?.id||crypto.randomUUID());
 const [name,setName]=useState(initial?.name||''),[mode,setMode]=useState<'file'|'text'>(initial||seed?'text':'file'),[file,setFile]=useState<File|null>(null),[text,setText]=useState(initial?.contacts?contactsCsv(initial.contacts):seed??'nome;telefone\n'),[report,setReport]=useState<ContactReport|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState<ContactRow['status']>('valid'),[page,setPage]=useState(0);
 useEffect(()=>{const d=dialog.current;d?.showModal();return()=>d?.close();},[]);
 async function submit(save:boolean){setBusy(true);setError('');try{
  if(!name.trim())throw new Error('Dê um nome à lista para encontrá-la depois.');
  if(mode==='file'&&!file)throw new Error('Selecione o arquivo de contatos.');
  const form=new FormData();form.set('action',save?'save':'preview');form.set('name',name);form.set('id',id.current);form.set('revision',String(initial?.revision||0));if(save)form.set('accepted','true');if(mode==='file'&&file)form.set('file',file);else form.set('text',text);
  const response=await fetch(endpoint,{method:'POST',body:form});const data=await response.json();
  if(data.report){setReport(data.report);setFilter(data.report.errors?'error':'valid');setPage(0);}
  if(!response.ok)throw new Error(data.error||'Não foi possível conferir a lista.');
  if(save)onSaved(data.list);
 }catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const rows=report?.rows.filter(r=>r.status===filter)||[];
 const content=<>
  <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-blue-100 bg-white p-4 sm:p-6"><div><p className="text-xs font-semibold text-blue-600">Listas de contatos · {report?'2 de 2':'1 de 2'}</p><h2 id="contact-editor-title" className="mt-1 text-lg font-bold">{report?'Confira antes de salvar':initial?'Editar lista':'Importar nova lista'}</h2></div><button type="button" className={secondary} aria-label="Fechar lista" disabled={busy} onClick={onClose}><X size={18}/></button></header>
  <fieldset disabled={busy} className="min-w-0 space-y-4 p-4 sm:p-6">
   <p className="text-sm text-slate-500">{report?'Somente os contatos válidos serão salvos. Nenhuma mensagem será enviada.':'Salve uma vez e reutilize em outras campanhas desta conta.'}</p>
   {!report?<>
    <label className="block text-sm font-medium">Nome da lista<input autoFocus={!inline} className={`${field} mt-1`} value={name} maxLength={120} placeholder="Ex.: Clientes de Bombinhas" onChange={e=>setName(e.target.value)}/></label>
    <div className="flex gap-2" role="group" aria-label="Origem dos contatos">{([['file','Enviar arquivo'],['text','Editar contatos']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={mode===value} className={`${secondary} flex-1 ${mode===value?'border-blue-500 bg-blue-50 text-blue-700':''}`} onClick={()=>{setMode(value);setError('');}}>{label}</button>)}</div>
    {mode==='file'?<div className="rounded-xl border border-dashed border-blue-300 bg-blue-50/50 p-5 text-center"><Upload className="mx-auto mb-3 text-blue-600" size={25}/><button type="button" className={primary} onClick={()=>fileInput.current?.click()}>{file?'Trocar arquivo':'Selecionar arquivo'}</button><p className="mt-3 break-all text-sm">{file?.name||'Excel (.xlsx), CSV UTF-8 ou TXT · até 5 MB'}</p><input ref={fileInput} type="file" hidden accept=".xlsx,.csv,.txt" aria-label="Arquivo da lista" onChange={e=>{setFile(e.target.files?.[0]||null);setError('');e.target.value='';}}/></div>:<label className="block text-xs text-slate-600">Contatos · nome e telefone<textarea className={`${field} mt-1 font-mono`} rows={8} value={text} maxLength={5*1024*1024} onChange={e=>setText(e.target.value)}/></label>}
    <button type="button" className={secondary} onClick={()=>downloadContactFile(campaignContactExample,'modelo-contatos-whatsapp.csv')}><Download size={16}/>Baixar modelo da lista</button>
    <p className="text-xs leading-relaxed text-slate-500">Use as colunas nome e telefone. O telefone precisa de DDI e DDD, por exemplo 5511999990001. TXT aceita um telefone por linha. Não acrescentamos código de país automaticamente.</p>
    {!!initial?.report?.length&&<button type="button" className={secondary} onClick={()=>downloadContactFile(contactReportCsv(initial.report!),'pendencias-da-lista.csv')}><Download size={16}/>Baixar pendências da última importação ({initial.report.length})</button>}
    {!!initial?.campaigns?.length&&<div className="rounded-xl border border-blue-100 p-3"><h3 className="text-sm font-semibold">Últimas campanhas com esta lista</h3>{initial.campaigns.map(c=><p className="mt-2 break-words text-xs text-slate-600" key={c.id}>{c.name} · {officialStatus[c.status]||c.status}</p>)}<p className="mt-3 text-xs text-slate-500">Editar a lista não altera o público das campanhas já preparadas.</p></div>}
   </>:<>
    <h3 className="break-words font-semibold">{name}</h3>
    <div className="grid grid-cols-3 gap-2">{([['valid','Válidos',report.valid],['duplicate','Repetidos',report.duplicates],['error','Com erro',report.errors]] as const).map(([value,label,count])=><button type="button" key={value} aria-pressed={filter===value} className={`rounded-xl border p-3 text-center ${filter===value?'border-blue-500 bg-blue-50 text-blue-700':'border-slate-200'}`} onClick={()=>{setFilter(value);setPage(0);}}><strong className="block text-xl">{count}</strong><span className="text-xs">{label}</span></button>)}</div>
    <p className="text-xs text-slate-500">Formato válido não confirma que o número possui WhatsApp. Contatos que pediram para sair continuam bloqueados nos disparos.</p>
    <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">{rows.slice(page*50,page*50+50).map((r,i)=><div key={i} className="border-b border-slate-100 p-3 text-xs last:border-0"><div className="flex flex-wrap justify-between gap-1"><strong className="break-all">{r.name||'Sem nome'}</strong><span className="text-slate-500">Linha {r.line}</span></div><p className="mt-1 break-all font-mono">{r.phone||'Telefone vazio'}</p>{r.reason&&<p className={`mt-1 ${r.status==='error'?'text-red-700':'text-slate-500'}`}>{r.reason}</p>}</div>)}{!rows.length&&<p className="p-4 text-sm text-slate-500">Nenhum contato nesta categoria.</p>}</div>
    {rows.length>50&&<div className="flex items-center justify-between gap-2 text-xs"><button type="button" className={secondary} disabled={!page} onClick={()=>setPage(p=>p-1)}>Anteriores</button><span>{page+1} / {Math.ceil(rows.length/50)}</span><button type="button" className={secondary} disabled={(page+1)*50>=rows.length} onClick={()=>setPage(p=>p+1)}>Próximos</button></div>}
    <button type="button" className={secondary} onClick={()=>downloadContactFile(contactReportCsv(report.rows),'conferencia-da-lista.csv')}><Download size={16}/>Baixar relatório da conferência</button>
   </>}
   {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
  </fieldset>
  <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-blue-100 bg-white p-4"><button type="button" disabled={busy} className={secondary} onClick={()=>report?setReport(null):onClose()}>{report?<><ArrowLeft size={16}/>Corrigir arquivo</>:'Cancelar'}</button><button type="button" disabled={busy||!!report&&!report.valid} className={primary} onClick={()=>void submit(!!report)}>{busy?<><LoaderCircle size={16} className="animate-spin"/>{report?'Salvando…':'Conferindo…'}</>:report?<><Check size={16}/>Salvar somente {report.valid} {report.valid===1?'válido':'válidos'}</>:'Conferir contatos'}</button></footer>
 </>;
 if(inline)return <section aria-label="Importar lista" className="min-w-0">{content}</section>;
return createPortal(<dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} aria-labelledby="contact-editor-title" className="m-auto max-h-[92dvh] w-[calc(100%_-_24px)] max-w-3xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50">{content}</dialog>,document.body);
}
