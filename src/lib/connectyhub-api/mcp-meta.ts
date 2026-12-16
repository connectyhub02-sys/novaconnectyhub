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
  scope: Extract<GatewayScope, `meta:${string}`>;
  readOnly: boolean;
  destructive?: boolean;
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

// Phases 0–5 -------------------------------------------------------------------------------------
// Same services and checks as the REST routes. Money tools (start a campaign, activate ads, change a
// budget) stay out of the MCP; writes say so in the description so the assistant confirms first.

type ToolSpec = {
  name: string; title: string; description: string; family: string; scope: MetaMcpTool["scope"]; operation: string;
  write?: boolean; destructive?: boolean; properties?: Json; required?: string[];
  target?: (args: Json) => string | null;
  run: (context: import("./meta-guard").MetaGuardContext, args: Json) => Promise<unknown>;
};
const params = (args: Json, keys: string[]) => {
  const search = new URLSearchParams();
  for (const key of keys) if (typeof args[key] === "string" || typeof args[key] === "number") search.set(key, String(args[key]));
  return search;
};
const text = (args: Json, key: string) => {
  if (typeof args[key] !== "string" || !(args[key] as string).trim()) throw new GatewayHttpError(400, "invalid_request", `Informe ${key}.`);
  return args[key] as string;
};
const unwrap = (value: unknown) => (value && typeof value === "object" && "body" in (value as Json) ? (value as Json).body : value);

function specTool(spec: ToolSpec): MetaMcpTool {
  const properties = { ...(spec.properties ?? {}), ...(spec.write ? { idempotency_key: idempotencyKey } : {}) };
  const required = [...(spec.required ?? []), ...(spec.write ? ["idempotency_key"] : [])];
  return {
    name: spec.name, title: spec.title, description: spec.description, scope: spec.scope, readOnly: !spec.write,
    ...(spec.destructive ? { destructive: true } : {}),
    inputSchema: { type: "object", properties, ...(required.length ? { required } : {}) },
    run: (auth, args) => {
      const body = { ...args };
      delete body.idempotency_key;
      return runMetaOperation(auth, spec.write ? idem(args) : null, { family: spec.family, scope: spec.scope, operation: spec.operation, write: Boolean(spec.write), body, target: spec.target?.(args) ?? null }, async (context) => unwrap(await spec.run(context, body)));
    },
  };
}

const phone = { type: "string", description: "Telefone com DDI e DDD (5511999999999)." };
const network = { type: "string", enum: ["instagram", "facebook"] };

export const metaMcpPhaseTools: MetaMcpTool[] = [
  specTool({ name: "meta_connections", title: "Contas Meta conectadas", description: "Página, Instagram, conta de anúncios e números de WhatsApp conectados pela empresa.", family: "connections", scope: "meta:read", operation: "connections.list",
    run: async (context) => (await import("./meta-onboarding")).metaConnections(context.auth.client, context.auth.apiClient.organization_id) }),
  specTool({ name: "meta_create_connection_link", title: "Criar link de conexão", description: "Cria um link para a empresa conectar Facebook, Instagram e anúncios (meta_assets) ou um número de WhatsApp. Mostre o link à pessoa; ele vale 7 dias.", family: "connections", scope: "meta:connect", operation: "onboarding_sessions.create", write: true,
    properties: { kind: { type: "string", enum: ["meta_assets", "whatsapp"] } },
    run: async (context, args) => {
      const { parseOnboardingRequest } = await import("./meta-api-policy");
      return (await import("./meta-onboarding")).createOnboardingSession(context.auth, input(() => parseOnboardingRequest(args)));
    } }),
  specTool({ name: "meta_whatsapp_campaigns", title: "Campanhas do WhatsApp", description: "Lista as campanhas do WhatsApp oficial com situação e resultados.", family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.campaigns.list",
    run: async (context) => (await import("./meta-whatsapp-api")).listCampaigns(context) }),
  specTool({ name: "meta_whatsapp_campaign", title: "Detalhes da campanha", description: "Mostra uma campanha, o custo estimado e a version usada para iniciar.", family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.campaigns.get",
    properties: { id: { type: "string" } }, required: ["id"], run: async (context, args) => (await import("./meta-whatsapp-api")).getCampaign(context, text(args, "id")) }),
  specTool({ name: "meta_create_whatsapp_campaign_draft", title: "Preparar campanha do WhatsApp", description: "Cria o rascunho de uma campanha com modelo aprovado. Não envia nada: a pessoa revisa custo e público e inicia no painel ou pela API. Só para contatos que autorizaram.", family: "whatsapp_campaigns", scope: "meta:whatsapp:write", operation: "whatsapp.campaigns.create", write: true,
    properties: { connection_id: { type: "string" }, name: { type: "string" }, template_name: { type: "string" }, language: { type: "string" }, consent: { type: "boolean" }, consent_note: { type: "string" },
      contacts: { type: "array", items: { type: "object", properties: { phone, name: { type: "string" } }, required: ["phone"] } }, list_id: { type: "string" }, list_revision: { type: "integer" }, scheduled_at: { type: "string" } },
    required: ["connection_id", "name", "template_name", "language", "consent", "consent_note"],
    run: async (context, args) => (await import("./meta-whatsapp-api")).createCampaign(context, args) }),
  specTool({ name: "meta_whatsapp_contact_lists", title: "Listas de contatos", description: "Listas de contatos salvas para campanhas.", family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.contact_lists.list",
    properties: { offset: { type: "integer", minimum: 0 } }, run: async (context, args) => (await import("./meta-whatsapp-api")).listContactLists(context, Number(args.offset ?? 0)) }),
  specTool({ name: "meta_whatsapp_number_health", title: "Saúde do número", description: "Qualidade, limites e estatísticas de um número oficial, e a capacidade de campanhas da conta.", family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.numbers.health",
    properties: { connection_id: { type: "string" }, section: { type: "string", enum: ["overview", "profile", "statistics", "links"] }, days: { type: "integer", enum: [7, 30] } }, required: ["connection_id"],
    run: async (context, args) => (await import("./meta-whatsapp-api")).numberHealth(context, text(args, "connection_id"), typeof args.section === "string" ? args.section : "overview", Number(args.days ?? 7)) }),
  specTool({ name: "meta_whatsapp_ad_clicks", title: "Cliques em anúncios para WhatsApp", description: "Anúncios de clique para WhatsApp que um contato clicou nos últimos 30 dias.", family: "whatsapp_campaigns", scope: "meta:read", operation: "whatsapp.ad_clicks.list",
    properties: { phone }, required: ["phone"], run: async (context, args) => (await import("./meta-growth-api")).whatsappAdClicks(context, params(args, ["phone"])) }),
  specTool({ name: "meta_conversations", title: "Conversas do Messenger e Instagram", description: "Conversas mais recentes do Messenger e do Instagram Direct.", family: "inbox", scope: "meta:read", operation: "inbox.conversations.list",
    properties: { channel: { type: "string", enum: ["instagram_direct", "facebook_messenger"] }, before: { type: "string" } }, run: async (context, args) => (await import("./meta-social-api")).listConversations(context, params(args, ["channel", "before"])) }),
  specTool({ name: "meta_conversation_messages", title: "Mensagens da conversa", description: "Últimas 100 mensagens de uma conversa do Messenger ou Instagram.", family: "inbox", scope: "meta:read", operation: "inbox.messages.list",
    properties: { conversation_id: { type: "string" } }, required: ["conversation_id"], run: async (context, args) => (await import("./meta-social-api")).conversationMessages(context, text(args, "conversation_id")) }),
  specTool({ name: "meta_reply_conversation", title: "Responder no Messenger ou Instagram", description: "Envia uma resposta na conversa (janela de 24 horas da Meta). Confirme o texto com a pessoa antes.", family: "inbox", scope: "meta:inbox:send", operation: "inbox.messages.send", write: true,
    properties: { conversation_id: { type: "string" }, text: { type: "string", maxLength: 1000 } }, required: ["conversation_id", "text"], target: (args) => typeof args.conversation_id === "string" ? args.conversation_id : null,
    run: async (context, args) => (await import("./meta-social-api")).replyConversation(context, text(args, "conversation_id"), args) }),
  specTool({ name: "meta_posts", title: "Publicações", description: "Publicações da Página (facebook) ou do Instagram conectado.", family: "comments", scope: "meta:read", operation: "comments.posts.list",
    properties: { network, after: { type: "string" } }, required: ["network"], run: async (context, args) => (await import("./meta-social-api")).listPosts(context, params(args, ["network", "after"])) }),
  specTool({ name: "meta_post_comments", title: "Comentários da publicação", description: "Comentários de uma publicação, cada um com comment_token para responder ou moderar.", family: "comments", scope: "meta:read", operation: "comments.list",
    properties: { post_id: { type: "string" }, network, after: { type: "string" } }, required: ["post_id", "network"],
    run: async (context, args) => (await import("./meta-social-api")).listComments(context, text(args, "post_id"), params(args, ["network", "after"])) }),
  specTool({ name: "meta_reply_comment", title: "Responder comentário", description: "Responde publicamente a um comentário. Confirme o texto com a pessoa antes.", family: "comments", scope: "meta:inbox:send", operation: "comments.reply", write: true,
    properties: { comment_token: { type: "string" }, text: { type: "string", maxLength: 1000 } }, required: ["comment_token", "text"], run: async (context, args) => (await import("./meta-social-api")).replyComment(context, args) }),
  specTool({ name: "meta_moderate_comment", title: "Ocultar ou excluir comentário", description: "Oculta, mostra de novo ou exclui um comentário. Excluir não pode ser desfeito: confirme com a pessoa.", family: "comments", scope: "meta:comments:moderate", operation: "comments.moderate", write: true, destructive: true,
    properties: { comment_token: { type: "string" }, action: { type: "string", enum: ["hide", "unhide", "delete"] } }, required: ["comment_token", "action"], run: async (context, args) => (await import("./meta-social-api")).moderateComment(context, args) }),
  specTool({ name: "meta_publishing_calendar", title: "Calendário de publicações", description: "Publicações programadas, publicadas e rascunhos no Facebook e Instagram.", family: "publishing", scope: "meta:read", operation: "publishing.posts.list",
    properties: { from: { type: "string" }, until: { type: "string" } }, run: async (context, args) => (await import("./meta-publishing-api")).listPublishingPosts(context, params(args, ["from", "until"])) }),
  specTool({ name: "meta_create_post_draft", title: "Criar rascunho de publicação", description: "Cria um rascunho com legenda, mídia e data. Não publica: a pessoa aprova no painel ou pela API.", family: "publishing", scope: "meta:publish", operation: "publishing.posts.create", write: true,
    properties: { caption: { type: "string" }, media_url: { type: "string" }, format: { type: "string" }, surfaces: { type: "array", items: { type: "string" } }, scheduled_for: { type: "string" }, link_url: { type: "string" }, title: { type: "string" } }, required: ["caption"],
    run: async (context, args) => (await import("./meta-publishing-api")).createPublishingPost(context, args) }),
  specTool({ name: "meta_lead_forms", title: "Formulários de leads", description: "Formulários instantâneos da Página e se os leads são importados.", family: "lead_ads", scope: "meta:read", operation: "lead_ads.forms.list",
    run: async (context) => (await import("./meta-growth-api")).leadForms(context) }),
  specTool({ name: "meta_leads", title: "Leads de anúncios", description: "Leads recebidos dos formulários, com respostas e anúncio de origem.", family: "lead_ads", scope: "meta:read", operation: "lead_ads.leads.list",
    properties: { form_id: { type: "string" }, before: { type: "string" } }, run: async (context, args) => (await import("./meta-growth-api")).listLeads(context, params(args, ["form_id", "before"])) }),
  specTool({ name: "meta_pixel_status", title: "Pixel e conversões", description: "Pixel escolhido e os últimos eventos enviados à Meta.", family: "pixel_conversions", scope: "meta:read", operation: "pixel.events.list",
    run: async (context) => (await import("./meta-growth-api")).pixelStatus(context) }),
  specTool({ name: "meta_ads_report", title: "Relatório de anúncios", description: "Resultados da conta de anúncios conectada (gasto, alcance, cliques, leads) por período.", family: "ads_read", scope: "meta:read", operation: "ads.report",
    properties: { days: { type: "string" }, since: { type: "string" }, until: { type: "string" } }, run: async (context, args) => (await import("./meta-growth-api")).adsReport(context, params(args, ["days", "since", "until"])) }),
  specTool({ name: "meta_ads_campaigns", title: "Campanhas de anúncios", description: "Campanhas da conta de anúncios conectada, com situação e orçamento.", family: "ads_read", scope: "meta:read", operation: "ads.campaigns.list",
    properties: { after: { type: "string" } }, run: async (context, args) => (await import("./meta-growth-api")).adsCampaigns(context, params(args, ["after"])) }),
  specTool({ name: "meta_pause_ad", title: "Pausar anúncio", description: "Pausa uma campanha, conjunto ou anúncio da conta conectada. Ativar e mudar orçamento não estão no MCP.", family: "ads_manage", scope: "meta:ads:write", operation: "ads.objects.status", write: true,
    properties: { id: { type: "string" } }, required: ["id"], target: (args) => typeof args.id === "string" ? args.id : null,
    run: async (context, args) => (await import("./meta-growth-api")).setAdStatus(context, text(args, "id"), { status: "PAUSED" }) }),
];
