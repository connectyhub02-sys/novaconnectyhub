"use client";
import {useEffect,useRef} from "react";
import {AlertCircle,Check,CheckCircle2,Clock3,LoaderCircle} from "lucide-react";
import {MetaLogo} from "@/components/brand/meta-logo";
import {templateReviewGuide,templateReviewTime,templateReviewNoticeText,type TemplateSubmissionReceipt} from "@/lib/meta/template-review-policy";
import {officialPrimary,officialSecondary} from "./meta-whatsapp-types";
import styles from "./meta-template-submission.module.css";

export type SubmissionState = {phase:"sending"}|{phase:"success";receipt:TemplateSubmissionReceipt}|{phase:"error";message:string;uncertain:boolean};
export function TemplateSubmissionDialog({state,onClose,onLibrary}:{state:SubmissionState|null;onClose:()=>void;onLibrary:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=dialog.current;if(state&&!el?.open)el?.showModal();if(!state&&el?.open)el.close();},[state]);
 const sending=state?.phase==="sending",success=state?.phase==="success";
 const approved=state?.phase==="success"&&state.receipt.status==="APPROVED";
 const rejected=state?.phase==="success"&&state.receipt.status==="REJECTED";
 return <dialog ref={dialog} className={styles.dialog} aria-labelledby="template-submission-title" onCancel={e=>{e.preventDefault();if(!sending){if(success)onLibrary();else onClose();}}}>
  {state&&<div className={styles.content}>
   <div className={styles.brand}><MetaLogo size={38}/><span>WhatsApp oficial · ConnectyHub</span></div>
   <div className={styles.symbol}>{sending?<LoaderCircle className={styles.spin} size={32}/>:success?<CheckCircle2 size={32}/>:<AlertCircle size={32}/>}</div>
   <h2 id="template-submission-title">{sending?"Enviando seu modelo à Meta":success?approved?"Modelo aprovado pela Meta":rejected?"A Meta retornou uma reprovação":"Modelo enviado para análise":state.uncertain?"Precisamos conferir o envio":"Não foi possível enviar"}</h2>
   <div role="status" aria-live="polite"><p>{sending?"Estamos preparando os dados e aguardando a confirmação da Meta. Aguarde nesta tela para acompanhar o resultado.":success?approved?"A Meta confirmou a aprovação. O modelo já pode ser escolhido em uma campanha.":rejected?"A solicitação foi recebida, mas o modelo não foi aprovado. Confira os detalhes na biblioteca.":"A Meta confirmou o recebimento. Seu modelo agora aguarda a decisão dela.":state.message}</p></div>
   {sending&&<><progress className={styles.progress} aria-label="Envio em andamento"/><ol className={styles.steps}><li><Check size={17}/>Dados do modelo conferidos</li><li aria-current="step"><LoaderCircle className={styles.spin} size={17}/>Enviando e aguardando confirmação</li><li><Clock3 size={17}/>Recebimento pela Meta</li></ol></>}
   {(sending||success)&&<div className={styles.info}><Clock3 size={18}/><p>{templateReviewTime} <a href={templateReviewGuide} target="_blank" rel="noreferrer">Entenda o prazo</a></p></div>}
   {state.phase==="success"&&<><p className={styles.notice}>{templateReviewNoticeText(state.receipt)}</p>{state.receipt.warning&&<p className={styles.notice}>{state.receipt.warning}</p>}<button className={officialPrimary} onClick={onLibrary}>Ver Meus modelos</button></>}
   {state.phase==="error"&&<><p className={styles.notice}>{state.uncertain?"O reenvio foi bloqueado para evitar duplicação. Confira a biblioteca antes de tentar criar outro modelo.":"Seu preenchimento foi preservado para você revisar."}</p><div className={styles.actions}><button className={officialPrimary} onClick={state.uncertain?onLibrary:onClose}>{state.uncertain?"Conferir Meus modelos":"Voltar ao modelo"}</button>{!state.uncertain&&<button className={officialSecondary} onClick={onLibrary}>Ver biblioteca</button>}</div></>}
   <small>Nenhuma mensagem é enviada aos seus contatos ao criar um modelo.</small>
  </div>}
 </dialog>;
}
