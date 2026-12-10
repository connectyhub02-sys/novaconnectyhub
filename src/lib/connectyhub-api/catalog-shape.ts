// Public catalog API shapes: prices in currency units (not the provider's thousandths), plain field names,
// and the WhatsApp catalog rules learned in rehearsal. Pure: no I/O.
import { catalogPriceThousandths } from "@/lib/sales-catalog/whatsapp-catalog-payload";

type JsonRecord = Record<string, unknown>;

export type CatalogProduct = {
  id: string;
  retailerId: string | null;
  name: string;
  description: string;
  price: number | null;
  salePrice: number | null;
  currency: string | null;
  url: string | null;
  hidden: boolean;
  images: string[];
};

export type CatalogCollection = { id: string; name: string; productIds: string[]; products: CatalogProduct[] };

export type CatalogProductInput = {
  name?: unknown;
  description?: unknown;
  price?: unknown;
  salePrice?: unknown;
  currency?: unknown;
  url?: unknown;
  retailerId?: unknown;
  hidden?: unknown;
  imageUrl?: unknown;
  imageUrls?: unknown;
};

export class CatalogInputError extends Error {
  constructor(public code: string, message: string, public status = 422) {
    super(message);
  }
}

const record = (value: unknown): JsonRecord | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null);
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const httpsUrl = (value: unknown) => {
  const url = text(value);
  return url && /^https:\/\/[^\s]+$/i.test(url) && url.length <= 2048 ? url : null;
};
const fromThousandths = (value: unknown) => {
  const raw = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw / 10) / 100 : null;
};

/** 199.9, "199,90", "R$ 1.299,90" → provider thousandths ("199900"). */
export function catalogPriceInput(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const raw = typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : typeof value === "string" ? value : null;
  const price = raw ? catalogPriceThousandths(raw) : null;
  if (!price) throw new CatalogInputError("invalid_price", "Preço inválido. Envie em reais, por exemplo 199.9 ou \"199,90\".");
  return price;
}

export function normalizeCatalogProduct(value: unknown): CatalogProduct | null {
  const product = record(value);
  const id = text(product?.id);
  if (!product || !id) return null;
  const images = ((record(product.media)?.images as unknown[]) ?? [])
    .map(image => text(record(image)?.original_image_url) ?? text(record(image)?.request_image_url))
    .filter((url): url is string => Boolean(url && url.startsWith("https://")));
  return {
    id,
    retailerId: text(product.retailer_id),
    name: text(product.name) ?? "",
    description: typeof product.description === "string" ? product.description : "",
    price: fromThousandths(product.price),
    // Read back as { price, start_date?, end_date? }; sent as the bare value.
    salePrice: fromThousandths(record(product.sale_price)?.price ?? product.sale_price),
    currency: text(product.currency),
    url: text(product.url),
    hidden: product.is_hidden === true,
    images,
  };
}

/** Provider body for /business/catalog/save. Editing replaces the whole product, so an edit merges onto `existing`. */
export function buildCatalogSaveBody(input: CatalogProductInput, existing: CatalogProduct | null) {
  const name = (text(input.name) ?? existing?.name ?? "").replace(/\s+/g, " ").slice(0, 256);
  if (!name) throw new CatalogInputError("missing_name", "Informe o nome do produto (name).");
  const description = (typeof input.description === "string" ? input.description.trim() : existing?.description ?? "").slice(0, 4096);
  const price = input.price !== undefined ? catalogPriceInput(input.price) : existing?.price ? catalogPriceInput(existing.price) : null;
  const salePrice = input.salePrice !== undefined ? catalogPriceInput(input.salePrice) : existing?.salePrice ? catalogPriceInput(existing.salePrice) : null;
  if (salePrice && (!price || Number(salePrice) >= Number(price))) {
    throw new CatalogInputError("invalid_sale_price", "O preço promocional (salePrice) precisa ser menor que o preço (price).");
  }
  const currency = text(input.currency)?.toUpperCase() ?? existing?.currency ?? "BRL";
  if (!/^[A-Z]{3}$/.test(currency)) throw new CatalogInputError("invalid_currency", "Moeda inválida. Use o código de 3 letras, como BRL.");
  if (input.url !== undefined && input.url !== null && input.url !== "" && !httpsUrl(input.url)) {
    throw new CatalogInputError("invalid_url", "O link do produto (url) precisa começar com https://.");
  }
  const url = input.url === undefined ? existing?.url ?? null : httpsUrl(input.url);
  const imageUrls = Array.isArray(input.imageUrls) ? input.imageUrls.map(httpsUrl) : [];
  if (imageUrls.some(url => !url) || (input.imageUrl !== undefined && input.imageUrl !== null && !httpsUrl(input.imageUrl))) {
    throw new CatalogInputError("invalid_image", "As imagens precisam ser links https públicos de JPG ou PNG.");
  }
  const images = [httpsUrl(input.imageUrl), ...imageUrls].filter((url): url is string => Boolean(url)).slice(0, 10);
  const keep = images.length ? [] : existing?.images ?? [];
  if (!images.length && !keep.length) throw new CatalogInputError("missing_image", "O catálogo do WhatsApp exige foto: envie imageUrl (JPG ou PNG, https).");
  const retailerId = text(input.retailerId)?.slice(0, 100) ?? existing?.retailerId ?? null;
  const hidden = typeof input.hidden === "boolean" ? input.hidden : existing?.hidden ?? false;
  return {
    ...(existing ? { id: existing.id } : {}),
    name,
    description,
    ...(price ? { price, currency } : {}),
    ...(salePrice ? { sale_price: salePrice } : {}),
    ...(url ? { url } : {}),
    ...(retailerId ? { retailer_id: retailerId } : {}),
    is_hidden: hidden,
    ...(images.length === 1 ? { image_url: images[0] } : images.length ? { image_urls: images } : { image_urls: keep }),
  };
}

export function normalizeCatalogCollection(value: unknown): CatalogCollection | null {
  const collection = record(value);
  const id = text(collection?.id), name = text(collection?.name);
  if (!id || !name) return null;
  const products = ((collection?.products as unknown[]) ?? []).map(normalizeCatalogProduct).filter((p): p is CatalogProduct => Boolean(p));
  return { id, name, productIds: products.map(product => product.id), products };
}

const ids = (value: unknown) => (Array.isArray(value) ? value.map(text).filter((id): id is string => Boolean(id)) : []);

/** What a collection edit sends; WhatsApp refuses to leave a collection empty. */
export function planCollectionEdit(current: Pick<CatalogCollection, "productIds">, input: { addProductIds?: unknown; removeProductIds?: unknown }) {
  const add = ids(input.addProductIds).filter(id => !current.productIds.includes(id));
  const remove = ids(input.removeProductIds).filter(id => current.productIds.includes(id) || add.includes(id));
  if (!ids(input.addProductIds).length && !ids(input.removeProductIds).length) {
    throw new CatalogInputError("missing_changes", "Informe addProductIds e/ou removeProductIds.");
  }
  const remaining = [...current.productIds, ...add].filter(id => !remove.includes(id));
  if (!remaining.length) {
    throw new CatalogInputError("collection_would_be_empty", "O WhatsApp não aceita coleção vazia. Para tirar o último produto, apague a coleção (DELETE).", 409);
  }
  return { add, remove, remaining };
}

/** WhatsApp catalog error codes seen through the provider, as actionable messages. */
export function catalogProviderError(message: string | null | undefined) {
  if (!message) return null;
  if (message.includes("2498052")) return { status: 409, code: "catalog_not_enabled", message: "Este número não tem catálogo ativo no WhatsApp Business. Crie o catálogo no app (Ferramentas comerciais → Catálogo) e tente de novo." };
  if (message.includes("2498053")) return { status: 409, code: "collection_would_be_empty", message: "O WhatsApp não aceita coleção vazia. Para tirar o último produto, apague a coleção." };
  if (message.includes("2498055")) return { status: 409, code: "collection_id_outdated", message: "O código da coleção mudou (cada edição gera um novo). Liste as coleções e use o código atual." };
  return null;
}
