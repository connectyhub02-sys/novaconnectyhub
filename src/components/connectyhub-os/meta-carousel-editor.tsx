"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ImageIcon, LoaderCircle, RefreshCw, Trash2, Upload } from "lucide-react";
import type { ImageCardDraft, TemplateImage } from "@/lib/meta/template-media-policy";
import { planCarouselImages, replacementImageCaption, validateTemplateImage } from "@/lib/meta/template-carousel-editor-policy";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";
import styles from "./meta-template-studio.module.css";

type UploadItem = {cardId: string; file: File; text?: string};
export function CarouselEditor(p: {
  cards: ImageCardDraft[]; onCards: (cards: ImageCardDraft[]) => void;
  uploadUrl: string; uploading: boolean; onUploading: (busy: boolean) => void;
  onError: (error: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null), rail = useRef<HTMLDivElement>(null);
  const lock = useRef(false), controller = useRef<AbortController | null>(null);
  const [activeId, setActiveId] = useState(p.cards[0]?.id || "");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState<Record<string, {file: File; error: string}>>({});
  const [progress, setProgress] = useState<{done: number; total: number} | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const active = Math.max(0, p.cards.findIndex(c => c.id === activeId));
  const filled = p.cards.filter(c => c.image).length;
  const remaining = 10 - filled;
  function go(index: number) {
    const element = rail.current?.children[index] as HTMLElement | undefined;
    const first = rail.current?.firstElementChild as HTMLElement | null;
    if (!element || !first) return;
    setActiveId(element.dataset.cardId || "");
    rail.current?.scrollTo({left: element.offsetLeft - first.offsetLeft, behavior: "smooth"});
  }
  async function upload(items: UploadItem[], initial: ImageCardDraft[]) {
    if (lock.current || p.uploading) return;
    lock.current = true; p.onUploading(true); p.onError(""); setError("");
    const abort = new AbortController(); controller.current = abort;
    let next = initial;
    const failures = {...failed}; items.forEach(item => {delete failures[item.cardId];}); setFailed(failures);
    p.onCards(next); setActiveId(items[0].cardId);
    requestAnimationFrame(() => go(next.findIndex(c => c.id === items[0].cardId)));
    setProgress({done: 0, total: items.length});
    try {
      for (const [index, item] of items.entries()) {
        if (abort.signal.aborted) break;
        try {
          const form = new FormData(); form.append("file", item.file);
          const response = await fetch(p.uploadUrl, {method: "POST", body: form, signal: abort.signal});
          const result = await response.json();
          if (!response.ok || !result.asset?.id || !result.asset?.previewUrl) throw new Error(result.error || "Não foi possível salvar a imagem.");
          if (abort.signal.aborted) break;
          const image = result.asset as TemplateImage;
          next = next.map(c => c.id === item.cardId ? {...c, image, text: item.text ?? c.text} : c);
          p.onCards(next);
        } catch (e) {
          if (abort.signal.aborted) break;
          failures[item.cardId] = {file: item.file, error: e instanceof Error ? e.message : "Falha ao carregar imagem."};
          setFailed({...failures});
        }
        setProgress({done: index + 1, total: items.length});
      }
    } finally {
      lock.current = false;
      if (!abort.signal.aborted) {p.onUploading(false); setProgress(null);}
    }
  }
  function add(files: File[]) {
    if (lock.current || p.uploading) return;
    try {
      const plan = planCarouselImages(p.cards, files, () => crypto.randomUUID());
      void upload(files.map((file, i) => ({file, cardId: plan.targets[i]})), plan.cards);
    } catch (e) {setError(e instanceof Error ? e.message : "Revise as imagens selecionadas.");}
  }
  function replace(card: ImageCardDraft, file: File) {
    try {
      validateTemplateImage(file);
      void upload([{cardId: card.id, file, text: replacementImageCaption(card, file.name)}], p.cards);
    } catch (e) {setError(e instanceof Error ? e.message : "Revise a imagem.");}
  }
  function move(index: number, direction: -1 | 1) {
    const next = [...p.cards]; [next[index], next[index + direction]] = [next[index + direction], next[index]];
    p.onCards(next); setActiveId(p.cards[index].id);
    requestAnimationFrame(() => go(index + direction));
  }
  const failedItems = p.cards.flatMap(c => failed[c.id] ? [{cardId: c.id, file: failed[c.id].file, text: replacementImageCaption(c, failed[c.id].file.name)}] : []);
  return <div className={styles.carouselWorkspace}>
    <div className={styles.carouselEditorHeader}>
      <div><strong>Monte seu carrossel</strong><p>Selecione várias fotos de uma vez. Depois, deslize para editar.</p></div>
      <span className={styles.photoCount}>{filled}/10 fotos</span>
      <button type="button" className={primary} disabled={p.uploading || !remaining} onClick={() => input.current?.click()}><Upload size={16}/>{filled ? "Adicionar imagens" : "Selecionar imagens"}</button>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png" className="hidden" aria-label="Selecionar várias imagens do carrossel" onChange={e => {const files = Array.from(e.target.files || []); e.target.value = ""; if (files.length) add(files);}}/>
      <small>De 2 a 10 fotos · JPG ou PNG · até 5 MB por imagem</small>
    </div>
    {progress && <div className={styles.batchProgress} role="status"><LoaderCircle size={16} className="animate-spin"/><span>Carregando imagens · {progress.done} de {progress.total}</span><progress max={progress.total} value={progress.done}/></div>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {failedItems.length > 0 && <div className={styles.batchFailure} role="alert"><p>{failedItems.length === 1 ? "Uma imagem não carregou." : `${failedItems.length} imagens não carregaram.`} As outras fotos continuam salvas.</p><button type="button" className={secondary} disabled={p.uploading} onClick={() => void upload(failedItems, p.cards)}><RefreshCw size={14}/>Tentar imagens pendentes</button></div>}
    <div className={styles.editorRail} ref={rail} aria-label="Editar imagens do carrossel" onScroll={() => {
      const container = rail.current; if (!container) return;
      const children = Array.from(container.children) as HTMLElement[];
      const first = children[0]; if (!first) return;
      if (container.scrollLeft > 0 && container.scrollLeft + container.clientWidth >= container.scrollWidth - 2) {setActiveId(children[children.length - 1].dataset.cardId || ""); return;}
      const closest = children.reduce((best, child) => Math.abs(child.offsetLeft - first.offsetLeft - container.scrollLeft) < Math.abs(best.offsetLeft - first.offsetLeft - container.scrollLeft) ? child : best, first);
      setActiveId(closest.dataset.cardId || "");
    }}>
      {p.cards.map((card, index) => <section key={card.id} data-card-id={card.id} className={styles.editorSlide} aria-label={`Cartão ${index + 1}`}>
        <div className={styles.slideHeading}><span>Imagem {index + 1}</span><div>
          <button type="button" className={styles.iconButton} disabled={!index} aria-label={`Mover cartão ${index + 1} para a esquerda`} onClick={() => move(index, -1)}><ArrowLeft size={15}/></button>
          <button type="button" className={styles.iconButton} disabled={index === p.cards.length - 1} aria-label={`Mover cartão ${index + 1} para a direita`} onClick={() => move(index, 1)}><ArrowRight size={15}/></button>
          <button type="button" className={styles.iconButton} disabled={p.cards.length <= 2} aria-label={`Remover cartão ${index + 1}`} onClick={() => {const next = p.cards.filter(c => c.id !== card.id); p.onCards(next); setActiveId(next[Math.min(index, next.length - 1)].id); requestAnimationFrame(() => go(Math.min(index, next.length - 1))); setFailed(old => {const next = {...old}; delete next[card.id]; return next;});}}><Trash2 size={15}/></button>
        </div></div>
        <SlideImage card={card} index={index} onFile={file => replace(card, file)}/>
        <div className={styles.slideContent}>
          <label className={styles.label}>Nome / descrição<textarea aria-label={`Descrição do cartão ${index + 1}`} className={field} rows={3} required maxLength={160} placeholder="O nome da foto aparece aqui. Você pode editar." value={card.text} onChange={e => p.onCards(p.cards.map(c => c.id === card.id ? {...c, text: e.target.value} : c))}/><small className={styles.hint}>{card.text.length}/160 · aparece abaixo da imagem no WhatsApp</small></label>
          {card.image && <p className={styles.originalFilename} title={card.image.filename}>{card.image.filename}</p>}
          {failed[card.id] && <p className={styles.slideError}>{failed[card.id].error}</p>}
        </div>
      </section>)}
    </div>
    <div className={styles.editorNavigation}><button type="button" className={styles.iconButton} disabled={active === 0} aria-label="Imagem anterior no editor" onClick={() => go(active - 1)}><ChevronLeft size={20}/></button><span>Imagem {active + 1} de {p.cards.length} · deslize para os lados</span><button type="button" className={styles.iconButton} disabled={active >= p.cards.length - 1} aria-label="Próxima imagem no editor" onClick={() => go(active + 1)}><ChevronRight size={20}/></button></div>
    <div className={styles.slideTabs} aria-label="Ir para imagem">{p.cards.map((card, index) => <button type="button" key={card.id} aria-label={`Editar imagem ${index + 1}`} aria-current={index === active ? "true" : undefined} title={card.text || `Imagem ${index + 1}`} onClick={() => go(index)}>{index + 1}<span className={card.image ? styles.photoReady : styles.photoEmpty}/></button>)}</div>
  </div>;
}

function SlideImage({card, index, onFile}: {card: ImageCardDraft; index: number; onFile: (file: File) => void}) {
  const input = useRef<HTMLInputElement>(null);
  return <div className={styles.slideImage}>
    {card.image ? <>
      {/* Private media is loaded through the authenticated same-origin endpoint. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.image.previewUrl} alt={`Imagem do cartão ${index + 1}`}/>
    </> : <div><ImageIcon size={30}/><span>Selecione suas fotos no botão acima</span></div>}
    <button type="button" className={styles.replaceImage} aria-label={card.image ? `Trocar imagem do cartão ${index + 1}` : `Carregar imagem do cartão ${index + 1}`} onClick={() => input.current?.click()}><Upload size={14}/>{card.image ? "Trocar imagem" : "Escolher uma foto"}</button>
    <input ref={input} className="hidden" type="file" accept="image/jpeg,image/png" onChange={e => {const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file);}}/>
  </div>;
}
