import "server-only";

import { GatewayHttpError, type GatewayAuthContext, type GatewayScope } from "./gateway";
import { assertMetaNumberGranted, loadMetaCapabilityInput, runMetaOperation } from "./meta-guard";
import { evaluateMetaCapabilities } from "./meta-capabilities";
import { catalogBatchStatus, deleteCatalogItems, listCatalogProducts, listLinkedCatalogs, upsertCatalogItems } from "@/lib/meta/catalog";
import { parseCatalogItems, parseRetailerIds } from "@/lib/meta/catalog-policy";
import { queueWhatsAppConversion } from "@/lib/meta/whatsapp-conversions";
import { parseWhatsAppConversion, whatsappConversionEvents } from "@/lib/meta/whatsapp-conversion-policy";

type Json = Record<string, unknown>;
export type MetaMcpTool = {
  name: string;
  title: string;
  description: string;
  scope: Extract<GatewayScope, "meta:read" | "meta:events:write" | "meta:catalog:write">;
  readOnly: boolean;
  inputSchema: Json;
  run: (auth: GatewayAuthContext, args: Json) => Promise<unknown>;
};

const catalogId = { type: "string", description: "ID do catálogo vinculado (veja meta_list_catalogs)." };
const idempotencyKey = { type: "string", minLength: 8, maxLength: 128, description: "Chave única desta operação. Repita a mesma chave só para reenviar a mesma operação." };
const input = <T,>(parse: () => T) => {
  try { return parse(); } catch (error) { throw new GatewayHttpError(400, "invalid_request", error instanceof Error ? error.message : "Entrada inválida."); }
};
const idem = (args: Json) => (typeof args.idempotency_key === "string" ? args.idempotency_key : null);
const org = (auth: GatewayAuthContext) => auth.apiClient.organization_id;
/** Domain errors keep their code and message for the agent. */
const domain = async <T,>(work: () => Promise<T>) => {
  try { return await work(); } catch (error) {
    const known = error as Error & { code?: unknown; status?: unknown };
    if (!(error instanceof GatewayHttpError) && typeof known?.code === "string" && typeof known?.status === "number") throw new GatewayHttpError(known.status, known.code, known.message);
    throw error;
  }
};
const withCatalog = (args: Json) => {
  if (typeof args.catalog_id !== "string" || !/^\d{5,30}$/.test(args.catalog_id)) throw new GatewayHttpError(400, "invalid_request", "Informe catalog_id.");
  return args.catalog_id;
};

export const metaMcpTools: MetaMcpTool[] = [
  {
    name: "meta_capabilities",
    title: "O que está liberado da Meta",
    description: "Mostra quais recursos da Meta esta empresa pode usar agora pela API e, quando não pode, o motivo e o próximo passo.",
    scope: "meta:read",
    readOnly: true,
    inputSchema: { type: "object", properties: {} },
    run: async (auth) => evaluateMetaCapabilities(await loadMetaCapabilityInput(auth)),
  },
  {
    name: "meta_report_whatsapp_conversion",
    title: "Registrar conversão do WhatsApp",
    description: "Informa à Meta que um contato do WhatsApp comprou ou virou lead qualificado, para medir anúncios de clique para WhatsApp. Use event_id único por conversão real; a Meta não remove duplicados.",
    scope: "meta:events:write",
    readOnly: false,
    inputSchema: {
      type: "object",
      required: ["connection_id", "phone", "event_name", "event_id", "idempotency_key"],
      properties: {
        connection_id: { type: "string", description: "phone_number_id do número oficial." },
        phone: { type: "string", description: "Telefone do contato com DDI (5511999999999)." },
        event_name: { type: "string", enum: [...whatsappConversionEvents] },
        event_id: { type: "string", description: "Identificador da conversão no seu sistema, como o número do pedido." },
        event_time: { type: "integer", description: "Unix em segundos; até 7 dias atrás. Padrão: agora." },
        custom_data: { type: "object", properties: { value: { type: "number" }, currency: { type: "string" }, order_id: { type: "string" } } },
        idempotency_key: idempotencyKey,
      },
    },
    run: (auth, args) => {
      const body = { ...args };
      delete body.idempotency_key;
      const conversion = input(() => parseWhatsAppConversion(body));
      return runMetaOperation(auth, idem(args), { family: "whatsapp_conversion_events", scope: "meta:events:write", operation: "whatsapp.conversion_events.create", write: true, body }, async (context) => {
        const phoneNumberId = await assertMetaNumberGranted(context.auth, args.connection_id);
        if (typeof args.phone !== "string") throw new GatewayHttpError(400, "invalid_request", "Informe phone.");
        return domain(() => queueWhatsAppConversion(auth.client, { ...conversion, organizationId: org(auth), phoneNumberId, phone: args.phone as string, source: "api", apiClientId: auth.apiClient.id }));
      });
    },
  },
  {
    name: "meta_list_catalogs",
    title: "Catálogos Meta",
    description: "Lista os catálogos do WhatsApp que a empresa vinculou na ConnectyHub.",
    scope: "meta:read",
    readOnly: true,
    inputSchema: { type: "object", properties: {} },
    run: (auth) => runMetaOperation(auth, null, { family: "catalog", scope: "meta:read", operation: "catalogs.list", write: false }, () => listLinkedCatalogs(auth.client, org(auth))),
  },
  {
    name: "meta_list_catalog_products",
    title: "Produtos do catálogo Meta",
    description: "Lista até 100 produtos de um catálogo vinculado. Use next_cursor como after para a próxima página.",
    scope: "meta:read",
    readOnly: true,
    inputSchema: { type: "object", required: ["catalog_id"], properties: { catalog_id: catalogId, after: { type: "string" } } },
    run: (auth, args) => {
      const id = withCatalog(args);
      return runMetaOperation(auth, null, { family: "catalog", scope: "meta:read", operation: "catalogs.products.list", assetId: id, write: false }, () =>
        domain(() => listCatalogProducts(auth.client, { organizationId: org(auth), catalogId: id, after: typeof args.after === "string" ? args.after : null })));
    },
  },
  {
    name: "meta_upsert_catalog_products",
    title: "Salvar produtos no catálogo Meta",
    description: "Cria ou atualiza até 1.000 produtos pelo código (id). A Meta aplica em alguns minutos; acompanhe com meta_catalog_batch_status.",
    scope: "meta:catalog:write",
    readOnly: false,
    inputSchema: {
      type: "object",
      required: ["catalog_id", "items", "idempotency_key"],
      properties: {
        catalog_id: catalogId,
        items: {
          type: "array", minItems: 1, maxItems: 1000,
          items: {
            type: "object",
            required: ["id", "title", "description", "price", "link", "image_link"],
            properties: {
              id: { type: "string" }, title: { type: "string" }, description: { type: "string" }, price: { type: "number" }, currency: { type: "string" },
              sale_price: { type: "number" }, availability: { type: "string" }, condition: { type: "string" }, link: { type: "string" }, image_link: { type: "string" }, brand: { type: "string" },
            },
          },
        },
        idempotency_key: idempotencyKey,
      },
    },
    run: (auth, args) => {
      const id = withCatalog(args);
      const items = input(() => parseCatalogItems(args.items));
      return runMetaOperation(auth, idem(args), { family: "catalog", scope: "meta:catalog:write", operation: "catalogs.items.upsert", assetId: id, write: true, body: { items: args.items } }, () =>
        domain(() => upsertCatalogItems(auth.client, { organizationId: org(auth), catalogId: id, items, apiClientId: auth.apiClient.id })));
    },
  },
  {
    name: "meta_delete_catalog_products",
    title: "Remover produtos do catálogo Meta",
    description: "Remove produtos pelo código (id). Confirme com a pessoa antes de remover.",
    scope: "meta:catalog:write",
    readOnly: false,
    inputSchema: { type: "object", required: ["catalog_id", "ids", "idempotency_key"], properties: { catalog_id: catalogId, ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 1000 }, idempotency_key: idempotencyKey } },
    run: (auth, args) => {
      const id = withCatalog(args);
      const ids = input(() => parseRetailerIds(args.ids));
      return runMetaOperation(auth, idem(args), { family: "catalog", scope: "meta:catalog:write", operation: "catalogs.items.delete", assetId: id, write: true, body: { ids: args.ids } }, () =>
        domain(() => deleteCatalogItems(auth.client, { organizationId: org(auth), catalogId: id, retailerIds: ids, apiClientId: auth.apiClient.id })));
    },
  },
  {
    name: "meta_catalog_batch_status",
    title: "Situação de envio ao catálogo",
    description: "Mostra se um envio de produtos já foi aplicado pela Meta e os erros por item.",
    scope: "meta:read",
    readOnly: true,
    inputSchema: { type: "object", required: ["catalog_id", "batch_id"], properties: { catalog_id: catalogId, batch_id: { type: "string" } } },
    run: (auth, args) => {
      const id = withCatalog(args);
      if (typeof args.batch_id !== "string" || !/^[0-9a-f-]{36}$/i.test(args.batch_id)) throw new GatewayHttpError(404, "batch_not_found", "Lote não encontrado.");
      const batchId = args.batch_id;
      return runMetaOperation(auth, null, { family: "catalog", scope: "meta:read", operation: "catalogs.batches.get", assetId: id, write: false }, () =>
        domain(() => catalogBatchStatus(auth.client, { organizationId: org(auth), batchId, catalogId: id })));
    },
  },
];
