import "server-only";

import {
  GatewayHttpError,
  listGatewayChats,
  listGatewayContacts,
  listGatewayInstances,
  listGatewayMessages,
  proxyGatewayProviderRequest,
  sendGatewayTextMessage,
  type GatewayAuthContext,
} from "./gateway";
import { listCatalogProducts } from "./catalog";
import { extendedTools } from "./meta-extended";
import { metaMcpPhaseTools, metaMcpTools } from "./mcp-meta";

/**
 * ConnectyHub MCP server (Streamable HTTP, stateless JSON responses).
 * Each tool requires the same scope as the matching REST route; tools the key cannot use are not listed,
 * so a read-level key gets a read-only MCP.
 */
export const mcpProtocolVersions = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

type Json = Record<string, unknown>;
type Tool = {
  name: string;
  title: string;
  description: string;
  scope: "instances:read" | "messages:send" | "provider:proxy" | `meta:${string}` | "whatsapp:read" | "whatsapp:templates:write";
  destructive?: boolean;
  readOnly: boolean;
  inputSchema: Json;
  run: (auth: GatewayAuthContext, args: Json) => Promise<unknown>;
};

const instanceId = { type: "string", description: "ID público do número na ConnectyHub (veja list_instances)." };
const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : "");
const num = (value: unknown, fallback: number, max: number) => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), max) : fallback;
};
const requireInstance = (args: Json) => {
  const id = str(args.instanceId);
  if (!id) throw new GatewayHttpError(400, "invalid_request", "Informe instanceId.");
  return id;
};

export const mcpTools: Tool[] = [
  {
    name: "list_instances",
    title: "Números de WhatsApp",
    description: "Lista os números de WhatsApp da conta, com status da conexão.",
    scope: "instances:read",
    readOnly: true,
    inputSchema: { type: "object", properties: {} },
    run: (auth) => listGatewayInstances(auth),
  },
  {
    name: "list_chats",
    title: "Conversas",
    description: "Lista as conversas mais recentes de um número.",
    scope: "instances:read",
    readOnly: true,
    inputSchema: { type: "object", required: ["instanceId"], properties: { instanceId, limit: { type: "integer", minimum: 1, maximum: 100 } } },
    run: (auth, args) => listGatewayChats(auth, { instanceId: requireInstance(args), filters: { sort: "-wa_lastMsgTimestamp", limit: num(args.limit, 20, 100), offset: 0 } }),
  },
  {
    name: "list_messages",
    title: "Mensagens",
    description: "Lê as mensagens de uma conversa (chatId) ou de um número de telefone.",
    scope: "instances:read",
    readOnly: true,
    inputSchema: {
      type: "object",
      required: ["instanceId"],
      properties: {
        instanceId,
        chatId: { type: "string", description: "ID da conversa, como 5511999999999@s.whatsapp.net." },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
    },
    run: (auth, args) => listGatewayMessages(auth, {
      instanceId: requireInstance(args),
      filters: { limit: num(args.limit, 30, 100), offset: 0, sort: "-messageTimestamp", ...(str(args.chatId) ? { chatid: str(args.chatId) } : {}) },
    }),
  },
  {
    name: "list_contacts",
    title: "Contatos",
    description: "Lista os contatos de um número.",
    scope: "instances:read",
    readOnly: true,
    inputSchema: { type: "object", required: ["instanceId"], properties: { instanceId, limit: { type: "integer", minimum: 1, maximum: 200 } } },
    run: (auth, args) => listGatewayContacts(auth, { instanceId: requireInstance(args), limit: num(args.limit, 50, 200), offset: 0, contactScope: "all" }),
  },
  {
    name: "list_products",
    title: "Catálogo",
    description: "Lista os produtos do catálogo do WhatsApp de um número.",
    scope: "instances:read",
    readOnly: true,
    inputSchema: { type: "object", required: ["instanceId"], properties: { instanceId } },
    run: (auth, args) => listCatalogProducts(auth, requireInstance(args)),
  },
  {
    name: "check_number_limits",
    title: "Limites do número",
    description: "Mostra se o número pode começar conversas novas agora e se há restrição do WhatsApp. Consulte antes de enviar para contatos novos.",
    scope: "provider:proxy",
    readOnly: true,
    inputSchema: { type: "object", required: ["instanceId"], properties: { instanceId } },
    run: async (auth, args) => (await proxyGatewayProviderRequest(auth, { instanceId: requireInstance(args), path: "/inbox/limits", method: "GET", publicEndpointPrefix: "/api/mcp" })).body,
  },
  {
    name: "send_text",
    title: "Enviar mensagem de texto",
    description: "Envia uma mensagem de texto. Fale só com quem pediu contato; mensagens frias em massa podem bloquear o número.",
    scope: "messages:send",
    readOnly: false,
    inputSchema: {
      type: "object",
      required: ["instanceId", "number", "text"],
      properties: {
        instanceId,
        number: { type: "string", description: "Telefone com DDI e DDD, só números (5511999999999)." },
        text: { type: "string", maxLength: 4096 },
      },
    },
    run: (auth, args) => {
      const number = str(args.number), text = str(args.text);
      if (!number || !text) throw new GatewayHttpError(400, "invalid_request", "Informe number e text.");
      return sendGatewayTextMessage(auth, { instanceId: requireInstance(args), number, text, trackId: `mcp_${Date.now().toString(36)}` });
    },
  },
  ...metaMcpTools,
  ...metaMcpPhaseTools,
  ...extendedTools,
];

function scopesOf(auth: GatewayAuthContext) {
  const scopes = new Set(auth.apiKey.scopes ?? []);
  if (scopes.has("uazapi:proxy")) scopes.add("provider:proxy");
  // Same alias as the REST gateway: an official read key also reads the Meta capability map.
  if (scopes.has("whatsapp:read")) scopes.add("meta:read");
  return scopes;
}

export function toolsForKey(auth: GatewayAuthContext) {
  const scopes = scopesOf(auth);
  return mcpTools.filter((tool) => scopes.has(tool.scope));
}

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Json };

const rpcError = (id: RpcRequest["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

/** Handles one JSON-RPC message. Returns null for notifications (no reply). */
export async function handleMcpMessage(auth: GatewayAuthContext, message: RpcRequest) {
  const id = message.id;
  const isNotification = id === undefined;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") return isNotification ? null : rpcError(id, -32600, "Pedido inválido.");
  if (message.method.startsWith("notifications/")) return null;

  if (message.method === "initialize") {
    const requested = str(message.params?.protocolVersion);
    const protocolVersion = (mcpProtocolVersions as readonly string[]).includes(requested) ? requested : mcpProtocolVersions[0];
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "connectyhub", title: "ConnectyHub", version: "1.0.0" },
        instructions: "Ferramentas da ConnectyHub para WhatsApp: números, conversas, mensagens, contatos, catálogo e envio. Antes de mandar mensagem a um contato novo, use check_number_limits. Fale só com quem pediu contato.",
      },
    };
  }
  if (message.method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (message.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: toolsForKey(auth).map((tool) => ({
          name: tool.name,
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: { readOnlyHint: tool.readOnly, destructiveHint: tool.name === "meta_delete_catalog_products" || tool.destructive === true, openWorldHint: !tool.readOnly },
        })),
      },
    };
  }
  if (message.method === "tools/call") {
    const name = str(message.params?.name);
    const tool = toolsForKey(auth).find((item) => item.name === name);
    if (!tool) {
      const exists = mcpTools.some((item) => item.name === name);
      return rpcError(id, -32602, exists ? "Esta chave não tem permissão para esta ferramenta." : `Ferramenta desconhecida: ${name}.`);
    }
    const args = message.params?.arguments && typeof message.params.arguments === "object" ? message.params.arguments as Json : {};
    try {
      const result = await tool.run(auth, args);
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(result ?? null) }], structuredContent: { result: result ?? null }, isError: false } };
    } catch (error) {
      const text = error instanceof GatewayHttpError ? `${error.code}: ${error.message}` : error instanceof Error ? error.message : "Falha ao executar.";
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError: true } };
    }
  }
  return isNotification ? null : rpcError(id, -32601, `Método não suportado: ${message.method}.`);
}
