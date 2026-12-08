"use client";

import { useRef, type RefObject } from "react";
import { ArrowLeft, BatteryFull, Camera, CheckCheck, ChevronLeft, ChevronRight, Copy, ExternalLink, FileText, ImageIcon, Maximize2, Mic, MoreVertical, Paperclip, Phone, Reply, Signal, Smile, Video, Wifi, X } from "lucide-react";
import type { OfficialTemplate } from "@/lib/meta/whatsapp-workspace-policy";
import styles from "./meta-template-studio.module.css";
import { TemplateRichText } from "./meta-template-rich-text";
export { TemplateRichText } from "./meta-template-rich-text";

export function TemplateMessage({ template, values = [] }: { template: OfficialTemplate; values?: string[] }) {
  const carousel = template.components.find(c => c.type === "CAROUSEL");
  const rail = useRef<HTMLDivElement>(null);
  const surveyDialog=useRef<HTMLDialogElement>(null);
  const header = template.components.find(c => c.type === "HEADER");
  const texts = template.components.filter(c => c.text);
  const buttons = template.components.flatMap(c => c.buttons ?? []);
  return <div className={styles.message}>
    <div className={styles.bubble}>
      {header?.format === "IMAGE" && template.media?.assets[0]?.previewUrl ? <TemplateImagePreview src={template.media.assets[0].previewUrl} alt="Imagem do modelo"/> : header?.format && header.format !== "TEXT" && <div className={styles.mediaPlaceholder}>
        {header.format === "VIDEO" ? <Video size={28}/> : header.format === "DOCUMENT" ? <FileText size={28}/> : <ImageIcon size={28}/>}
        <span>{header.format === "VIDEO" ? "Vídeo" : header.format === "DOCUMENT" ? "Documento" : "Imagem"} do modelo</span>
      </div>}
      {texts.some(c => c.text?.trim()) ? texts.map((c, i) => <div key={i} className={c.type === "FOOTER" ? styles.footer : c.type === "HEADER" ? styles.messageTitle : styles.messageBody}>
        {c.type === "FOOTER" ? c.text : <TemplateRichText text={(c.text || "").replace(/\{\{(\d+)\}\}/g, (v, n) => values[Number(n) - 1] || v)}/>}
      </div>) : <p className={styles.emptyMessage}>Sua mensagem aparece aqui.<br/>Comece a escrever no editor.</p>}
      <div className={styles.messageTime}>9:41 <CheckCheck size={15}/></div>
    </div>
    {buttons.map((b, i) => b.type === "FLOW" && template.survey ? <button type="button" className={`${styles.messageAction} w-full`} key={i} onClick={()=>surveyDialog.current?.showModal()}><FileText size={15}/>{b.text || "Responder pesquisa"}</button> : <div className={styles.messageAction} key={i}>
      {template.category === "AUTHENTICATION" ? <Copy size={15}/> : b.type === "URL" ? <ExternalLink size={15}/> : b.type === "PHONE_NUMBER" ? <Phone size={15}/> : <Reply size={15}/>}{b.text || "Texto do botão"}
    </div>)}
    {carousel?.cards && <div className={styles.carouselPreview}>
      <div ref={rail} className={styles.carouselRail} aria-label="Cartões do carrossel">
        {carousel.cards.map((card, i) => <div className={styles.carouselCard} key={i}>
          {template.media?.assets[i]?.previewUrl ? <TemplateImagePreview src={template.media.assets[i].previewUrl} alt={`Imagem do cartão ${i + 1}`}/> : <div className={styles.mediaPlaceholder}><ImageIcon size={28}/><span>Imagem do cartão {i + 1}</span></div>}
          {card.components.filter(c => c.text).map((c, n) => <div className={styles.cardMessage} key={n}><TemplateRichText text={c.text || ""}/></div>)}
          {card.components.flatMap(c => c.buttons || []).map((b, n) => <div className={styles.messageAction} key={n}>{b.type === "URL"?<ExternalLink size={15}/>:b.type === "PHONE_NUMBER"?<Phone size={15}/>:<Reply size={15}/ >}{b.text}</div>)}
        </div>)}
      </div>
      <div className={styles.carouselControls}><button type="button" aria-label="Cartão anterior" onClick={() => rail.current?.scrollBy({left: -240, behavior: "smooth"})}><ChevronLeft size={17}/></button><span>Deslize para ver · {carousel.cards.length} cartões</span><button type="button" aria-label="Próximo cartão" onClick={() => rail.current?.scrollBy({left: 240, behavior: "smooth"})}><ChevronRight size={17}/></button></div>
    </div>}
    {template.survey&&<dialog ref={surveyDialog} className="m-auto max-h-[85vh] w-[min(440px,92vw)] overflow-auto rounded-2xl border border-slate-200 p-6 shadow-xl backdrop:bg-slate-950/40" aria-label="Prévia da pesquisa"><div className="mb-5 flex items-center justify-between gap-3"><h3 className="font-semibold">{template.survey.title}</h3><button type="button" aria-label="Fechar pesquisa" onClick={()=>surveyDialog.current?.close()}><X size={20}/></button></div>{template.survey.questions.map((q,i)=><fieldset key={i} className="mb-5 space-y-2"><legend className="mb-2 text-sm font-medium">{q.title}{q.required?" *":""}</legend>{q.type==="choice"?q.options.map((o,n)=><label key={n} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm"><input type="radio" name={`preview_${i}`} value={n}/>{o}</label>):<textarea aria-label={q.title} className="w-full rounded-lg border border-slate-200 p-3 text-sm" placeholder="Sua resposta" maxLength={600}/>}</fieldset>)}<p className="mb-3 text-xs text-slate-500">Prévia ilustrativa. Nenhuma resposta será enviada.</p><button type="button" className="w-full rounded-lg bg-emerald-700 p-3 text-sm font-medium text-white" onClick={()=>surveyDialog.current?.close()}>Concluir prévia</button></dialog>}
  </div>;
}

function TemplateImagePreview({src, alt}: {src: string; alt: string}) {
  // Private, authenticated same-origin media cannot use the public image optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.templateImage} src={src} alt={alt}/>;
}

function PhoneDevice({ template, values, businessName }: { template: OfficialTemplate; values: string[]; businessName: string }) {
  return <div className={styles.phone} data-testid="template-phone">
    <div className={styles.statusBar}><strong>9:41</strong><div className={styles.island}/><span><Signal size={13}/><Wifi size={13}/><BatteryFull size={18}/></span></div>
    <div className={styles.phoneHeader}><ArrowLeft size={18}/><div className={styles.avatar}>{businessName.charAt(0).toUpperCase()}</div><div className={styles.phoneIdentity}><strong>{businessName}</strong><small>Conta comercial</small></div><Video size={19}/><Phone size={17}/><MoreVertical size={18}/></div>
    <div className={styles.screen}><span className={styles.date}>Hoje</span><TemplateMessage template={template} values={values}/></div>
    <div className={styles.phoneInput} aria-hidden="true"><div><Smile size={20}/><span>Mensagem</span><Paperclip size={19}/><Camera size={19}/></div><span className={styles.microphone}><Mic size={19}/></span></div><div className={styles.homeIndicator}/>
  </div>;
}

export function TemplatePhone({ template, values = [], destination = "", previewDialogRef }: { template: OfficialTemplate; values?: string[]; destination?: string; previewDialogRef?: RefObject<HTMLDialogElement | null> }) {
  const localDialog = useRef<HTMLDialogElement>(null);
  const dialog = previewDialogRef ?? localDialog;
  const businessName = destination.split(" · ")[0].trim() || "Sua empresa";
  return <aside className={styles.previewStage} aria-label="Prévia no celular">
    <div className={styles.previewHeading}><div><span className={styles.eyebrow}>Prévia no WhatsApp</span><h3>Veja a mensagem ganhar vida.</h3></div><button type="button" className={styles.iconButton} aria-label="Ampliar prévia" onClick={() => dialog.current?.showModal()}><Maximize2 size={18}/></button></div>
    <PhoneDevice template={template} values={values} businessName={businessName}/>
    <p className={styles.liveNote}><span/>Atualiza enquanto você edita</p><p className={styles.disclaimer}>Prévia ilustrativa. A aparência pode variar no WhatsApp.</p>
    <dialog ref={dialog} className={styles.previewDialog} aria-label="Prévia ampliada no celular" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div className={styles.expandedContent}><div className={styles.previewHeading}><h3>Prévia no celular</h3><button type="button" className={styles.iconButton} aria-label="Fechar prévia ampliada" onClick={() => dialog.current?.close()}><X size={20}/></button></div><PhoneDevice template={template} values={values} businessName={businessName}/><p className={styles.disclaimer}>Prévia ilustrativa. Nenhuma mensagem será enviada.</p></div>
    </dialog>
  </aside>;
}
