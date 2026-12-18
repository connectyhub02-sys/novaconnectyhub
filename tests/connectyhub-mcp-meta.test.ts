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
  it("separa análise, manutenção dos modelos e criação de anúncios", async () => {
    const reads = (await names(["meta:read"])).map(tool => tool.name);
    expect(reads).toEqual(expect.arrayContaining(["meta_insights", "meta_post_insights"]));
    expect(reads).not.toContain("meta_delete_template");
    expect(reads).not.toContain("meta_create_ad");
    const edits = await names(["whatsapp:templates:write"]);
    for (const name of ["meta_edit_template", "meta_delete_template"]) {
      expect(edits.find(t => t.name === name)?.annotations.destructiveHint).toBe(true);
    }
    const ads = (await names(["meta:ads:write"])).map(tool => tool.name);
    expect(ads).toEqual(expect.arrayContaining(["meta_create_ad", "meta_create_campaign", "meta_create_creative", "meta_create_adset", "meta_upload_ad_media"]));
    expect(ads).not.toContain("meta_edit_template");
  });
  it("lista só o que os escopos da chave permitem, e a chave oficial de leitura vê o mapa", async () => {
    const readOnly = await names(["whatsapp:read"]);
    expect(readOnly.map((tool) => tool.name)).toEqual(expect.arrayContaining(["meta_capabilities", "meta_list_catalogs", "meta_connections", "meta_leads", "meta_ads_report"]));
    expect(readOnly.every((tool) => !["meta_reply_comment", "meta_pause_ad", "meta_create_post_draft", "meta_report_whatsapp_conversion"].includes(tool.name))).toBe(true);
    expect((await names(["meta:comments:moderate"])).find((tool) => tool.name === "meta_moderate_comment")?.annotations.destructiveHint).toBe(true);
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
