// Product of the ConnectyHub catalog as the WhatsApp Business catalog (UAZAPI /business/catalog/save) takes it.
// Pure: no I/O.
import type { ClientSalesCatalogItem } from "./shared";

/** "199,90", "199.90", "R$ 1.299,90" → thousandths of the currency ("199900"), or null. */
export function catalogPriceThousandths(value: string | null | undefined) {
  const raw = (value ?? "").replace(/[^\d.,]/g, "");
  if (!raw) return null;
  const lastSep = Math.max(raw.lastIndexOf(","), raw.lastIndexOf("."));
  const decimals = lastSep >= 0 && raw.length - lastSep - 1 <= 2 ? raw.slice(lastSep + 1) : "";
  const whole = (decimals || lastSep === raw.length - 1 ? raw.slice(0, lastSep) : raw).replace(/[.,]/g, "");
  if (!/^\d{1,15}$/.test(whole || "0")) return null;
  const cents = Number(whole || "0") * 100 + Number((decimals + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  return String(cents * 10);
}

const acceptedImage = /^image\/(jpe?g|png)$/i;

/** The first product photo WhatsApp accepts (public HTTPS JPEG or PNG). */
export function catalogImageSource(item: Pick<ClientSalesCatalogItem, "media">) {
  const image = item.media.find(media => media.kind === "image" && acceptedImage.test(media.contentType) && /^https:\/\//i.test(media.storageUrl))
    ?? item.media.find(media => media.kind === "image" && /\.(jpe?g|png)(\?|$)/i.test(media.storageUrl) && /^https:\/\//i.test(media.storageUrl));
  return image?.storageUrl ?? null;
}

export type CatalogSaveInput = {
  item: Pick<ClientSalesCatalogItem, "id" | "title" | "description" | "price" | "currency" | "status" | "productUrl" | "media" | "offer">;
  /** WhatsApp product id when the product already exists there. */
  existingId: string | null;
  /** Images already on the WhatsApp product, kept when the photo did not change. */
  keepImageUrls: string[] | null;
};

export function buildWhatsappCatalogSaveBody(input: CatalogSaveInput): { body: Record<string, unknown>; imageSource: string | null } {
  const { item } = input;
  const name = item.title.replace(/\s+/g, " ").trim().slice(0, 256);
  if (!name) throw new Error("Produto sem nome.");
  const imageSource = catalogImageSource(item);
  const keep = input.keepImageUrls?.filter(url => /^https:\/\//i.test(url)).slice(0, 10) ?? [];
  if (!keep.length && !imageSource) throw new Error("Adicione uma foto JPG ou PNG: o catálogo do WhatsApp exige imagem.");
  const price = catalogPriceThousandths(item.price);
  const sale = catalogPriceThousandths(item.offer?.salePrice);
  const currency = /^[A-Z]{3}$/.test(item.currency) ? item.currency : "BRL";
  const url = item.productUrl && /^https:\/\//i.test(item.productUrl) && item.productUrl.length <= 2048 ? item.productUrl : null;
  const body: Record<string, unknown> = {
    ...(input.existingId ? { id: input.existingId } : {}),
    name,
    description: item.description.trim().slice(0, 4096),
    ...(price ? { price, currency } : {}),
    ...(price && sale && Number(sale) < Number(price) ? { sale_price: sale } : {}),
    ...(url ? { url } : {}),
    // Our id travels with the product, so an import from WhatsApp finds it again instead of duplicating it.
    retailer_id: item.id,
    is_hidden: item.status !== "active",
    ...(keep.length ? { image_urls: keep } : { image_url: imageSource }),
  };
  return { body, imageSource };
}

/** Which collection each product goes to (its category), and which it leaves. */
export function planCatalogCollections(input: {
  products: Array<{ productId: string; category: string | null; previousCollectionId: string | null }>;
  collections: Array<{ id: string; name: string; productIds: string[] }>;
}) {
  const byName = new Map(input.collections.map(collection => [collection.name.trim().toLocaleLowerCase("pt-BR"), collection]));
  const add = new Map<string, string[]>();
  const create = new Map<string, { name: string; productIds: string[] }>();
  const remove = new Map<string, string[]>();
  const push = (map: Map<string, string[]>, key: string, id: string) => map.set(key, [...(map.get(key) ?? []), id]);
  for (const product of input.products) {
    const name = product.category?.replace(/\s+/g, " ").trim().slice(0, 100) || null;
    const target = name ? byName.get(name.toLocaleLowerCase("pt-BR")) ?? null : null;
    if (product.previousCollectionId && product.previousCollectionId !== target?.id) push(remove, product.previousCollectionId, product.productId);
    if (!name) continue;
    if (target) { if (!target.productIds.includes(product.productId)) push(add, target.id, product.productId); continue; }
    const key = name.toLocaleLowerCase("pt-BR");
    create.set(key, { name: create.get(key)?.name ?? name, productIds: [...(create.get(key)?.productIds ?? []), product.productId] });
  }
  return { add, create: [...create.values()], remove };
}
