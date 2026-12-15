import "server-only";
import { callInstanceUazapi, GatewayHttpError, requireGatewayInstance, type GatewayAuthContext } from "@/lib/connectyhub-api/gateway";
import {
  buildCatalogSaveBody,
  catalogProviderError,
  CatalogInputError,
  normalizeCatalogCollection,
  normalizeCatalogProduct,
  planCollectionEdit,
  type CatalogCollection,
  type CatalogProductInput,
} from "@/lib/connectyhub-api/catalog-shape";
import { checkProductAgainstCompliance } from "@/lib/compliance/product-compliance";
import { createServiceClient } from "@/lib/supabase/service";

type Method = "GET" | "POST" | "PATCH" | "DELETE";
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

async function call(auth: GatewayAuthContext, input: { instanceId: string; endpoint: string; providerPath: string; method: Method; body?: unknown; query?: URLSearchParams }) {
  if (!input.instanceId) throw new GatewayHttpError(422, "missing_instance_id", "Informe instanceId.");
  try {
    const result = await callInstanceUazapi(auth, input);
    return record(result.data)?.response ?? result.data;
  } catch (error) {
    const mapped = error instanceof GatewayHttpError ? catalogProviderError(error.message) : null;
    if (mapped) throw new GatewayHttpError(mapped.status, mapped.code, mapped.message);
    throw error;
  }
}

function asGatewayError<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof CatalogInputError) throw new GatewayHttpError(error.status, error.code, error.message);
    throw error;
  }
}

async function ownJid(auth: GatewayAuthContext, instanceId: string) {
  if (!instanceId) throw new GatewayHttpError(422, "missing_instance_id", "Informe instanceId.");
  const instance = await requireGatewayInstance(auth, instanceId);
  const phone = (instance.phone_number ?? "").replace(/\D/g, "");
  if (!phone) throw new GatewayHttpError(409, "instance_not_connected", "Conecte a instância ao WhatsApp antes de usar o catálogo.");
  return `${phone}@s.whatsapp.net`;
}

export async function listCatalogProducts(auth: GatewayAuthContext, instanceId: string) {
  const jid = await ownJid(auth, instanceId);
  const data = record(await call(auth, { instanceId, endpoint: "/api/v1/catalog/products", providerPath: "/business/catalog/list", method: "POST", body: { jid } }));
  const products = (Array.isArray(data?.products) ? data.products : Array.isArray(data?.data) ? data.data : []).map(normalizeCatalogProduct).filter(Boolean);
  return { ok: true, instanceId, products };
}

async function readProduct(auth: GatewayAuthContext, instanceId: string, productId: string) {
  const jid = await ownJid(auth, instanceId);
  const product = normalizeCatalogProduct(await call(auth, { instanceId, endpoint: "/api/v1/catalog/products/{productId}", providerPath: "/business/catalog/info", method: "POST", body: { jid, id: productId } }));
  if (!product) throw new GatewayHttpError(404, "product_not_found", "Produto não encontrado no catálogo deste número.");
  return product;
}

export async function getCatalogProduct(auth: GatewayAuthContext, instanceId: string, productId: string) {
  return { ok: true, instanceId, product: await readProduct(auth, instanceId, productId) };
}

async function assertProductAccepted(input: CatalogProductInput) {
  const texts = [input.name, input.description].map((value) => (typeof value === "string" ? value : null));
  if (!texts.some(Boolean)) return;
  const block = await checkProductAgainstCompliance(createServiceClient(), texts);
  if (block) throw new GatewayHttpError(422, block.code, block.error);
}

export async function createCatalogProduct(auth: GatewayAuthContext, instanceId: string, input: CatalogProductInput) {
  await assertProductAccepted(input);
  const body = asGatewayError(() => buildCatalogSaveBody(input, null));
  const product = normalizeCatalogProduct(await call(auth, { instanceId, endpoint: "/api/v1/catalog/products", providerPath: "/business/catalog/save", method: "POST", body }));
  if (!product) throw new GatewayHttpError(502, "catalog_save_unconfirmed", "O WhatsApp não confirmou o produto. Liste o catálogo antes de tentar de novo.");
  return { ok: true, instanceId, product };
}

/** Partial edit: fields left out keep their current value (WhatsApp itself replaces the whole product). */
export async function updateCatalogProduct(auth: GatewayAuthContext, instanceId: string, productId: string, input: CatalogProductInput) {
  await assertProductAccepted(input);
  const existing = await readProduct(auth, instanceId, productId);
  const body = asGatewayError(() => buildCatalogSaveBody(input, existing));
  const product = normalizeCatalogProduct(await call(auth, { instanceId, endpoint: "/api/v1/catalog/products/{productId}", providerPath: "/business/catalog/save", method: "POST", body }));
  return { ok: true, instanceId, product: product ?? { ...existing } };
}

export async function deleteCatalogProduct(auth: GatewayAuthContext, instanceId: string, productId: string) {
  await call(auth, { instanceId, endpoint: "/api/v1/catalog/products/{productId}", providerPath: "/business/catalog/delete", method: "POST", body: { id: productId } });
  return { ok: true, instanceId, deleted: productId };
}

export async function setCatalogProductVisibility(auth: GatewayAuthContext, instanceId: string, productId: string, visible: boolean) {
  await call(auth, { instanceId, endpoint: "/api/v1/catalog/products/{productId}/visibility", providerPath: visible ? "/business/catalog/show" : "/business/catalog/hide", method: "POST", body: { id: productId } });
  return { ok: true, instanceId, productId, hidden: !visible };
}

async function readCollections(auth: GatewayAuthContext, instanceId: string) {
  const collections: CatalogCollection[] = [];
  let after: string | null = null;
  for (let page = 0; page < 10; page += 1) {
    const query: URLSearchParams | undefined = after ? new URLSearchParams({ after }) : undefined;
    const data = record(await call(auth, { instanceId, endpoint: "/api/v1/catalog/collections", providerPath: "/business/catalog/collection/list", method: "GET", query }));
    for (const value of Array.isArray(data?.collections) ? data.collections : []) {
      const collection = normalizeCatalogCollection(value);
      if (collection) collections.push(collection);
    }
    after = typeof data?.next === "string" && data.next ? data.next : null;
    if (!after) break;
  }
  return collections;
}

export async function listCatalogCollections(auth: GatewayAuthContext, instanceId: string) {
  return { ok: true, instanceId, collections: await readCollections(auth, instanceId) };
}

export async function createCatalogCollection(auth: GatewayAuthContext, instanceId: string, input: { name?: unknown; productIds?: unknown }) {
  const name = typeof input.name === "string" ? input.name.replace(/\s+/g, " ").trim().slice(0, 100) : "";
  const productIds = Array.isArray(input.productIds) ? input.productIds.filter((id): id is string => typeof id === "string" && Boolean(id.trim())) : [];
  if (!name) throw new GatewayHttpError(422, "missing_name", "Informe o nome da coleção (name).");
  if (!productIds.length) throw new GatewayHttpError(422, "missing_products", "O WhatsApp não aceita coleção vazia: informe productIds.");
  const data = record(await call(auth, { instanceId, endpoint: "/api/v1/catalog/collections", providerPath: "/business/catalog/collection/create", method: "POST", body: { name, product_ids: productIds } }));
  const id = typeof data?.id === "string" ? data.id : null;
  return { ok: true, instanceId, collection: { id, name, productIds } };
}

/** Each WhatsApp edit gives the collection a new id: the answer carries the id to use next. */
export async function updateCatalogCollection(auth: GatewayAuthContext, instanceId: string, collectionId: string, input: { addProductIds?: unknown; removeProductIds?: unknown }) {
  const current = (await readCollections(auth, instanceId)).find(collection => collection.id === collectionId);
  if (!current) throw new GatewayHttpError(404, "collection_not_found", "Coleção não encontrada. O código muda a cada edição: liste as coleções e use o código atual.");
  const plan = asGatewayError(() => planCollectionEdit(current, input));
  let id = collectionId;
  const patch = async (body: Record<string, unknown>) => {
    const data = record(await call(auth, { instanceId, endpoint: "/api/v1/catalog/collections/{collectionId}", providerPath: `/business/catalog/collection/${encodeURIComponent(id)}`, method: "PATCH", body }));
    if (typeof data?.id === "string" && data.id) id = data.id;
  };
  if (plan.add.length) await patch({ add_product_ids: plan.add });
  if (plan.remove.length) await patch({ remove_product_ids: plan.remove });
  return { ok: true, instanceId, collection: { id, previousId: collectionId, name: current.name, productIds: plan.remaining } };
}

export async function deleteCatalogCollection(auth: GatewayAuthContext, instanceId: string, collectionId: string) {
  await call(auth, { instanceId, endpoint: "/api/v1/catalog/collections/{collectionId}", providerPath: `/business/catalog/collection/${encodeURIComponent(collectionId)}`, method: "DELETE" });
  return { ok: true, instanceId, deleted: collectionId };
}
