/** Meta catalog items through the Catalog Batch API (POST /{catalog_id}/items_batch, item_type PRODUCT_ITEM). */

export const catalogAvailability = ["in stock", "out of stock", "preorder", "available for order", "discontinued"] as const;
export const catalogCondition = ["new", "refurbished", "used"] as const;
export const catalogBatchLimit = 1000;

export type CatalogItem = {
  id: string;
  title: string;
  description: string;
  availability: (typeof catalogAvailability)[number];
  condition: (typeof catalogCondition)[number];
  price: number;
  currency: string;
  link: string;
  image_link: string;
  brand?: string;
  sale_price?: number;
};

type Raw = Record<string, unknown>;
const asRecord = (value: unknown): Raw => (value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {});

function text(value: unknown, field: string, max: number, required = true) {
  if (value === undefined && !required) return undefined;
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(`${field}: texto obrigatório de até ${max} caracteres.`);
  return value.trim();
}
function httpsUrl(value: unknown, field: string) {
  const raw = text(value, field, 2000)!;
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error(`${field}: URL inválida.`); }
  if (url.protocol !== "https:") throw new Error(`${field}: use uma URL https.`);
  return url.toString();
}
function money(value: unknown, field: string) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100_000_000) throw new Error(`${field}: valor maior que zero.`);
  return Math.round(value * 100) / 100;
}

/** Validates one product as sent by an API client; `id` is the retailer ID the company controls. */
export function parseCatalogItem(raw: unknown, index = 0): CatalogItem {
  const input = asRecord(raw);
  const where = `items[${index}]`;
  const id = text(input.id, `${where}.id`, 100)!;
  if (!/^[A-Za-z0-9_.:-]+$/.test(id)) throw new Error(`${where}.id: use letras, números, ponto, dois-pontos, traço ou sublinhado.`);
  const availability = input.availability ?? "in stock";
  if (!(catalogAvailability as readonly unknown[]).includes(availability)) throw new Error(`${where}.availability: use ${catalogAvailability.join(", ")}.`);
  const condition = input.condition ?? "new";
  if (!(catalogCondition as readonly unknown[]).includes(condition)) throw new Error(`${where}.condition: use ${catalogCondition.join(", ")}.`);
  const currency = input.currency ?? "BRL";
  if (typeof currency !== "string" || !/^[A-Za-z]{3}$/.test(currency)) throw new Error(`${where}.currency: 3 letras, por exemplo BRL.`);
  const price = money(input.price, `${where}.price`);
  const salePrice = input.sale_price === undefined ? undefined : money(input.sale_price, `${where}.sale_price`);
  if (salePrice !== undefined && salePrice >= price) throw new Error(`${where}.sale_price deve ser menor que price.`);
  return {
    id,
    title: text(input.title, `${where}.title`, 200)!,
    description: text(input.description, `${where}.description`, 9999)!,
    availability: availability as CatalogItem["availability"],
    condition: condition as CatalogItem["condition"],
    price,
    currency: currency.toUpperCase(),
    link: httpsUrl(input.link, `${where}.link`),
    image_link: httpsUrl(input.image_link, `${where}.image_link`),
    ...(input.brand !== undefined ? { brand: text(input.brand, `${where}.brand`, 100) } : {}),
    ...(salePrice !== undefined ? { sale_price: salePrice } : {}),
  };
}

export function parseCatalogItems(raw: unknown) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > catalogBatchLimit) throw new Error(`items: envie de 1 a ${catalogBatchLimit} produtos.`);
  const items = raw.map((item, index) => parseCatalogItem(item, index));
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`items: o id ${item.id} aparece mais de uma vez.`);
    ids.add(item.id);
  }
  return items;
}

export function parseRetailerIds(raw: unknown) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > catalogBatchLimit) throw new Error(`ids: envie de 1 a ${catalogBatchLimit} ids.`);
  return [...new Set(raw.map((id, index) => {
    if (typeof id !== "string" || !/^[A-Za-z0-9_.:-]{1,100}$/.test(id)) throw new Error(`ids[${index}] inválido.`);
    return id;
  }))];
}

const feedPrice = (value: number, currency: string) => `${value.toFixed(2)} ${currency}`;

/** Body for items_batch. UPDATE creates the item when the retailer ID does not exist yet. */
export function catalogUpsertBatch(items: readonly CatalogItem[]) {
  return {
    item_type: "PRODUCT_ITEM",
    allow_upsert: true,
    requests: items.map((item) => ({
      method: "UPDATE",
      data: {
        id: item.id,
        title: item.title,
        description: item.description,
        availability: item.availability,
        condition: item.condition,
        price: feedPrice(item.price, item.currency),
        link: item.link,
        image_link: item.image_link,
        ...(item.brand ? { brand: item.brand } : {}),
        ...(item.sale_price !== undefined ? { sale_price: feedPrice(item.sale_price, item.currency) } : {}),
      },
    })),
  };
}

export function catalogDeleteBatch(retailerIds: readonly string[]) {
  return { item_type: "PRODUCT_ITEM", requests: retailerIds.map((id) => ({ method: "DELETE", data: { id } })) };
}

/** Public shape of a catalog product read from Meta. */
export function normalizeMetaCatalogProduct(raw: unknown) {
  const item = asRecord(raw);
  const str = (value: unknown) => (typeof value === "string" ? value : null);
  return {
    meta_id: str(item.id),
    id: str(item.retailer_id),
    title: str(item.name),
    description: str(item.description),
    availability: str(item.availability),
    condition: str(item.condition),
    price: str(item.price),
    sale_price: str(item.sale_price),
    link: str(item.url),
    image_link: str(item.image_url),
    brand: str(item.brand),
    visibility: str(item.visibility),
  };
}
