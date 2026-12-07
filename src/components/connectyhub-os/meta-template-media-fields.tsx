"use client";
import { useRef } from "react";
import { GalleryHorizontalEnd, ImageIcon, LoaderCircle, Text, Upload } from "lucide-react";
import { templateImageMaxBytes, type TemplateImage, type ImageCardDraft } from "@/lib/meta/template-media-policy";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";
import { CarouselEditor } from "./meta-carousel-editor";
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
      <CarouselEditor cards={p.cards} onCards={p.onCards} uploadUrl={p.uploadUrl} uploading={p.uploading} onUploading={p.onUploading} onError={p.onError}/>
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
