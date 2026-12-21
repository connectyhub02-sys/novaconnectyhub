/**
 * Advantage+ creative enhancements: the automatic touches Meta may apply to the ad's photo, video or texts.
 * Each one is sent explicitly on or off (creative_features_spec, enroll_status OPT_IN/OPT_OUT); Meta silently drops
 * the ones a format does not support. Pure, shared by the panel and the server.
 */
export type Enhancement = "image_touchups" | "image_brightness_and_contrast" | "adapt_to_placement" | "text_optimizations" | "enhance_cta" | "image_animation" | "add_text_overlay" | "video_auto_crop";
export const enhancementChoices: Record<Enhancement, { label: string; hint: string; formats: ("image" | "video" | "carousel")[] }> = {
  image_touchups: { label: "Retoques visuais", hint: "Recorta e ajusta a imagem para cada lugar onde ela aparece.", formats: ["image", "carousel"] },
  image_brightness_and_contrast: { label: "Brilho e contraste", hint: "Ajusta a luz da foto quando isso ajuda a chamar atenção.", formats: ["image", "carousel"] },
  adapt_to_placement: { label: "Ajustar ao posicionamento", hint: "Mostra a versão mais adequada da mídia em Stories, Reels e feed.", formats: ["image", "video", "carousel"] },
  text_optimizations: { label: "Melhorias de texto", hint: "Pode trocar a posição do título, do texto e da descrição para quem responde melhor.", formats: ["image", "video", "carousel"] },
  enhance_cta: { label: "Destacar o botão", hint: "Junta frases-chave do seu texto ao botão de ação.", formats: ["image", "video", "carousel"] },
  image_animation: { label: "Animação da imagem", hint: "Dá um movimento leve à foto parada.", formats: ["image"] },
  add_text_overlay: { label: "Texto sobre a imagem", hint: "Coloca um trecho do seu texto em cima da imagem.", formats: ["image"] },
  video_auto_crop: { label: "Corte automático do vídeo", hint: "Ajusta o formato do vídeo para cada posicionamento.", formats: ["video"] },
};
export const enhancementKeys = Object.keys(enhancementChoices) as Enhancement[];

/** The degrees_of_freedom_spec for the chosen enhancements, or null when nothing was chosen (Meta's defaults). */
export function enhancementSpec(raw: unknown, format: "image" | "video" | "carousel") {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw) || raw.some(k => typeof k !== "string" || !enhancementKeys.includes(k as Enhancement))) throw Error("Melhoria de criativo inválida.");
  const on = new Set(raw as Enhancement[]);
  const features = Object.fromEntries(enhancementKeys.filter(k => enhancementChoices[k].formats.includes(format))
    .map(k => [k, { enroll_status: on.has(k) ? "OPT_IN" : "OPT_OUT" }]));
  return { creative_features_spec: features };
}
