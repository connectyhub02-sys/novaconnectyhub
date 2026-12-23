import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadAiPriceCard, priceAiUnits } from "@/lib/ai-api/operation-pricing";
import { assertContractAccess } from "@/lib/billing/contract-access";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { activityLabel } from "@/lib/whatsapp/activity-profile";
import { loadGeminiCredentials } from "@/lib/gemini/credentials";
import { buildPublicObjectUrl, loadR2Config, resolveR2ObjectKeyFromPublicUrl } from "@/lib/storage/r2";
import { runMeteredMetaGeneration } from "./ai-generation";
import { creativeProducts } from "./creative-studio";
import { uploadClientMetaOrganicMedia } from "./organic-publishing";

const catalogModel = "flash-3.1-image", model = "gemini-3.1-flash-image", feature = "ai_traffic_manager";
export const adImageFormats = { feed: "4:5", square: "1:1", story: "9:16" } as const;
export type AdImageFormat = keyof typeof adImageFormats;
export const MAX_AD_REFERENCES = 4;
export type AdImageBrief = { prompt: string; phrase: string; format: AdImageFormat; productIds: string[]; uploads: string[] };

/** Validates what the panel (or Max) sends. `uploads` are images in base64. */
export function parseAdImageBrief(raw: Record<string, unknown>): AdImageBrief {
  const text = (v: unknown, n: number) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "";
  const productIds = [...new Set(Array.isArray(raw.productIds) ? raw.productIds.map(String) : [])].filter(id => /^[0-9a-f-]{36}$/i.test(id));
  const uploads = (Array.isArray(raw.uploads) ? raw.uploads : []).map(String);
  if (productIds.length + uploads.length > MAX_AD_REFERENCES) throw Error(`Use até ${MAX_AD_REFERENCES} imagens de referência, somando loja e envios.`);
  if (uploads.some(u => u.length > 4_000_000 || !/^[A-Za-z0-9+/]+=*$/.test(u))) throw Error("Uma das imagens enviadas é muito grande ou inválida.");
  const prompt = text(raw.prompt, 800);
  if (prompt.length < 8 && !productIds.length && !uploads.length) throw Error("Descreva a imagem, escolha produtos da loja ou envie uma foto.");
  return { prompt, phrase: text(raw.phrase, 60), format: raw.format === "square" || raw.format === "story" ? raw.format : "feed", productIds, uploads };
}
const units = (references: number, image = 1120, text = 200) => ({ input: 700 + references * 1200, image_output: image, output: text });
async function prices(client: SupabaseClient, org: string) {
  const access = await assertContractAccess(org, client), card = await loadAiPriceCard(client, catalogModel, access.plan_code);
  if (!["input", "output", "image_output"].every(m => card[m]?.credits > 0)) throw Error("Tarifa de imagem indisponível; geração bloqueada.");
  return { card, internal: access.plan_code === "internal" };
}
/** Expected and largest consumption in credits. Nothing is generated or charged here. */
export async function quoteAdImage(client: SupabaseClient, org: string, brief: AdImageBrief) {
  const { card, internal } = await prices(client, org), n = brief.productIds.length + brief.uploads.length;
  return { estimate: Math.ceil(priceAiUnits(card, units(n)).credits), reservation: Math.ceil(priceAiUnits(card, units(n, 1680, 3000)).credits), internal };
}
/** Every reference is opened and saved again as a small JPG: guarantees it is an image and drops hidden data. */
async function normalize(bytes: Buffer) {
  try { return await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize(1280, 1280, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer(); }
  catch { throw Error("Uma das imagens não pôde ser aberta. Envie JPG, PNG ou WEBP."); }
}
/** Photo of a product, only when it lives in our own storage (never fetches an outside address). */
async function productPhoto(client: SupabaseClient, url: string | null) {
  const config = await loadR2Config(client), key = config.ok && url ? resolveR2ObjectKeyFromPublicUrl(config.config.publicUrl, url) : null;
  if (!config.ok || !key || key.includes("..")) return null;
  const r = await fetch(buildPublicObjectUrl(config.config.publicUrl, key), { redirect: "error", signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!r?.ok || Number(r.headers.get("content-length")) > 15_000_000) return null;
  return normalize(Buffer.from(await r.arrayBuffer())).catch(() => null);
}
export function adImagePrompt(brief: AdImageBrief, company: { name: string; niche: string; products: { title: string }[] }, photos: number) {
  const place = brief.format === "story" ? "Vertical para Stories e Reels: deixe livres os 15% de cima e os 20% de baixo, sem nada importante." : "Para o feed do Instagram e do Facebook: assunto principal grande e central.";
  return ["Crie UMA imagem publicitária realista e bem acabada para um anúncio pago no Instagram e no Facebook.",
    `Empresa: ${company.name}. Ramo: ${company.niche}.`, company.products.length ? `Produto(s) em destaque: ${company.products.map(p => p.title).join("; ")}.` : "",
    photos ? "As imagens anexas são da empresa. Preserve fielmente o produto (forma, cor, rótulo e proporção) e, se houver logotipo, use exatamente como está. Melhore cenário, luz e composição." : "",
    brief.prompt ? `Pedido do dono: ${brief.prompt}` : "", place,
    brief.phrase ? `Escreva na imagem somente esta frase, grande, legível e sem erros: "${brief.phrase}".` : "Não escreva nenhum texto na imagem, além do que já existir no rótulo ou logotipo enviado.",
    "Não invente preço, desconto, selo, marca, logotipo ou depoimento. Sem antes e depois, sem botões falsos, sem conteúdo sexual ou violento, sem pessoas famosas."].filter(Boolean).join("\n");
}
type Part = { inlineData?: { mimeType?: string; data?: string } };
type Saved = { id: string; fileName: string; contentType: string; storageUrl: string };

/** Creates the image with the company's own credits and stores it in its library. */
export async function generateAdImage(client: SupabaseClient, org: string, userId: string, id: string, brief: AdImageBrief) {
  const [{ card }, credentials, company, activity, catalog] = await Promise.all([prices(client, org), loadGeminiCredentials(client),
    client.from("organizations").select("name").eq("id", org).maybeSingle(), getCompanyActivity(client, org).catch(() => null), brief.productIds.length ? creativeProducts(client, org) : Promise.resolve([])]);
  const products = brief.productIds.map(p => catalog.find(c => c.id === p)).filter(p => p !== undefined);
  if (products.length !== brief.productIds.length) throw Error("Um dos produtos não está mais na loja. Escolha de novo.");
  const photos = [...(await Promise.all(products.map(p => productPhoto(client, p.image)))).filter(p => p !== null), ...await Promise.all(brief.uploads.map(u => normalize(Buffer.from(u, "base64"))))];
  if (products.length && !photos.length) throw Error("Não consegui abrir a foto deste produto. Envie a foto pelo botão Enviar imagens.");
  const prompt = adImagePrompt(brief, { name: String(company.data?.name ?? "empresa"), niche: (activity ? activityLabel(activity) : null) ?? "não informado", products }, photos.length);
  // The file goes to the library before the answer is recorded, so the database never keeps a heavy image.
  const store = async (data: Record<string, unknown>) => {
    const part = imagePart(data), bytes = part?.inlineData?.data ? Buffer.from(part.inlineData.data, "base64") : null;
    if (!part?.inlineData || !bytes?.length) return data;
    try {
      const media = await uploadClientMetaOrganicMedia({ client, userId, organizationId: org, bytes: new Uint8Array(bytes), contentType: part.inlineData.mimeType ?? "image/png", keepFile: true, fileName: `ia-${id.slice(0, 8)}.jpg` });
      part.inlineData.data = "";
      return { ...data, connecty_media: { id: media.id, fileName: media.fileName, contentType: media.contentType, storageUrl: media.storageUrl } satisfies Saved };
    } catch { return data; }
  };
  const receipt = await runMeteredMetaGeneration({ client, org, user: userId, id, feature, model, apiKey: credentials.apiKey, inputTokens: 0, maxOutput: 0, compact: store,
    card: { prices: card, reserve: units(photos.length, 1680, 3000) },
    identity: { kind: "ad_image", ...brief, uploads: brief.uploads.map(u => createHash("sha256").update(u).digest("hex")) },
    body: { contents: [{ role: "user", parts: [{ text: prompt }, ...photos.map(p => ({ inlineData: { mimeType: "image/jpeg", data: p.toString("base64") } }))] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: adImageFormats[brief.format], imageSize: "1K" } } } });
  let data = receipt.data as Record<string, unknown>;
  if (!imagePart(data)) throw Error("A IA não entregou uma imagem para este pedido. Mude a descrição e tente de novo.");
  if (!data.connecty_media) {
    // The storage failed the first time: the image is still preserved, so try once more without generating again.
    data = await store(data);
    if (!data.connecty_media) throw Error("A imagem foi criada e está guardada, mas não entrou na biblioteca. Toque em Criar de novo: não será cobrada outra vez.");
    await client.from("meta_ai_charges").update({ provider_response: data }).eq("organization_id", org).eq("id", id);
  }
  return { media: data.connecty_media as Saved, chargeCredits: receipt.chargeCredits };
}
const imagePart = (data: Record<string, unknown>) => ((data.candidates as { content?: { parts?: Part[] } }[] | undefined) ?? []).flatMap(c => c.content?.parts ?? []).find(p => p.inlineData);
