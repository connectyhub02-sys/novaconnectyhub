import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { cloudRequest, officialConnection, officialSettings, type OfficialConnection } from "./whatsapp-cloud";
import { catalogDeleteBatch, catalogUpsertBatch, normalizeMetaCatalogProduct, type CatalogItem } from "./catalog-policy";

/** Permission Meta requires to manage catalog items on behalf of the company. */
export const catalogPermission = "catalog_management";

export class MetaCatalogError extends Error {
  constructor(public code: string, message: string, public status = 409) { super(message); }
}

async function companyConnection(client: SupabaseClient, organizationId: string) {
  const connection = await officialConnection(client, organizationId);
  if (!connection) throw new MetaCatalogError("connection_not_found", "Conecte um número do WhatsApp oficial antes de usar o catálogo.", 404);
  if (organizationId === process.env.META_REVIEW_TEST_ORGANIZATION && (!process.env.META_REVIEW_TEST_WABA || connection.waba_id !== process.env.META_REVIEW_TEST_WABA)) {
    throw new MetaCatalogError("test_waba_required", "Selecione o número de teste da avaliação.", 403);
  }
  return connection;
}

function requireCatalogPermission(connection: OfficialConnection) {
  if (!(connection.permissions ?? []).includes(catalogPermission)) {
    throw new MetaCatalogError("authorization_missing", "A conexão Meta não inclui a permissão de catálogo. Reconecte o número em Chat Meta e autorize o catálogo.");
  }
}

async function graph<T>(client: SupabaseClient, connection: OfficialConnection, path: string, body?: unknown, query: Record<string, string> = {}) {
  return cloudRequest<T>(await officialSettings(client), decryptCredentialValue(connection.encrypted_token), path, body, query);
}

/** Catalogs connected to the company's WhatsApp Business Account. */
export async function listWhatsAppCatalogs(client: SupabaseClient, organizationId: string) {
  const connection = await companyConnection(client, organizationId);
  const result = await graph<{ data?: Array<{ id?: string; name?: string }> }>(client, connection, `${connection.waba_id}/product_catalogs`, undefined, { fields: "id,name", limit: "100" });
  const linked = await client.from("meta_catalog_links").select("catalog_id").eq("organization_id", organizationId);
  if (linked.error) throw new Error("Não foi possível consultar os catálogos vinculados.");
  const linkedIds = new Set((linked.data ?? []).map((row) => row.catalog_id));
  return (result.data ?? [])
    .filter((item): item is { id: string; name?: string } => typeof item.id === "string" && /^\d{5,30}$/.test(item.id))
    .filter(item => organizationId !== process.env.META_REVIEW_TEST_ORGANIZATION || item.id === process.env.META_REVIEW_TEST_CATALOG)
    .map((item) => ({ id: item.id, name: item.name ?? item.id, linked: linkedIds.has(item.id) }));
}

/** Links a catalog of the company's WABA; the API never acts on a catalog the company did not link. */
export async function linkWhatsAppCatalog(client: SupabaseClient, input: { organizationId: string; catalogId: string; actorId: string | null }) {
  const catalog = (await listWhatsAppCatalogs(client, input.organizationId)).find((item) => item.id === input.catalogId);
  if (!catalog) throw new MetaCatalogError("catalog_not_found", "Este catálogo não está conectado ao WhatsApp da sua empresa.", 404);
  const connection = await companyConnection(client, input.organizationId);
  const saved = await client.from("meta_catalog_links").upsert({ organization_id: input.organizationId, catalog_id: catalog.id, waba_id: connection.waba_id, name: catalog.name, linked_by: input.actorId, linked_at: new Date().toISOString() });
  if (saved.error) throw new Error("Não foi possível vincular o catálogo.");
  return catalog;
}

async function linkedCatalog(client: SupabaseClient, organizationId: string, catalogId: string) {
  if (!/^\d{5,30}$/.test(catalogId)) throw new MetaCatalogError("catalog_not_found", "Catálogo inválido.", 404);
  if (organizationId === process.env.META_REVIEW_TEST_ORGANIZATION && catalogId !== process.env.META_REVIEW_TEST_CATALOG) {
    throw new MetaCatalogError("test_catalog_required", "A avaliação só permite o catálogo de teste.", 403);
  }
  const link = await client.from("meta_catalog_links").select("catalog_id").eq("organization_id", organizationId).eq("catalog_id", catalogId).maybeSingle();
  if (link.error) throw new Error("Não foi possível consultar o catálogo.");
  if (!link.data) throw new MetaCatalogError("catalog_not_linked", "Catálogo não vinculado a esta empresa. Vincule em Chat Meta › Catálogo.", 404);
  const connection = await companyConnection(client, organizationId);
  if (organizationId === process.env.META_REVIEW_TEST_ORGANIZATION && !(await listWhatsAppCatalogs(client, organizationId)).some(item => item.id === catalogId)) {
    throw new MetaCatalogError("test_catalog_required", "A avaliação só permite o catálogo de teste.", 403);
  }
  requireCatalogPermission(connection);
  return connection;
}

export async function listLinkedCatalogs(client: SupabaseClient, organizationId: string) {
  const result = await client.from("meta_catalog_links").select("catalog_id,name,linked_at").eq("organization_id", organizationId).order("linked_at");
  if (result.error) throw new Error("Não foi possível consultar os catálogos.");
  return (result.data ?? []).map((row) => ({ id: row.catalog_id, name: row.name, linked_at: row.linked_at }));
}

export async function listCatalogProducts(client: SupabaseClient, input: { organizationId: string; catalogId: string; after?: string | null }) {
  const connection = await linkedCatalog(client, input.organizationId, input.catalogId);
  const query: Record<string, string> = { fields: "id,retailer_id,name,description,availability,condition,price,sale_price,url,image_url,brand,visibility", limit: "100" };
  if (input.after) {
    if (!/^[A-Za-z0-9_=-]{1,500}$/.test(input.after)) throw new MetaCatalogError("invalid_cursor", "Cursor inválido.", 400);
    query.after = input.after;
  }
  const result = await graph<{ data?: unknown[]; paging?: { next?: string; cursors?: { after?: string } } }>(client, connection, `${input.catalogId}/products`, undefined, query);
  return { data: (result.data ?? []).map(normalizeMetaCatalogProduct), next_cursor: result.paging?.next ? result.paging.cursors?.after ?? null : null };
}

async function sendBatch(client: SupabaseClient, input: { organizationId: string; catalogId: string; apiClientId?: string | null; count: number }, body: unknown) {
  const connection = await linkedCatalog(client, input.organizationId, input.catalogId);
  const result = await graph<{ handles?: string[] }>(client, connection, `${input.catalogId}/items_batch`, body);
  const handle = result.handles?.[0];
  if (typeof handle !== "string" || !handle) throw new MetaCatalogError("batch_not_accepted", "A Meta não confirmou o lote.", 502);
  const saved = await client.from("meta_catalog_batches").insert({ organization_id: input.organizationId, catalog_id: input.catalogId, handle, item_count: input.count, api_client_id: input.apiClientId ?? null }).select("id,status,created_at").single();
  if (saved.error) throw new Error("Lote aceito pela Meta, mas não registrado. Consulte os produtos antes de reenviar.");
  return { batch_id: saved.data.id, status: saved.data.status, item_count: input.count };
}

export function upsertCatalogItems(client: SupabaseClient, input: { organizationId: string; catalogId: string; items: CatalogItem[]; apiClientId?: string | null }) {
  return sendBatch(client, { ...input, count: input.items.length }, catalogUpsertBatch(input.items));
}

export function deleteCatalogItems(client: SupabaseClient, input: { organizationId: string; catalogId: string; retailerIds: string[]; apiClientId?: string | null }) {
  return sendBatch(client, { ...input, count: input.retailerIds.length }, catalogDeleteBatch(input.retailerIds));
}

/** Processing state of a batch; Meta applies items asynchronously. */
export async function catalogBatchStatus(client: SupabaseClient, input: { organizationId: string; batchId: string; catalogId?: string }) {
  const batch = await client.from("meta_catalog_batches").select("*").eq("organization_id", input.organizationId).eq("id", input.batchId).maybeSingle();
  if (batch.error) throw new Error("Não foi possível consultar o lote.");
  if (!batch.data || (input.catalogId && batch.data.catalog_id !== input.catalogId)) throw new MetaCatalogError("batch_not_found", "Lote não encontrado.", 404);
  if (batch.data.status !== "processing") return { batch_id: batch.data.id, status: batch.data.status, errors: batch.data.errors ?? [] };
  const connection = await linkedCatalog(client, input.organizationId, batch.data.catalog_id);
  const result = await graph<{ data?: Array<{ status?: string; errors?: unknown[] }> }>(client, connection, `${batch.data.catalog_id}/check_batch_request_status`, undefined, { handle: batch.data.handle });
  const entry = result.data?.[0] ?? {};
  // Items with errors are listed; the rest of a finished batch was applied.
  const status = entry.status === "finished" ? "finished" : "processing";
  const errors = Array.isArray(entry.errors) ? entry.errors.slice(0, 100) : [];
  await client.from("meta_catalog_batches").update({ status, errors, checked_at: new Date().toISOString() }).eq("id", batch.data.id);
  return { batch_id: batch.data.id, status, errors };
}
