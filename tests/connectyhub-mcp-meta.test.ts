import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { run, queue, upsert } = vi.hoisted(() => ({
  run: vi.fn(async (_auth: unknown, _key: unknown, _options: unknown, work: (context: unknown) => Promise<unknown>) => work({})),
  queue: vi.fn(async () => ({ id: "e1", status: "pending", attribution: "phone", replay: false })),
  upsert: vi.fn(async () => ({ batch_id: "b1", status: "processing", item_count: 1 })),
}));
vi.mock("@/lib/connectyhub-api/gateway", () => ({
  GatewayHttpError: class extends Error { constructor(public status: number, public code: string, message: string) { super(message); } },
  listGatewayChats: vi.fn(), listGatewayContacts: vi.fn(), listGatewayInstances: vi.fn(), listGatewayMessages: vi.fn(),
  proxyGatewayProviderRequest: vi.fn(), sendGatewayTextMessage: vi.fn(),
}));
vi.mock("@/lib/connectyhub-api/catalog", () => ({ listCatalogProducts: vi.fn() }));
vi.mock("@/lib/connectyhub-api/meta-guard", () => ({
  runMetaOperation: run,
  assertMetaNumberGranted: vi.fn(async (_auth: unknown, id: string) => id),
  loadMetaCapabilityInput: vi.fn(async () => ({ oauth: null, whatsappGrantCount: 1, officialProjectEnabled: true })),
}));
vi.mock("@/lib/meta/whatsapp-conversions", () => ({ queueWhatsAppConversion: queue }));
vi.mock("@/lib/meta/catalog", () => ({ upsertCatalogItems: upsert, deleteCatalogItems: vi.fn(), listCatalogProducts: vi.fn(), listLinkedCatalogs: vi.fn(async () => []), catalogBatchStatus: vi.fn() }));
import { handleMcpMessage } from "@/lib/connectyhub-api/mcp";

const auth = (scopes: string[]) => ({ apiKey: { scopes }, apiClient: { id: "c1", organization_id: "o1" }, client: {} }) as never;
const names = async (scopes: string[]) => ((await handleMcpMessage(auth(scopes), { jsonrpc: "2.0", id: 1, method: "tools/list" })) as { result: { tools: Array<{ name: string; annotations: { destructiveHint: boolean } }> } }).result.tools;
const call = (scopes: string[], name: string, args: Record<string, unknown>) => handleMcpMessage(auth(scopes), { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name, arguments: args } });

describe("ferramentas Meta no MCP", () => {
  it("lista só o que os escopos da chave permitem, e a chave oficial de leitura vê o mapa", async () => {
    expect((await names(["whatsapp:read"])).map((tool) => tool.name)).toEqual(["meta_capabilities", "meta_list_catalogs", "meta_list_catalog_products", "meta_catalog_batch_status"]);
    const full = await names(["meta:read", "meta:events:write", "meta:catalog:write"]);
    expect(full.map((tool) => tool.name)).toEqual(expect.arrayContaining(["meta_report_whatsapp_conversion", "meta_upsert_catalog_products", "meta_delete_catalog_products"]));
    expect(full.find((tool) => tool.name === "meta_delete_catalog_products")?.annotations.destructiveHint).toBe(true);
    expect((await names(["instances:read"])).some((tool) => tool.name.startsWith("meta_"))).toBe(false);
  });

  it("registra a conversão pela mesma operação protegida da API, com a chave de idempotência", async () => {
    const reply = await call(["meta:events:write"], "meta_report_whatsapp_conversion", { connection_id: "123456", phone: "5511999990000", event_name: "QualifiedLead", event_id: "lead-9", idempotency_key: "mcp-lead-0009" });
    expect(reply).toMatchObject({ result: { isError: false } });
    expect(run).toHaveBeenCalledWith(expect.anything(), "mcp-lead-0009", expect.objectContaining({ family: "whatsapp_conversion_events", write: true, body: expect.not.objectContaining({ idempotency_key: expect.anything() }) }), expect.any(Function));
    expect(queue).toHaveBeenCalledWith({}, expect.objectContaining({ organizationId: "o1", phoneNumberId: "123456", eventName: "QualifiedLead", source: "api" }));
  });

  it("valida antes de chamar a Meta", async () => {
    run.mockClear();
    const bad = await call(["meta:catalog:write"], "meta_upsert_catalog_products", { catalog_id: "998877", items: [{ id: "a", title: "x", description: "y", price: 1, link: "http://x", image_link: "https://y" }], idempotency_key: "mcp-items-001" });
    expect(bad).toMatchObject({ result: { isError: true } });
    expect(run).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
    expect(await call(["meta:read"], "meta_report_whatsapp_conversion", {})).toMatchObject({ error: { code: -32602 } });
  });
});
