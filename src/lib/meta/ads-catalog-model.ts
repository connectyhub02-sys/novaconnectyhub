/**
 * Catalog ads: the products of the company's ConnectyHub store, sent to a Meta catalog, shown by Meta to each person.
 * Pure rules shared by the server and the panel (product item for items_batch, product sets, campaign input).
 */
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};

/** Name of the store's catalog at Meta: found again by name, so it is never created twice. */
export const catalogName = (storeSlug: string) => `ConnectyHub · ${storeSlug}`.slice(0, 100);
export const allProductsSet = "Todos os produtos";

/** "199,90" / "R$ 1.299,90" / "199.90" → "199.90 BRL", as items_batch takes the price. */
export function metaPrice(value: string | null | undefined, currency = "BRL") {
  const raw = (value ?? "").replace(/[^\d.,]/g, "");
  if (!raw) return null;
  const lastSep = Math.max(raw.lastIndexOf(","), raw.lastIndexOf("."));
  const decimals = lastSep >= 0 && raw.length - lastSep - 1 <= 2 ? raw.slice(lastSep + 1) : "";
  const whole = (decimals || lastSep === raw.length - 1 ? raw.slice(0, lastSep) : raw).replace(/[.,]/g, "");
  if (!/^\d{1,12}$/.test(whole || "0")) return null;
  const cents = Number(whole || "0") * 100 + Number((decimals + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  return `${(cents / 100).toFixed(2)} ${/^[A-Z]{3}$/.test(currency) ? currency : "BRL"}`;
}

export type StoreProduct = {
  id: string; title: string; description: string; category: string | null; price: string | null; currency: string; status: string;
  image: string | null; salePrice?: string | null;
};
export type CatalogItem = { retailerId: string; data: Record<string, unknown> };
/** The product as a Meta catalog item, or why it cannot go (no photo, no price...). */
export function catalogItem(p: StoreProduct, input: { productUrl: string; brand: string }): CatalogItem | { skip: string } {
  const title = p.title.replace(/\s+/g, " ").trim().slice(0, 150);
  if (!title) return { skip: "sem nome" };
  const price = metaPrice(p.price, p.currency);
  if (!price) return { skip: "sem preço" };
  if (!p.image || !/^https:\/\//i.test(p.image)) return { skip: "sem foto JPG ou PNG" };
  if (!/^https:\/\//i.test(input.productUrl)) return { skip: "sem página na loja" };
  const sale = metaPrice(p.salePrice, p.currency);
  const description = (p.description.replace(/\s+/g, " ").trim() || title).slice(0, 5000);
  return { retailerId: p.id, data: {
    id: p.id, title, description, availability: p.status === "active" ? "in stock" : "out of stock", condition: "new", price,
    ...(sale && Number(sale.split(" ")[0]) < Number(price.split(" ")[0]) ? { sale_price: sale } : {}),
    link: input.productUrl, image_link: p.image, image: [{ url: p.image }], brand: input.brand.slice(0, 100) || "Loja",
    ...(p.category ? { product_type: p.category.slice(0, 750), custom_label_0: p.category.slice(0, 100) } : {}),
  } };
}
/** Products that left the store are marked "out of stock" at Meta, never deleted (their history stays). */
export function retireRequests(metaRetailerIds: string[], storeIds: string[]) {
  const keep = new Set(storeIds);
  return [...new Set(metaRetailerIds)].filter(id => id && !keep.has(id)).map(id => ({ method: "UPDATE", data: { id, availability: "out of stock" } }));
}
/** One product set per store category (up to 10), plus all products. */
export function productSetPlan(categories: (string | null)[]) {
  const names = [...new Set(categories.map(c => c?.replace(/\s+/g, " ").trim()).filter((c): c is string => Boolean(c)))].slice(0, 10);
  return [{ name: allProductsSet, filter: {} as Record<string, unknown> },
    ...names.map(name => ({ name: `Categoria · ${name}`.slice(0, 100), filter: { custom_label_0: { eq: name.slice(0, 100) } } as Record<string, unknown> }))];
}

export type CatalogCampaignInput = { name: string; productSetId: string; dailyBudget: number; ageMin: number; ageMax: number; message: string; headline: string; description: string; publish: boolean; approvedDaily: number | null };
export function parseCatalogCampaign(raw: unknown): CatalogCampaignInput {
  const b = rec(raw);
  const text = (v: unknown, max: number, fallback = "") => { const s = typeof v === "string" ? v.trim() : fallback; if (s.length > max) throw Error("Texto longo demais."); return s; };
  const name = text(b.name, 150);
  if (name.length < 2) throw Error("Dê um nome à campanha.");
  const productSetId = String(b.productSetId ?? "");
  if (!/^\d{5,30}$/.test(productSetId)) throw Error("Escolha os produtos que vão aparecer.");
  const dailyBudget = Number(b.dailyBudget);
  if (!Number.isFinite(dailyBudget) || dailyBudget < 1 || dailyBudget > 100000 || Math.abs(dailyBudget * 100 - Math.round(dailyBudget * 100)) > 0.00001) throw Error("Informe a verba por dia em reais, de R$ 1,00 a R$ 100.000,00.");
  const ageMin = b.ageMin === undefined ? 18 : Number(b.ageMin), ageMax = b.ageMax === undefined ? 65 : Number(b.ageMax);
  if (!Number.isInteger(ageMin) || !Number.isInteger(ageMax) || ageMin < 18 || ageMax > 65 || ageMin > ageMax) throw Error("Idade de 18 a 65 anos.");
  const message = text(b.message, 2200);
  if (message.length < 10) throw Error("Escreva o texto do anúncio (pelo menos 10 letras).");
  const publish = b.publish === true;
  const approvedDaily = b.approvedDaily === undefined || b.approvedDaily === null ? null : Number(b.approvedDaily);
  if (publish && (b.confirmed !== true || approvedDaily !== dailyBudget)) throw Error("Confirme a verba por dia antes de publicar.");
  return { name, productSetId, dailyBudget, ageMin, ageMax, message, headline: text(b.headline, 255, "{{product.name}}") || "{{product.name}}",
    description: text(b.description, 255, "{{product.price}}") || "{{product.price}}", publish, approvedDaily };
}
