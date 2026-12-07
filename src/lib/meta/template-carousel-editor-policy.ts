import { templateImageMaxBytes, type ImageCardDraft } from "./template-media-policy";

type ImageFile = {name: string; type: string; size: number};
export function validateTemplateImage(file: ImageFile) {
  if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > templateImageMaxBytes)
    throw new Error(`${file.name}: selecione uma imagem JPG ou PNG de até 5 MB.`);
}
export function imageFilenameCaption(filename: string) {
  return (filename.split(/[\\/]/).pop() || "")
    .replace(/\.(?:jpe?g|png)$/i, "").replace(/[_-]+/g, " ")
    .replace(/[{}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim()
    .slice(0, 160).replace(/[\uD800-\uDBFF]$/, "") || "Imagem";
}
export function replacementImageCaption(card: ImageCardDraft, filename: string) {
  return !card.text.trim() || (card.image && card.text === imageFilenameCaption(card.image.filename))
    ? imageFilenameCaption(filename) : card.text;
}
/** Reserve empty slots in order, then append; never replace an existing image or edited caption. */
export function planCarouselImages(cards: ImageCardDraft[], files: readonly ImageFile[], newId: () => string) {
  const available = cards.filter(c => !c.image).length + 10 - cards.length;
  if (!files.length) throw new Error("Selecione as imagens do carrossel.");
  if (files.length > available) throw new Error(`Você pode adicionar mais ${available} ${available === 1 ? "imagem" : "imagens"}. O carrossel aceita até 10 fotos.`);
  files.forEach(validateTemplateImage);
  const next = cards.map(c => ({...c}));
  const empty = next.map((c, i) => c.image ? -1 : i).filter(i => i >= 0);
  const targets = files.map((file, i) => {
    const index = empty[i] ?? next.length;
    if (!next[index]) next.push({id: newId(), text: ""});
    if (!next[index].text.trim()) next[index].text = imageFilenameCaption(file.name);
    return next[index].id;
  });
  return {cards: next, targets};
}
