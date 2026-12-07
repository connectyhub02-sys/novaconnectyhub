"use client";
import { useRef } from "react";
import { ArrowDown, ArrowUp, GalleryHorizontalEnd, ImageIcon, LoaderCircle, Plus, Text, Trash2, Upload } from "lucide-react";
import { templateImageMaxBytes, type TemplateImage, type ImageCardDraft } from "@/lib/meta/template-media-policy";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";
import styles from "./meta-template-studio.module.css";

export type TemplateFormat = "text" | "image" | "carousel";
export function TemplateMediaFields(p: {
  format: TemplateFormat; onFormat: (format: TemplateFormat) => void;
  image?: TemplateImage; onImage: (image: TemplateImage) => void;
  cards: ImageCardDraft[]; onCards: (cards: ImageCardDraft[]) => void;
  cardButton: string; onCardButton: (text: string) => void;
  uploadUrl: string; uploading: boolean; onUploading: (busy: boolean) => void; onError: (message: string) => void;
}) {
  const upload = async (file: File, onDone: (image: TemplateImage) => void) => {
    if (p.uploading) return;
    if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > templateImageMaxBytes) { p.onError("Selecione uma imagem JPG ou PNG de até 5 MB."); return; }
    p.onUploading(true); p.onError("");
    try {
      const form = new FormData(); form.append("file", file);
      const response = await fetch(p.uploadUrl, {method: "POST", body: form});
      const result = await response.json();
      if (!response.ok || !result.asset?.id || !result.asset?.previewUrl) throw new Error(result.error || "Não foi possível guardar a imagem.");
      onDone(result.asset);
    } catch (e) { p.onError(e instanceof Error ? e.message : "Falha ao carregar imagem."); }
    finally { p.onUploading(false); }
  };
  return <section className={styles.section} aria-label="Formato e imagens">
    <div className={styles.sectionTitle}><span>2</span><div><h4>Escolha o formato</h4><p>Conte sua história com texto, uma imagem ou vários cartões.</p></div></div>
    <div className={styles.formatOptions}>
      {([{id: "text", title: "Texto", caption: "Direto ao ponto", Icon: Text}, {id: "image", title: "Imagem", caption: "Uma foto em destaque", Icon: ImageIcon}, {id: "carousel", title: "Carrossel", caption: "De 2 a 10 cartões", Icon: GalleryHorizontalEnd}] as const).map(({id, title, caption, Icon}) => <button type="button" key={id} aria-pressed={p.format === id} className={styles.formatOption} onClick={() => p.onFormat(id)}><Icon size={21}/><strong>{title}</strong><small>{caption}</small></button>)}
    </div>
    {p.format === "image" && <ImageUpload image={p.image} label="Imagem do modelo" uploading={p.uploading} onFile={file => void upload(file, p.onImage)}/>}
    {p.format === "carousel" && <div className={styles.cardEditorList}>
      <p className={styles.hint}>Os cartões aparecem lado a lado no WhatsApp. Use imagens com o mesmo enquadramento; a prévia mostra o recorte horizontal.</p>
      {p.cards.map((card, index) => <section key={card.id} className={styles.cardEditor} aria-label={`Cartão ${index + 1}`}>
        <div className={styles.cardEditorHeading}><strong>Cartão {index + 1}</strong><div>
          <button type="button" className={styles.iconButton} disabled={!index} aria-label={`Mover cartão ${index + 1} para cima`} onClick={() => { const next = [...p.cards]; [next[index-1], next[index]] = [next[index], next[index-1]]; p.onCards(next); }}><ArrowUp size={16}/></button>
          <button type="button" className={styles.iconButton} disabled={index === p.cards.length - 1} aria-label={`Mover cartão ${index + 1} para baixo`} onClick={() => { const next = [...p.cards]; [next[index+1], next[index]] = [next[index], next[index+1]]; p.onCards(next); }}><ArrowDown size={16}/></button>
          <button type="button" className={styles.iconButton} disabled={p.cards.length <= 2} aria-label={`Remover cartão ${index + 1}`} onClick={() => p.onCards(p.cards.filter(c => c.id !== card.id))}><Trash2 size={16}/></button>
        </div></div>
        <ImageUpload image={card.image} label={`Imagem do cartão ${index + 1}`} uploading={p.uploading} onFile={file => void upload(file, image => p.onCards(p.cards.map(c => c.id === card.id ? {...c, image} : c)))}/>
        <label className={styles.label}>Descrição do cartão {index + 1}<textarea aria-label={`Descrição do cartão ${index + 1}`} className={field} rows={2} value={card.text} required maxLength={160} placeholder="Destaque o que esta imagem oferece…" onChange={e => p.onCards(p.cards.map(c => c.id === card.id ? {...c, text: e.target.value} : c))}/><small className={styles.hint}>{card.text.length}/160 caracteres · sem variáveis</small></label>
      </section>)}
      {p.cards.length < 10 && <button type="button" className={secondary} onClick={() => p.onCards([...p.cards, {id: crypto.randomUUID(), text: ""}])}><Plus size={16}/>Adicionar cartão</button>}
      <label className={styles.label}>Botão de resposta nos cartões<input className={field} value={p.cardButton} required maxLength={20} onChange={e => p.onCardButton(e.target.value)}/><small className={styles.hint}>O mesmo botão aparece em cada cartão. Exemplo: Quero conhecer.</small></label>
    </div>}
    {p.format !== "text" && <p className={styles.mediaNote}>Envie as imagens uma vez. Elas ficam vinculadas ao modelo e serão usadas automaticamente nas campanhas após a aprovação.</p>}
  </section>;
}

function ImageUpload({image, label, uploading, onFile}: {image?: TemplateImage; label: string; uploading: boolean; onFile: (file: File) => void}) {
  const input = useRef<HTMLInputElement>(null);
  return <div className={styles.uploadBox}>
    {image ? <div className={styles.uploadedImage}>
      {/* Private image is served through the authenticated same-origin route. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.previewUrl} alt={label}/><div><strong>{image.filename}</strong><small>Imagem salva para este modelo</small></div>
    </div> : <div className={styles.uploadPrompt}><ImageIcon size={26}/><strong>{label}</strong><span>JPG ou PNG · até 5 MB</span></div>}
    <button type="button" className={image ? secondary : primary} disabled={uploading} aria-label={image ? `Trocar ${label.toLowerCase()}` : `Carregar ${label.toLowerCase()}`} onClick={() => input.current?.click()}>{uploading ? <LoaderCircle size={16} className="animate-spin"/> : <Upload size={16}/>} {uploading ? "Salvando imagem…" : image ? "Trocar imagem" : "Carregar imagem"}</button>
    <input ref={input} type="file" className="hidden" accept="image/jpeg,image/png" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file); }}/>
  </div>;
}
