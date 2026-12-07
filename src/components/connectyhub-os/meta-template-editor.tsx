"use client";

import { useRef, useState } from "react";
import { Bold, Italic, Plus, Send, Strikethrough, Trash2 } from "lucide-react";
import { variableCount } from "@/lib/meta/whatsapp-policy";
import type { OfficialTemplate } from "@/lib/meta/whatsapp-workspace-policy";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";
import { TemplatePhone } from "./meta-template-phone";
import { parseMediaTemplate, type TemplateImage, type ImageCardDraft } from "@/lib/meta/template-media-policy";
import { TemplateMediaFields, type TemplateFormat } from "./meta-template-media-fields";
import styles from "./meta-template-studio.module.css";

export type TemplateDraft = { name: string; text: string; category: string; buttons: readonly string[] };

export function TemplateEditor({ initial, destination, connected, busy, uploadUrl, onCancel, onCreate }: {
  uploadUrl: string; initial: TemplateDraft; destination: string; connected: boolean; busy: boolean;
  onCancel: () => void; onCreate: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [language, setLanguage] = useState("pt_BR");
  const [examples, setExamples] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [format, setFormat] = useState<TemplateFormat>("text");
  const [image, setImage] = useState<TemplateImage>();
  const [cards, setCards] = useState<ImageCardDraft[]>([{id: "first", text: ""}, {id: "second", text: ""}]);
  const [cardButton, setCardButton] = useState("Quero conhecer");
  const [uploading, setUploading] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const requestKey = useRef<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const lock = useRef(false);
  const selection = useRef({ start: initial.text.length, end: initial.text.length });
  const ids = [...new Set([...draft.text.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1])))].filter(n => n >= 1 && n <= 10).sort((a, b) => a - b);
  let variableError = "";
  try { variableCount(draft.text); } catch { variableError = "Use variáveis em sequência: {{1}}, {{2}}… até {{10}}."; }
  const nextVariable = Array.from({ length: 10 }, (_, i) => i + 1).find(n => !ids.includes(n));
  const disabled = busy || submitting || uploading || uncertain;
  const template: OfficialTemplate = {
    id: "draft", name: draft.name, status: "Rascunho", category: draft.category, language,
    components: [{ type: "BODY", text: draft.text }, { type: "BUTTONS", buttons: draft.buttons.filter(b => b.trim()).map(text => ({ type: "QUICK_REPLY", text })) }],
  };
  if (format === "image") {
    template.components.unshift({type: "HEADER", format: "IMAGE"});
    template.media = {ready: !!image, assets: image ? [image] : []};
  }
  if (format === "carousel") {
    template.components = [{type: "BODY", text: draft.text}, {type: "CAROUSEL", cards: cards.map(card => ({components: [{type: "HEADER", format: "IMAGE"}, {type: "BODY", text: card.text}, {type: "BUTTONS", buttons: [{type: "QUICK_REPLY", text: cardButton}]}]}))}];
    template.media = {ready: cards.every(c => !!c.image), assets: cards.map(c => c.image || {id: c.id, filename: "", previewUrl: ""})};
  }
  function insert(value: string, wrap = false) {
    const { start, end } = selection.current;
    const selected = draft.text.slice(start, end);
    const inserted = wrap ? `${value}${selected || "texto"}${value}` : value;
    const text = draft.text.slice(0, start) + inserted + draft.text.slice(end);
    if (text.length > 1024) { setError("A mensagem pode ter até 1.024 caracteres."); return; }
    setDraft({ ...draft, text }); setError("");
    const nextStart = wrap ? start + value.length : start + inserted.length;
    const nextEnd = wrap ? nextStart + (selected || "texto").length : nextStart;
    selection.current = { start: nextStart, end: nextEnd };
    requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(nextStart, nextEnd); });
  }
  async function submit() {
    if (lock.current || disabled || !connected) return;
    setError("");
    requestKey.current ??= crypto.randomUUID();
    const body = { ...draft, format, assetId: image?.id, cards: cards.map(c => ({assetId: c.image?.id, text: c.text})), cardButton, requestKey: requestKey.current, language, text: draft.text.trim(), buttons: draft.buttons.map(b => b.trim()).filter(Boolean), examples: examples.slice(0, ids.length) };
    try { parseMediaTemplate(body); } catch (e) { setError(e instanceof Error ? e.message : "Revise os campos do modelo."); return; }
    lock.current = true; setSubmitting(true);
    try { await onCreate(body); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir. Confira Meus modelos antes de tentar novamente."); if (!(e instanceof Error) || !("uncertain" in e) || e.uncertain !== false) setUncertain(true); }
    finally { lock.current = false; setSubmitting(false); }
  }
  return <section className={styles.studio} aria-label="Editor de modelo">
    <header className={styles.studioHeader}><div><span className={styles.eyebrow}>Estúdio de modelos</span><h3>Uma boa conversa começa aqui.</h3><p>Escreva, personalize e confira como vai aparecer no celular.</p></div><span className={styles.draftBadge}><span/>Rascunho</span></header>
    <div className={styles.studioGrid}>
      <form className={styles.form} onSubmit={e => { e.preventDefault(); void submit(); }}>
        <fieldset disabled={disabled}>
          <section className={styles.section}>
            <div className={styles.sectionTitle}><span>1</span><div><h4>Identifique seu modelo</h4><p>Encontre a mensagem com facilidade depois.</p></div></div>
            <label className={styles.label}>Nome do modelo<input className={field} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="novidades_e_ofertas" required pattern="[a-z][a-z0-9_]{2,511}" maxLength={512}/><small className={styles.hint}>Use letras minúsculas, números e sublinhado. Exemplo: boas_vindas.</small></label>
            <div className={styles.fields}><label className={styles.label}>Objetivo da mensagem<select className={field} value={draft.category} disabled={format === "carousel"} onChange={e => setDraft({ ...draft, category: e.target.value })}><option value="MARKETING">Marketing · ofertas e novidades</option><option value="UTILITY">Utilidade · pedidos e agendamentos</option></select></label><label className={styles.label}>Idioma<select className={field} value={language} onChange={e => setLanguage(e.target.value)}><option value="pt_BR">Português (Brasil)</option><option value="en_US">Inglês</option><option value="es">Espanhol</option></select></label></div>
          </section>
          <TemplateMediaFields format={format} onFormat={value => { setFormat(value); if (value === "carousel") setDraft({...draft, category: "MARKETING"}); }} image={image} onImage={setImage} cards={cards} onCards={setCards} cardButton={cardButton} onCardButton={setCardButton} uploadUrl={uploadUrl} uploading={uploading} onUploading={setUploading} onError={setError}/>
          <section className={styles.section}>
            <div className={styles.sectionTitle}><span>3</span><div><h4>Escreva sua mensagem</h4><p>Uma mensagem clara, com o jeito da sua empresa.</p></div></div>
            <div className={styles.composer}><textarea ref={input} aria-label="Mensagem do modelo" value={draft.text} maxLength={1024} required placeholder="Olá! Temos uma novidade para compartilhar com você…" onSelect={e => { selection.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }; }} onChange={e => setDraft({ ...draft, text: e.target.value })}/><div className={styles.toolbar}>
              {([{ mark: "*", title: "Negrito", Icon: Bold }, { mark: "_", title: "Itálico", Icon: Italic }, { mark: "~", title: "Tachado", Icon: Strikethrough }]).map(({ mark, title, Icon }) => <button type="button" key={mark} className={styles.iconButton} aria-label={title} title={title} onMouseDown={e => e.preventDefault()} onClick={() => insert(mark, true)}><Icon size={16}/></button>)}<span>{draft.text.length}/1.024</span></div></div>
            <div className={styles.variables}><span>Inserir variável</span>{ids.map(n => <button type="button" key={n} className={styles.variableChip} onMouseDown={e => e.preventDefault()} onClick={() => insert(`{{${n}}}`)}>{`{{${n}}}`}</button>)}<button type="button" className={styles.variableChip} disabled={!nextVariable} onMouseDown={e => e.preventDefault()} onClick={() => nextVariable && insert(`{{${nextVariable}}}`)}><Plus size={13}/>{ids.length ? "Nova variável" : "Adicionar variável"}</button></div>
            {variableError && <p role="alert" className={styles.error}>{variableError}</p>}
            {ids.length > 0 && <div className={styles.examples}><p>Preencha exemplos para a análise da Meta. Eles também aparecem na prévia.</p>{ids.map(n => <label key={n} className={styles.label}>Exemplo {`{{${n}}}`}<input className={field} value={examples[n - 1] || ""} placeholder={n === 1 ? "Ex.: Maria" : "Valor de exemplo"} required maxLength={500} onChange={e => setExamples(old => { const next = [...old]; next[n - 1] = e.target.value; return next; })}/></label>)}</div>}
          </section>
          {format !== "carousel" && <section className={styles.section}>
            <div className={styles.sectionTitle}><span>4</span><div><h4>Facilite a resposta</h4><p>Adicione até 3 botões de resposta rápida. Opcional.</p></div></div>
            {draft.buttons.map((button, index) => <div className={styles.buttonRow} key={index}><span>{index + 1}</span><input className={field} aria-label={`Texto do botão ${index + 1}`} value={button} maxLength={20} placeholder="Ex.: Quero saber mais" onChange={e => setDraft({ ...draft, buttons: draft.buttons.map((b, i) => i === index ? e.target.value : b) })}/><button type="button" className={styles.iconButton} aria-label={`Remover botão ${index + 1}`} onClick={() => setDraft({ ...draft, buttons: draft.buttons.filter((_, i) => i !== index) })}><Trash2 size={16}/></button></div>)}
            {draft.buttons.length < 3 && <button type="button" className={secondary} onClick={() => setDraft({ ...draft, buttons: [...draft.buttons, ""] })}><Plus size={15}/>Adicionar botão</button>}
          </section>}
          <div className={styles.destination}>Conta de destino<strong>{destination || "Selecione um número conectado"}</strong><p>A Meta decide a aprovação e a categoria final. Criar o modelo não envia mensagens aos seus contatos.</p></div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <div className={styles.actions}><button className={primary} disabled={disabled || !connected || !!variableError}><Send size={15}/>{submitting ? "Enviando para análise…" : "Enviar para aprovação"}</button><button type="button" className={secondary} onClick={onCancel}>Voltar à biblioteca</button></div>
          {!connected && <p className={styles.hint}>Conecte e selecione um número para enviar o modelo à sua conta WhatsApp.</p>}
        </fieldset>
        {uncertain && <div className={styles.error}><p>O resultado precisa ser conferido. O reenvio está bloqueado para evitar duplicar o modelo.</p><button type="button" className={secondary} onClick={onCancel}>Conferir na biblioteca</button></div>}
      </form>
      <TemplatePhone template={template} values={examples} destination={destination}/>
    </div>
  </section>;
}
