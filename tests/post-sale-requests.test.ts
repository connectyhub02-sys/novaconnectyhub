import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));

const sent: Array<{ url: string; number: string; text: string; choices?: string[] }> = [];
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({
  fetchWhatsappOutbound: vi.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { number: string; text: string; choices?: string[] };
    sent.push({ url, ...body });
    return Response.json({ messageid: `msg-${sent.length}` });
  }),
}));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://uazapi.test" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "instance-token" }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
vi.mock("@/lib/gemini/credentials", () => ({ loadGeminiCredentials: async () => ({ apiKey: "key", model: "gemini-test" }) }));
vi.mock("@/lib/billing/gemini-metering", () => ({ meterGeminiGenerationUsage: vi.fn(async () => ({})) }));

import { commerceDatabase } from "./helpers/commerce-database";
import { createPostSaleRequest, handleResponsiblePostSaleReply, readPostSaleButton, readPostSaleRequests, describePostSaleRequests } from "../src/lib/sales-catalog/post-sale-requests";

const orderId = "0a1b2c3d-1111-2222-3333-444455556666";
const owner = "5547999990000";

function database(order: Record<string, unknown> = {}, agentMetadata: Record<string, unknown> = {}) {
  return commerceDatabase({
    sales_catalog_orders: [{
      id: orderId, organization_id: "org", lead_id: "lead", conversation_id: "lead-chat", customer_name: "Lídia Souza", total: "250,00",
      payment_status: "confirmed", status: "confirmed", created_at: "2026-12-05T12:00:00.000Z",
      metadata: { payment_responsible_whatsapp_notified_phones: [owner] }, ...order,
    }],
    sales_catalog_order_items: [{ organization_id: "org", order_id: orderId, title: "Sessão de limpeza de pele", quantity: 1 }],
    conversations: [{ id: "lead-chat", organization_id: "org", whatsapp_instance_id: "inst", provider_chat_id: "5547988887777@s.whatsapp.net", metadata: {} }],
    leads: [{ id: "lead", organization_id: "org", display_name: "Lídia", phone_number: "5547988887777", metadata: {} }],
    organizations: [{ id: "org", name: "Estética Teste" }],
    agent_registry: [{ id: "agent", organization_id: "org", name: "Agente", persona_name: "Bia", model_id: null, metadata: agentMetadata }],
    whatsapp_instances: [{ id: "inst", organization_id: "org", instance_token_encrypted: "enc", metadata: { agent_id: "agent", order_tools_v2: true } }],
    conversation_messages: [],
    intelligence_events: [],
  });
}

let geminiText = "Lídia, o responsável aprovou o seu reembolso. O estorno é feito pela loja no mesmo cartão.";
beforeEach(() => {
  sent.length = 0;
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: geminiText }] } }] })));
});
afterEach(() => vi.unstubAllGlobals());

const request = (db: ReturnType<typeof database>, args: Record<string, unknown>, runId = "run-1") =>
  createPostSaleRequest(db.client as never, { organizationId: "org", instanceId: "inst", leadId: "lead", agentId: "agent", runId, leadName: "Lídia", args });
const tap = (db: ReturnType<typeof database>, buttonId: string, phone = owner) =>
  handleResponsiblePostSaleReply(db.client as never, { organizationId: "org", instanceId: "inst", phone, payload: { message: { buttonOrListid: buttonId } } });
const stored = (db: ReturnType<typeof database>) => readPostSaleRequests(db.tables.sales_catalog_orders[0].metadata);

describe("post-sale of a paid order: the agent records, the responsible decides", () => {
  it("records the request and sends the responsible the case with three buttons", async () => {
    const db = database();
    const result = await request(db, { pedido: "0a1b2c3d", tipo: "reembolso", motivo: "Não vou conseguir ir à sessão", resumo: "Pediu o dinheiro de volta." });
    expect(result.ok).toBe(true);
    expect(String(result.mensagem)).toContain("Não prometa reembolso");
    const [saved] = stored(db);
    expect(saved).toMatchObject({ type: "reembolso", status: "open", reason: "Não vou conseguir ir à sessão", notified_phones: [owner] });
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toContain("/send/menu");
    expect(sent[0].number).toBe(owner);
    expect(sent[0].text).toContain("Lídia pede reembolso");
    expect(sent[0].text).toContain("Sessão de limpeza de pele");
    expect(sent[0].text).toContain("o estorno você faz no seu meio de pagamento");
    expect(sent[0].choices).toEqual([`Aprovar|psr:${orderId}:${saved.id}:a`, `Recusar|psr:${orderId}:${saved.id}:d`, `Vou falar com o cliente|psr:${orderId}:${saved.id}:h`]);
    expect(db.tables.intelligence_events[0]).toMatchObject({ event_type: "sales_catalog.post_sale_requested" });
  });

  it("does not record twice: a retried run or an open request of the same type", async () => {
    const db = database();
    await request(db, { pedido: "0a1b2c3d", tipo: "reembolso", motivo: "Desisti" });
    await request(db, { pedido: "0a1b2c3d", tipo: "reembolso", motivo: "Desisti" });
    await request(db, { pedido: "0a1b2c3d", tipo: "reembolso", motivo: "Desisti mesmo" }, "run-2");
    expect(stored(db)).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("refuses unpaid or unknown orders and missing reasons, recording nothing", async () => {
    expect(await request(database({ payment_status: "pending" }), { pedido: "0a1b2c3d", tipo: "cancelamento", motivo: "Desisti" }))
      .toMatchObject({ ok: false, motivo: expect.stringContaining("cancelar_pedido") });
    expect(await request(database(), { pedido: "ffffffff", tipo: "cancelamento", motivo: "Desisti" })).toMatchObject({ ok: false });
    expect(await request(database(), { pedido: "0a1b2c3d", tipo: "estorno", motivo: "Desisti" })).toMatchObject({ ok: false });
    expect(await request(database(), { pedido: "0a1b2c3d", tipo: "troca", motivo: "" })).toMatchObject({ ok: false });
    expect(sent).toHaveLength(0);
  });

  it("uses the agent's responsible when the sale notice went to nobody", async () => {
    const db = database({ metadata: {} }, { responsible_humans: [{ name: "Eli", phone: "5547911112222", notify_sales: true, notify_payments: false, notify_operational: false }] });
    expect((await request(db, { pedido: "0a1b2c3d", tipo: "problema", motivo: "Produto veio errado" })).ok).toBe(true);
    expect(sent[0].number).toBe("5547911112222");
  });

  it("approval: the agent tells the customer in its own words, saved in the lead's file, and the owner gets an ack", async () => {
    const db = database();
    await request(db, { pedido: "0a1b2c3d", tipo: "reembolso", motivo: "Desisti" });
    const id = stored(db)[0].id;
    sent.length = 0;
    expect(await tap(db, `psr:${orderId}:${id}:a`)).toBe(true);
    expect(stored(db)[0]).toMatchObject({ status: "approved", decided_by: owner });
    expect(sent[0]).toMatchObject({ number: "5547988887777", text: geminiText });
    expect(db.tables.conversation_messages.at(-1)).toMatchObject({ conversation_id: "lead-chat", direction: "outbound", text_content: geminiText, payload: expect.objectContaining({ delivery_source: "post_sale_decision", post_sale_status: "approved" }) });
    expect(sent[1].number).toBe(owner);
    expect(sent[1].text).toContain("Lembre de fazer o estorno");
    // A second tap does not notify the customer again.
    sent.length = 0;
    await tap(db, `psr:${orderId}:${id}:d`);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain("já foi decidido");
  });

  it("'Vou falar com o cliente' pauses the agent in that conversation", async () => {
    const db = database();
    geminiText = "Lídia, o responsável vai falar com você por aqui.";
    await request(db, { pedido: "0a1b2c3d", tipo: "cancelamento", motivo: "Mudei de ideia" });
    await tap(db, `psr:${orderId}:${stored(db)[0].id}:h`);
    expect(db.tables.conversations[0].metadata).toMatchObject({ human_intervention: expect.objectContaining({ active: true, reason: "post_sale_responsible" }) });
    expect(stored(db)[0].status).toBe("human");
  });

  it("ignores a tap from a phone that never received the request", async () => {
    const db = database();
    await request(db, { pedido: "0a1b2c3d", tipo: "reembolso", motivo: "Desisti" });
    sent.length = 0;
    expect(await tap(db, `psr:${orderId}:${stored(db)[0].id}:a`, "5511900000000")).toBe(true);
    expect(stored(db)[0].status).toBe("open");
    expect(sent).toHaveLength(0);
  });

  it("reads buttons only from the tapped choice and describes requests for the agent's memory", () => {
    expect(readPostSaleButton({ message: { buttonOrListid: `psr:${orderId}:abcdef1234:d` } })).toEqual({ orderId, requestId: "abcdef1234", status: "declined" });
    expect(readPostSaleButton({ quoted: { buttonOrListid: `psr:${orderId}:abcdef1234:d` } })).toBeNull();
    expect(describePostSaleRequests(readPostSaleRequests({ post_sale_requests: [{ id: "x1", type: "troca", reason: "Tamanho", status: "approved", requested_at: "2026-12-07T15:00:00Z" }] }), () => "07/12 12:00"))
      .toEqual(["pos-venda: troca pedido em 07/12 12:00 (aprovado pelo responsável)"]);
  });
});

describe("runtime wiring of the post-sale tool", () => {
  const source = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8").replace(/\r\n/g, "\n");
  it("opens the tool only on the v2 path with a paid order and puts the requests in the order memory", () => {
    expect(source).toContain('const postSaleByTool = agendaByTool && context.salesCatalogOrders.some(order => order.paymentStatus === "confirmed");');
    expect(source).toContain("extraToolLines: postSaleModule?.postSaleToolInstructionLines,");
    expect(source).toContain("...describePostSaleRequests(order.postSaleRequests ?? [], formatRuntimeDate),");
  });
  it("is checked before the agent runs, like the other responsible buttons", () => {
    const webhook = readFileSync("src/lib/whatsapp/webhook-ingest.ts", "utf8").replace(/\r\n/g, "\n");
    expect(webhook.indexOf("handleResponsiblePostSaleReply")).toBeGreaterThan(webhook.indexOf("handleAgendaActionReply"));
    expect(webhook.indexOf("handleResponsiblePostSaleReply")).toBeLessThan(webhook.indexOf("handleResponsibleOrderStatusReply"));
  });
});
