import { templateInput } from "./whatsapp-policy";
import type { OfficialTemplate, TemplateComponent } from "./whatsapp-workspace-policy";

export type TemplateImage = { id: string; filename: string; previewUrl: string };
export type ImageCardDraft = { id: string; text: string; image?: TemplateImage };
export const templateImageMaxBytes = 5 * 1024 * 1024;
export const assetIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function parseMediaTemplate(body: Record<string, unknown>) {
  const format = String(body.format || "text");
  if (!["text", "image", "carousel"].includes(format)) throw new Error("Escolha texto, imagem ou carrossel.");
  const base = templateInput({ ...body, ...(format === "carousel" ? { buttons: [] } : {}) });
  function imageId(value: unknown) {
    if (typeof value !== "string" || !assetIdPattern.test(value)) throw new Error("Envie a imagem antes de enviar o modelo para aprovação.");
    return value;
  }
  const cards: Array<{ assetId: string; text: string }> = [];
  let button = "";
  if (format === "carousel") {
    if (base.category !== "MARKETING") throw new Error("Carrosséis são modelos de Marketing.");
    if (!Array.isArray(body.cards) || body.cards.length < 2 || body.cards.length > 10) throw new Error("Adicione de 2 a 10 cartões ao carrossel.");
    button = String(body.cardButton || "").trim();
    if (!button || button.length > 20 || /\{\{|[\r\n]/.test(button)) throw new Error("Escreva o botão dos cartões com até 20 caracteres.");
    for (const value of body.cards) {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Cartão inválido.");
      const text = String(value.text || "").trim();
      if (!text || text.length > 160 || /\{\{|\}\}/.test(text)) throw new Error("Escreva uma descrição de até 160 caracteres em cada cartão, sem variáveis.");
      cards.push({ assetId: imageId(value.assetId), text });
    }
  }
  const assetIds = format === "image" ? [imageId(body.assetId)] : cards.map(c => c.assetId);
  return { base, format, assetIds, cards, button };
}

export function mediaTemplatePayload(draft: ReturnType<typeof parseMediaTemplate>, handles: Record<string, string>) {
  function header(id: string): TemplateComponent {
    const handle = handles[id];
    if (!handle || !/^\d+:/.test(handle) || handle.length > 8192) throw new Error("A Meta não confirmou a amostra da imagem. Tente novamente.");
    return { type: "HEADER", format: "IMAGE", example: { header_handle: [handle] } };
  }
  const components: TemplateComponent[] = [...draft.base.components];
  if (draft.format === "image") components.unshift(header(draft.assetIds[0]));
  if (draft.format === "carousel") components.push({ type: "CAROUSEL", cards: draft.cards.map(c => ({ components: [header(c.assetId), { type: "BODY", text: c.text }, { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: draft.button }] }] })) });
  return { ...draft.base, components };
}

/** Approval samples rotate independently of the approved definition. Never compare their URLs. */
export function templateDefinition(components: TemplateComponent[]): string {
  return JSON.stringify(components.map(c => ({ type: c.type.toUpperCase(), ...(c.format ? { format: c.format.toUpperCase() } : {}), ...(c.text !== undefined ? { text: c.text } : {}),
    ...(c.buttons ? { buttons: c.buttons.map(b => ({ type: b.type.toUpperCase(), text: b.text, ...(b.url ? { url: b.url } : {}), ...(b.phone_number ? { phone_number: b.phone_number } : {}) })) } : {}),
    ...(c.cards ? { cards: c.cards.map(card => templateDefinition(card.components)) } : {}) })));
}

export function templateImageCount(template: OfficialTemplate) {
  const carousel = template.components.find(c => c.type === "CAROUSEL");
  if (carousel) return carousel.cards?.length || 0;
  return template.components.some(c => c.type === "HEADER" && c.format === "IMAGE") ? 1 : 0;
}
