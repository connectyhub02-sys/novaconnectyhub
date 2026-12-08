"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Bold, Italic, List, ListOrdered, Plus, Quote, Send, Smartphone, Strikethrough, Type } from "lucide-react";
import { authenticationTemplate } from "@/lib/meta/authentication-policy";
import { templateInput, variableCount } from "@/lib/meta/whatsapp-policy";
import type { OfficialTemplate } from "@/lib/meta/whatsapp-workspace-policy";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";
import { TemplatePhone } from "./meta-template-phone";
import { parseMediaTemplate, type TemplateImage, type ImageCardDraft } from "@/lib/meta/template-media-policy";
import { TemplateMediaFields, type TemplateFormat } from "./meta-template-media-fields";
import styles from "./meta-template-studio.module.css";
import { formatTemplateText, templateBodyWithSignature, templateSignature, type TextFormat } from "@/lib/meta/template-text-policy";

import {initialSurvey, surveyDraft, templateActions, type TemplateAction} from "@/lib/meta/interaction-policy";
import {SurveyFields, TemplateActionFields} from "./meta-interaction-fields";
import {TemplateSubmissionDialog,type SubmissionState} from "./meta-template-submission";
import type {TemplateSubmissionReceipt} from "@/lib/meta/template-review-policy";

export type TemplateDraft = { name: string; text: string; category: string; buttons: readonly string[]; signature?: string };

export function TemplateEditor({ initial, destination, connected, busy, uploadUrl, onCancel, onCreate, onSubmitted }: {
  uploadUrl: string; initial: TemplateDraft; destination: string; connected: boolean; busy: boolean;
  onSubmitted?: (receipt: TemplateSubmissionReceipt) => void; onCancel: () => void; onCreate: (body: Record<string, unknown>) => Promise<TemplateSubmissionReceipt | void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState<1 | 2>(1);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const authentication = draft.category === "AUTHENTICATION";
  const [codeExpirationMinutes, setCodeExpirationMinutes] = useState(10);
  const [securityRecommendation, setSecurityRecommendation] = useState(true);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const [language, setLanguage] = useState("pt_BR");
  const [examples, setExamples] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submission,setSubmission]=useState<SubmissionState|null>(null);
  const [format, setFormat] = useState<TemplateFormat>("text");
  const [image, setImage] = useState<TemplateImage>();
  const [cards, setCards] = useState<ImageCardDraft[]>([{id: "first", text: ""}, {id: "second", text: ""}]);
  const [actions,setActions]=useState<TemplateAction[]>(initial.buttons.map(text=>({type:"QUICK_REPLY",text})));
  const [cardActions,setCardActions]=useState<TemplateAction[]>([{type:"QUICK_REPLY",text:"Quero conhecer"},{type:"QUICK_REPLY",text:"Sair da lista"}]);
  const [survey,setSurvey]=useState(initialSurvey);
  const [uploading, setUploading] = useState(false);
  const [signature, setSignature] = useState(initial.signature || "");
  const [uncertain, setUncertain] = useState(false);
  const requestKey = useRef<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const lock = useRef(false);
  const selection = useRef({ start: initial.text.length, end: initial.text.length });
  const ids = [...new Set([...draft.text.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1])))].filter(n => n >= 1 && n <= 10).sort((a, b) => a - b);
  let variableError = "";
  try { variableCount(draft.text); } catch { variableError = "Use variáveis em sequência: {{1}}, {{2}}… até {{10}}."; }
  let signatureError = "";
  try { templateSignature(signature); } catch (e) { signatureError = (e as Error).message; }
  const previewText = templateBodyWithSignature(draft.text, signature, format);
  const bodyLimit = 1024 - (format === "carousel" && signature.trim() ? signature.trim().length + 4 : 0);
  const lengthError = previewText.length > 1024 ? "Encurte a mensagem: texto e assinatura do carrossel precisam caber em 1.024 caracteres." : "";
  const nextVariable = Array.from({ length: 10 }, (_, i) => i + 1).find(n => !ids.includes(n));
  const disabled = busy || submitting || uploading || uncertain;
  const activeActions=format === "carousel"?cardActions:actions;
  const orderedActions=[...activeActions.filter(b=>b.type!=="QUICK_REPLY"),...activeActions.filter(b=>b.type==="QUICK_REPLY")];
  const template: OfficialTemplate = {
    id: "draft", name: draft.name, status: "Rascunho", category: draft.category, language,
    components: [{ type: "BODY", text: previewText }, ...(signature.trim() ? [{type: "FOOTER", text: signature.trim()}] : []), { type: "BUTTONS", buttons: orderedActions.filter(b=>b.text.trim()) }],
  };
  if (format === "image") {
    template.components.unshift({type: "HEADER", format: "IMAGE"});
    template.media = {ready: !!image, assets: image ? [image] : []};
  }
  if (format === "carousel") {
    template.components = [{type: "BODY", text: previewText}, {type: "CAROUSEL", cards: cards.map(card => ({components: [{type: "HEADER", format: "IMAGE"}, {type: "BODY", text: card.text}, {type: "BUTTONS", buttons: orderedActions.filter(b=>b.text.trim())}]}))}];
    template.media = {ready: cards.every(c => !!c.image), assets: cards.map(c => c.image || {id: c.id, filename: "", previewUrl: ""})};
  }
  if(format === "survey"){
    template.survey=survey;
    template.components=template.components.filter(c=>c.type!=="BUTTONS");
    template.components.push({type:"BUTTONS",buttons:[{type:"FLOW",text:survey.button}]});
  }
  if (authentication) {
    template.components = [{type:"BODY",text:"{{1}} é seu código de verificação." + (securityRecommendation ? " Para sua segurança, não compartilhe este código." : "")}, {type:"FOOTER",text:`Este código expira em ${codeExpirationMinutes} minutos.`}, {type:"BUTTONS",buttons:[{type:"URL",text:"Copiar código"}]}];
    delete template.media; delete template.survey;
  }
  function applyEdit(edit: {text: string; start: number; end: number}) {
    if (edit.text.length > bodyLimit) { setError("A mensagem pode ter até 1.024 caracteres, incluindo a assinatura no carrossel."); return; }
    setDraft({...draft, text: edit.text}); setError("");
    selection.current = {start: edit.start, end: edit.end};
    requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(edit.start, edit.end); });
  }
  function insert(value: string) {
    const { start, end } = selection.current;
    applyEdit({text: draft.text.slice(0, start) + value + draft.text.slice(end), start: start + value.length, end: start + value.length});
  }
  function goToStep(next: 1 | 2) {
    setError(""); setStep(next);
    requestAnimationFrame(() => {
      stepHeading.current?.focus({preventScroll:true});
      stepHeading.current?.scrollIntoView({block:"start",behavior:"smooth"});
    });
  }
  function advance() {
    try {
      if (authentication) authenticationTemplate({name:draft.name,category:"AUTHENTICATION",language,codeExpirationMinutes,securityRecommendation});
      else if (format === "survey") {
        templateInput({...draft,text:"Mensagem",buttons:[],language}); surveyDraft(survey);
      } else parseMediaTemplate({...draft,text:"Mensagem",buttons:[],language,format,assetId:image?.id,cards:cards.map(c=>({assetId:c.image?.id,text:c.text})),cardButton:"Continuar"});
      goToStep(2);
    } catch(e) { setError(e instanceof Error ? e.message : "Revise o conteúdo antes de avançar."); }
  }
  async function submit() {
    if (step !== 2 || lock.current || disabled || !connected) return;
    setError("");
    requestKey.current ??= crypto.randomUUID();
    const cardButtons=cardActions.map(b=>b.text.trim());
    const typed=activeActions.some(b=>b.type!=="QUICK_REPLY");
    const body = authentication ? { name: draft.name, category: "AUTHENTICATION", language, format: "text", codeExpirationMinutes, securityRecommendation, requestKey: requestKey.current } : { ...draft, signature, format, assetId: image?.id, cards: cards.map(c => ({assetId: c.image?.id, text: c.text})), ...(format === "carousel" ? {cardButtons,...(typed?{cardActions}: {})} : typed?{actions}: {}), ...(format === "survey"?{survey}: {}), requestKey: requestKey.current, language, text: draft.text.trim(), buttons: format === "survey"?[]:actions.map(b=>b.text.trim()).filter(Boolean), examples: examples.slice(0, ids.length) };
    try { if(authentication){ authenticationTemplate(body); } else if(format === "survey"){ surveyDraft(survey); templateInput({...body,format:"text",buttons:[]}); } else {templateActions(activeActions,format === "carousel"?2:3);parseMediaTemplate(body);} } catch (e) { setError(e instanceof Error ? e.message : "Revise os campos do modelo."); return; }
    lock.current = true; setSubmitting(true);setSubmission({phase:"sending"});
    try {const receipt=await onCreate(body);if(!receipt?.id)throw new Error("O recebimento não foi confirmado. Confira Meus modelos antes de tentar novamente.");setSubmission({phase:"success",receipt});setUncertain(true);onSubmitted?.(receipt);}
    catch (e) {const message=e instanceof Error ? e.message : "Não foi possível concluir. Confira Meus modelos antes de tentar novamente.";const unknown=!(e instanceof Error)||!("uncertain" in e)||e.uncertain!==false;setError(message);setSubmission({phase:"error",message,uncertain:unknown});if(unknown)setUncertain(true);}
    finally { lock.current = false; setSubmitting(false); }
  }
  return <section className={styles.studio} aria-label="Editor de modelo">
    <TemplateSubmissionDialog state={submission} onClose={()=>setSubmission(null)} onLibrary={onCancel}/>
    <header className={styles.studioHeader}><div><span className={styles.eyebrow}>Estúdio de modelos</span><h3>Uma boa conversa começa aqui.</h3><p>Dois passos simples. Confira o resultado na prévia enquanto edita.</p></div><span className={styles.draftBadge}><span/>Rascunho</span></header>
    <div className={styles.mobilePreviewBar}><span>Prévia em tempo real</span><button type="button" onClick={() => previewDialog.current?.showModal()}><Smartphone size={16} aria-hidden="true"/>Ver mensagem</button></div>
    <div className={styles.studioGrid}>
      <form className={styles.form} onSubmit={e => { e.preventDefault(); if(step === 1) advance(); else void submit(); }}>
        <ol className={styles.wizardSteps} aria-label="Etapas do modelo"><li aria-current={step===1?"step":undefined}><span>{step===2?<Check size={14}/>:"1"}</span>Conteúdo</li><li aria-current={step===2?"step":undefined}><span>2</span>{authentication?"Revisar e enviar":"Mensagem e envio"}</li></ol>
        <h4 ref={stepHeading} tabIndex={-1} className={styles.stepHeading}>Etapa {step} de 2 · {step===1?"Prepare seu conteúdo":authentication?"Confira seu código de acesso":"Personalize a mensagem"}</h4>
        <fieldset disabled={disabled}>
          {step === 1 && <>
          <section className={styles.section}>
            <div className={styles.sectionTitle}><span>1</span><div><h4>Identifique seu modelo</h4><p>Encontre a mensagem com facilidade depois.</p></div></div>
            <label className={styles.label}>Nome do modelo<input className={field} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="novidades_e_ofertas" required pattern="[a-z][a-z0-9_]{2,511}" maxLength={512}/><small className={styles.hint}>Use letras minúsculas, números e sublinhado. Exemplo: boas_vindas.</small></label>
            <div className={styles.fields}><label className={styles.label}>Objetivo da mensagem<select className={field} value={draft.category} onChange={e => { setDraft({ ...draft, category: e.target.value }); if(e.target.value !== "MARKETING") setFormat("text"); }}><option value="MARKETING">Marketing · ofertas e novidades</option><option value="UTILITY">Utilidade · pedidos e agendamentos</option><option value="AUTHENTICATION">Autenticação · código de acesso</option></select></label><label className={styles.label}>Idioma<select className={field} value={language} onChange={e => setLanguage(e.target.value)}><option value="pt_BR">Português (Brasil)</option><option value="en_US">Inglês</option><option value="es">Espanhol</option></select></label></div>
          </section>
          </>}
          {authentication && step === 2 && <section className={styles.section}><div className={styles.sectionTitle}><span>2</span><div><h4>Código de acesso</h4><p>A Meta define o texto. Seu sistema gera e valida o código; a ConnectyHub entrega pelo WhatsApp.</p></div></div><label className={styles.label}>Validade exibida (minutos)<input className={field} type="number" min={1} max={90} value={codeExpirationMinutes} onChange={e=>setCodeExpirationMinutes(Number(e.target.value))}/></label><label className={styles.label}><span><input type="checkbox" checked={securityRecommendation} onChange={e=>setSecurityRecommendation(e.target.checked)}/> Incluir recomendação para não compartilhar o código</span></label><p className={styles.hint}>Botão Copiar código incluído. A validade real é controlada pelo seu sistema. Envio individual pela API, sem campanhas de códigos.</p></section>}
          {!authentication && <>
          {step === 1 && <>
          <TemplateMediaFields format={format} onFormat={value => { setFormat(value); if (value === "carousel") setDraft({...draft, category: "MARKETING"}); }} image={image} onImage={setImage} cards={cards} onCards={setCards} uploadUrl={uploadUrl} uploading={uploading} onUploading={setUploading} onError={setError}/>
          {format === "survey" && <SurveyFields value={survey} onChange={setSurvey}/>}
          </>}
          {step === 2 && <>
          <section className={styles.section}>
            <div className={styles.sectionTitle}><span>3</span><div><h4>Escreva sua mensagem</h4><p>Uma mensagem clara, com o jeito da sua empresa.</p></div></div>
            <div className={styles.composer}><textarea ref={input} aria-label="Mensagem do modelo" value={draft.text} maxLength={bodyLimit} required placeholder="Olá! Temos uma novidade para compartilhar com você…" onSelect={e => { selection.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }; }} onChange={e => setDraft({ ...draft, text: e.target.value })}/><div className={styles.toolbar} role="group" aria-label="Formatação da mensagem">
              {([{ format: "bold", title: "Negrito", Icon: Bold }, { format: "italic", title: "Itálico", Icon: Italic }, { format: "strike", title: "Tachado", Icon: Strikethrough }, {format: "mono", title: "Texto monoespaçado", Icon: Type}, {format: "bullets", title: "Lista com marcadores", Icon: List}, {format: "numbers", title: "Lista numerada", Icon: ListOrdered}, {format: "quote", title: "Citação", Icon: Quote}]).map(({ format: action, title, Icon }) => <button type="button" key={action} className={styles.iconButton} aria-label={title} title={title} onMouseDown={e => e.preventDefault()} onClick={() => applyEdit(formatTemplateText(draft.text, selection.current, action as TextFormat))}><Icon size={16}/></button>)}<span>{previewText.length}/1.024{format === "carousel" && signature.trim() ? " · com assinatura" : ""}</span></div></div>
            {lengthError && <p role="alert" className={styles.error}>{lengthError}</p>}
            <div className={styles.variables}><span>Inserir variável</span>{ids.map(n => <button type="button" key={n} className={styles.variableChip} onMouseDown={e => e.preventDefault()} onClick={() => insert(`{{${n}}}`)}>{`{{${n}}}`}</button>)}<button type="button" className={styles.variableChip} disabled={!nextVariable} onMouseDown={e => e.preventDefault()} onClick={() => nextVariable && insert(`{{${nextVariable}}}`)}><Plus size={13}/>{ids.length ? "Nova variável" : "Adicionar variável"}</button></div>
            {variableError && <p role="alert" className={styles.error}>{variableError}</p>}
            {ids.length > 0 && <div className={styles.examples}><p>Preencha exemplos para a análise da Meta. Eles também aparecem na prévia.</p>{ids.map(n => <label key={n} className={styles.label}>Exemplo {`{{${n}}}`}<input className={field} value={examples[n - 1] || ""} placeholder={n === 1 ? "Ex.: Maria" : "Valor de exemplo"} required maxLength={500} onChange={e => setExamples(old => { const next = [...old]; next[n - 1] = e.target.value; return next; })}/></label>)}</div>}
            <div className={styles.signatureField}><label className={styles.label}>Assinatura / rodapé <span className={styles.optional}>Opcional</span><input aria-label="Assinatura / rodapé" className={field} value={signature} maxLength={60} placeholder="Seu nome · Profissão · Registro profissional" onChange={e => setSignature(e.target.value)}/><small className={styles.hint}>{signature.length}/60 · texto simples, sem variáveis</small></label><p>{format === "carousel" ? "No carrossel, a assinatura aparece em itálico no fim da mensagem, antes das imagens. Ela conta no limite do texto." : "Aparece como um rodapé discreto abaixo da mensagem. Acompanhe na prévia ao lado."}</p>{signatureError && <p role="alert" className={styles.error}>{signatureError}</p>}</div>
          </section>
          {format !== "survey" && <TemplateActionFields value={activeActions} onChange={format === "carousel"?setCardActions:setActions} carousel={format === "carousel"}/>}
          </>}
          </>}
          {step === 2 && <div className={styles.destination}>Conta de destino<strong>{destination || "Selecione um número conectado"}</strong><p>A Meta decide a aprovação e a categoria final. Criar o modelo não envia mensagens aos seus contatos.</p></div>}
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <div className={styles.actions}>
            {step===1?<button className={primary} disabled={disabled}>Avançar <ArrowRight size={16}/></button>:<><button type="button" className={secondary} onClick={()=>goToStep(1)}><ArrowLeft size={16}/>Voltar</button><button className={primary} disabled={disabled || !connected || (!authentication && (!!variableError || !!signatureError || !!lengthError))}><Send size={15}/>{submitting ? "Enviando para análise…" : "Enviar para aprovação"}</button></>}
            <button type="button" className={styles.libraryBack} onClick={onCancel}>Voltar à biblioteca</button>
          </div>
          {!connected && <p className={styles.hint}>Conecte e selecione um número para enviar o modelo à sua conta WhatsApp.</p>}
        </fieldset>
        {uncertain && submission?.phase!=="success" && <div className={styles.error}><p>O resultado precisa ser conferido. O reenvio está bloqueado para evitar duplicar o modelo.</p><button type="button" className={secondary} onClick={onCancel}>Conferir na biblioteca</button></div>}
      </form>
      <TemplatePhone template={template} values={authentication ? ["123456"] : examples} destination={destination} previewDialogRef={previewDialog}/>
    </div>
  </section>;
}
