"use client";
import {Plus,Trash2} from "lucide-react";
import {officialOptOut} from "@/lib/meta/whatsapp-policy";
import type {TemplateAction,SurveyDraft,ListDraft} from "@/lib/meta/interaction-policy";
import {officialField as field,officialSecondary as secondary} from "./meta-whatsapp-types";
import styles from "./meta-template-studio.module.css";

export function TemplateActionFields({value,onChange,carousel=false}:{value:TemplateAction[];onChange:(v:TemplateAction[])=>void;carousel?:boolean}) {
 const limit=carousel?2:3;
 const update=(i:number,change:Partial<TemplateAction>)=>onChange(value.map((b,n)=>n===i?{...b,...change}:b));
 return <section className={styles.section} aria-label="Botões da mensagem">
  <div className={styles.sectionTitle}><span>4</span><div><h4>Escolha o próximo passo</h4><p>{carousel?"Até 2 botões por cartão. As mesmas ações aparecem em todas as imagens.":"Até 3 botões: responder, abrir um link ou ligar. Opcional."}</p></div></div>
  {value.map((button,i)=><div key={i} className="mb-3 rounded-xl border border-blue-100 bg-blue-50/30 p-3">
   <div className={styles.buttonRow}><span>{i+1}</span><input className={field} aria-label={`Texto do botão ${i+1}`} value={button.text} maxLength={20} placeholder="Ex.: Quero conhecer" onChange={e=>update(i,{text:e.target.value})}/><button type="button" className={styles.iconButton} aria-label={`Remover botão ${i+1}`} disabled={carousel&&value.length===1} onClick={()=>onChange(value.filter((_,n)=>n!==i))}><Trash2 size={16}/></button></div>
   <label className={styles.label}>Ao tocar neste botão<select className={field} aria-label={`Ação do botão ${i+1}`} value={button.type} onChange={e=>update(i,{type:e.target.value as TemplateAction['type']})}><option value="QUICK_REPLY">Enviar uma resposta</option><option value="URL">Abrir um link</option><option value="PHONE_NUMBER">Ligar para um telefone</option></select></label>
   {button.type==="URL"&&<label className={styles.label}>Link de destino<input className={field} type="url" required placeholder="https://seusite.com.br" maxLength={2000} value={button.url||""} onChange={e=>update(i,{url:e.target.value})}/><small className={styles.hint}>O clique será registrado automaticamente.</small></label>}
   {button.type==="PHONE_NUMBER"&&<label className={styles.label}>Telefone com DDI e DDD<input className={field} type="tel" required placeholder="+55 47 99999-9999" value={button.phone_number||""} onChange={e=>update(i,{phone_number:e.target.value})}/></label>}
   {button.type==="QUICK_REPLY"&&officialOptOut(button.text)&&<p className={styles.hint}>Descadastro automático: ao tocar, o contato deixa de receber os próximos disparos desta empresa.</p>}
  </div>)}
  <div className={styles.actions}><button type="button" className={secondary} disabled={value.length>=limit} onClick={()=>onChange([...value,{type:"QUICK_REPLY",text:""}])}><Plus size={15}/>Adicionar botão</button><small className={styles.hint}>{value.length}/{limit} botões</small>{value.length<limit&&!value.some(b=>b.type==="QUICK_REPLY"&&officialOptOut(b.text))&&<button type="button" className={secondary} onClick={()=>onChange([...value,{type:"QUICK_REPLY",text:"Sair da lista"}])}>Adicionar Sair da lista</button>}</div>
  {value.some(b=>b.type!=="QUICK_REPLY")&&<p className={styles.hint}>Links e telefone aparecem primeiro; respostas rápidas ficam juntas, conforme a organização do WhatsApp. Até 2 links e 1 telefone.</p>}
 </section>;
}
export function SurveyFields({value,onChange}:{value:SurveyDraft;onChange:(v:SurveyDraft)=>void}) {
 const question=(i:number,patch:Partial<SurveyDraft['questions'][number]>)=>onChange({...value,questions:value.questions.map((q,n)=>i===n?{...q,...patch}:q)});
 return <section className={styles.section} aria-label="Perguntas da pesquisa"><div className={styles.sectionTitle}><span>?</span><div><h4>Ouça seus clientes</h4><p>Um formulário que abre dentro do WhatsApp. As respostas aparecem no atendimento e em Relatórios.</p></div></div>
  <div className={styles.fields}><label className={styles.label}>Título da pesquisa<input className={field} required maxLength={30} value={value.title} onChange={e=>onChange({...value,title:e.target.value})}/></label><label className={styles.label}>Botão para abrir a pesquisa<input className={field} required maxLength={20} value={value.button} onChange={e=>onChange({...value,button:e.target.value})}/></label></div>
  {value.questions.map((q,i)=><div key={i} className="my-4 space-y-3 rounded-2xl border border-blue-100 bg-blue-50/30 p-4"><div className="flex items-center justify-between"><strong className="text-sm">Pergunta {i+1}</strong><button type="button" className={secondary} disabled={value.questions.length===1} aria-label={`Remover pergunta ${i+1}`} onClick={()=>onChange({...value,questions:value.questions.filter((_,n)=>n!==i)})}><Trash2 size={15}/></button></div>
   <label className={styles.label}>O que deseja perguntar?<input className={field} required maxLength={80} value={q.title} onChange={e=>question(i,{title:e.target.value})}/></label>
   <label className={styles.label}>Como responder<select className={field} value={q.type} onChange={e=>question(i,{type:e.target.value as 'choice'|'text',options:e.target.value==='choice'&&q.options.length<2?["Sim","Não"]:q.options})}><option value="choice">Escolher uma opção</option><option value="text">Escrever uma resposta</option></select></label>
   {q.type==='choice'&&<div className="space-y-2">{q.options.map((o,n)=><div className="flex gap-2" key={n}><input aria-label={`Pergunta ${i+1}, opção ${n+1}`} className={field} required maxLength={30} value={o} onChange={e=>question(i,{options:q.options.map((old,k)=>k===n?e.target.value:old)})}/><button type="button" className={secondary} aria-label={`Remover opção ${n+1} da pergunta ${i+1}`} disabled={q.options.length<=2} onClick={()=>question(i,{options:q.options.filter((_,k)=>k!==n)})}><Trash2 size={14}/></button></div>)}<button type="button" className={secondary} disabled={q.options.length>=10} onClick={()=>question(i,{options:[...q.options,""]})}>Adicionar opção</button></div>}
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={q.required} onChange={e=>question(i,{required:e.target.checked})}/>Resposta obrigatória</label>
  </div>)}
  <button type="button" className={secondary} disabled={value.questions.length>=5} onClick={()=>onChange({...value,questions:[...value.questions,{title:"",type:"choice",required:true,options:["Sim","Não"]}]})}><Plus size={15}/>Adicionar pergunta ({value.questions.length}/5)</button>
  <p className={styles.hint}>Usa WhatsApp Flows. A Meta exige empresa verificada, boa qualidade do número e aprovação do modelo.</p>
 </section>;
}
export function ListFields({value,onChange}:{value:ListDraft;onChange:(v:ListDraft)=>void}) {
 return <section aria-label="Lista de opções" className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4"><div><strong>Lista de opções</strong><p className="mt-1 text-xs text-slate-500">O cliente abre a lista e escolhe uma opção. Disponível até 24h após a última mensagem dele.</p></div>
  <div className="grid gap-3 sm:grid-cols-2"><label className={styles.label}>Título (opcional)<input className={field} maxLength={60} value={value.title} onChange={e=>onChange({...value,title:e.target.value})}/></label><label className={styles.label}>Texto do botão<input className={field} maxLength={20} value={value.button} onChange={e=>onChange({...value,button:e.target.value})}/></label></div>
  {value.rows.map((r,i)=><div key={i} className="rounded-xl border border-blue-100 bg-white p-3"><div className="flex items-center gap-2"><input className={field} aria-label={`Opção ${i+1} da lista`} maxLength={24} placeholder={`Opção ${i+1}`} value={r.title} onChange={e=>onChange({...value,rows:value.rows.map((old,n)=>n===i?{...old,title:e.target.value}:old)})}/><button type="button" className={secondary} aria-label={`Remover opção ${i+1}`} disabled={value.rows.length===1} onClick={()=>onChange({...value,rows:value.rows.filter((_,n)=>n!==i)})}><Trash2 size={15}/></button></div><input className={`${field} mt-2`} aria-label={`Descrição da opção ${i+1}`} maxLength={72} placeholder="Descrição opcional" value={r.description} onChange={e=>onChange({...value,rows:value.rows.map((old,n)=>n===i?{...old,description:e.target.value}:old)})}/></div>)}
  <button type="button" className={secondary} disabled={value.rows.length>=10} onClick={()=>onChange({...value,rows:[...value.rows,{title:"",description:""}]})}><Plus size={14}/>Adicionar opção ({value.rows.length}/10)</button>
  <label className={styles.label}>Rodapé (opcional)<input className={field} maxLength={60} value={value.footer} onChange={e=>onChange({...value,footer:e.target.value})}/></label>
 </section>;
}
