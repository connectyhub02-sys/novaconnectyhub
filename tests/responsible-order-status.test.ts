import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const sent: Array<{ number: string; text: string }> = [];
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({
  fetchWhatsappOutbound: vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { number: string; text: string };
    sent.push(body);
    return Response.json({ messageid: `msg-${sent.length}` });
  }),
}));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://uazapi.test" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "instance-token" }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
vi.mock("@/lib/gemini/credentials", () => ({ loadGeminiCredentials: async () => ({ apiKey: "key", model: "gemini-test" }) }));
vi.mock("@/lib/billing/gemini-metering", () => ({ meterGeminiGenerationUsage: vi.fn(async () => ({})) }));

import { commerceDatabase } from "./helpers/commerce-database";
import { handleResponsibleOrderStatusReply, trackingRequestText } from "../src/lib/sales-catalog/responsible-order-status";
import {
  buildOrderStatusChoices, buildOrderStatusPromptFooter, readOrderStatusButton, readOrderStatusDigit, readTrackingCode,
  resolveOrderStatusKind, validateOrderStatusLeadText,
} from "../src/lib/sales-catalog/order-status-stages";

const orderId = "0a1b2c3d-1111-2222-3333-444455556666";
const owner = "5547999990000";
const physical = [{ fulfillment: { mode: "physical" } }];

function database(overrides: Record<string, unknown> = {}) {
  return commerceDatabase({
    sales_catalog_orders: [{
      id: orderId, organization_id: "org", lead_id: "lead", conversation_id: "lead-chat", customer_name: "Lídia Souza", total: "89,90",
      shipping_method: "Entrega local", payment_status: "confirmed", status: "confirmed", fulfillment_status: "pending", updated_at: new Date().toISOString(),
      metadata: { payment_responsible_whatsapp_notified_phones: [owner], responsible_status_kind: "local_delivery" }, ...overrides,
    }],
    sales_catalog_order_items: [{ organization_id: "org", order_id: orderId, title: "Pizza grande", quantity: 1 }],
    conversations: [{ id: "lead-chat", organization_id: "org", whatsapp_instance_id: "inst", provider_chat_id: "5547988887777@s.whatsapp.net" }],
    leads: [{ id: "lead", organization_id: "org", display_name: "Lídia", phone_number: "5547988887777", metadata: {} }],
    organizations: [{ id: "org", name: "Pizzaria Teste" }],
    agent_registry: [{ id: "agent", organization_id: "org", name: "Agente", persona_name: "Bia", model_id: null }],
    whatsapp_instances: [{ id: "inst", organization_id: "org", instance_token_encrypted: "enc", metadata: { agent_id: "agent", order_tools_v2: true } }],
    conversation_messages: [{ organization_id: "org", conversation_id: "owner-chat", direction: "outbound", text_content: `Venda confirmada\n${buildOrderStatusPromptFooter("local_delivery")}`, occurred_at: "2026-12-07T22:00:00.000Z" }],
    intelligence_events: [],
  });
}

let geminiText = "Lídia, sua pizza acabou de sair para entrega! 🍕";
beforeEach(() => {
  sent.length = 0;
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: geminiText }] } }] })));
});
afterEach(() => vi.unstubAllGlobals());

const reply = (db: ReturnType<typeof database>, input: { text?: string | null; payload?: unknown; phone?: string }) =>
  handleResponsibleOrderStatusReply(db.client as never, {
    organizationId: "org", instanceId: "inst", conversationId: "owner-chat", phone: input.phone ?? owner, text: input.text ?? null, payload: input.payload ?? {},
  });

describe("status stages", () => {
  it("picks the buttons from how the order is delivered", () => {
    expect(resolveOrderStatusKind({ items: physical, metadata: { shipping_quote: { name: "Entrega local", maxDays: 0 } } })).toBe("local_delivery");
    expect(resolveOrderStatusKind({ items: physical, metadata: { shipping_quote: { name: "Frete", maxDays: 10 } } })).toBe("freight");
    expect(resolveOrderStatusKind({ items: physical, metadata: { shipping_quote: { name: "Retirada na loja", pickup: true } } })).toBe("pickup");
    expect(resolveOrderStatusKind({ items: [{ fulfillment: { mode: "digital" } }], metadata: {} })).toBeNull();
    expect(buildOrderStatusChoices(orderId, "freight")).toEqual([
      `Em separação|chs:${orderId}:preparing`, `Enviado|chs:${orderId}:shipped`, `Entregue|chs:${orderId}:delivered`,
    ]);
  });

  it("reads the tapped button wherever the provider puts it, never from the quoted message", () => {
    expect(readOrderStatusButton({ message: { buttonOrListid: `chs:${orderId}:out_for_delivery` } })?.stage.id).toBe("out_for_delivery");
    expect(readOrderStatusButton({ message: { content: { selectedButtonId: `chs:${orderId}:delivered` } } })?.stage.id).toBe("delivered");
    expect(readOrderStatusButton({ interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: `chs:${orderId}:preparing` }) } } })?.stage.id).toBe("preparing");
    expect(readOrderStatusButton({ message: { quoted: { choices: [`Entregue|chs:${orderId}:delivered`] }, text: "ok" } })).toBeNull();
  });

  it("reads digits and tracking codes only in their exact form", () => {
    expect(readOrderStatusDigit("2")).toBe(2);
    expect(readOrderStatusDigit("2 pizzas")).toBeNull();
    expect(readTrackingCode("AB123456789BR")).toBe("AB123456789BR");
    expect(readTrackingCode("código: qb987654321br")).toBe("QB987654321BR");
    expect(readTrackingCode("obrigado pelo pedido")).toBeNull();
  });

  it("keeps the agent's notice short, without links or an invented tracking code", () => {
    expect(validateOrderStatusLeadText("Saiu! Acompanhe em https://x.y")).toBeNull();
    expect(validateOrderStatusLeadText("Seu código de rastreio é XYZ")).toBeNull();
    expect(validateOrderStatusLeadText("Seu pedido foi enviado!", "AB123456789BR")).toBe("Seu pedido foi enviado! Código de rastreio: AB123456789BR.");
  });
});

describe("responsible reports an order stage", () => {
  it("records the stage, lets the agent tell the customer and saves the notice in the lead's file", async () => {
    const db = database();
    expect(await reply(db, { payload: { message: { buttonOrListid: `chs:${orderId}:out_for_delivery` } } })).toBe(true);
    const order = db.tables.sales_catalog_orders[0] as { fulfillment_status: string; metadata: { fulfillment_timeline: Array<{ stage: string; by_phone: string }> } };
    expect(order.fulfillment_status).toBe("in_progress");
    expect(order.metadata.fulfillment_timeline).toMatchObject([{ stage: "out_for_delivery", by_phone: owner }]);
    expect(sent[0]).toMatchObject({ number: "5547988887777", text: geminiText });
    expect(sent[1]).toMatchObject({ number: owner, text: "✓ Lídia avisado(a): saiu para entrega." });
    const notice = db.tables.conversation_messages.find(row => row.conversation_id === "lead-chat") as { text_content: string; payload: { author_type: string; fulfillment_stage: string } };
    expect(notice).toMatchObject({ text_content: geminiText, payload: { author_type: "ai", fulfillment_stage: "out_for_delivery" } });
  });

  it("never notifies twice for the same stage", async () => {
    const db = database();
    const payload = { message: { buttonOrListid: `chs:${orderId}:preparing` } };
    await reply(db, { payload });
    sent.length = 0;
    expect(await reply(db, { payload })).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].number).toBe(owner);
    expect(sent[0].text).toContain("já estava marcado");
  });

  it("ignores a phone that did not receive this sale notice", async () => {
    const db = database();
    expect(await reply(db, { payload: { message: { buttonOrListid: `chs:${orderId}:delivered` } }, phone: "5511911112222" })).toBe(true);
    expect(sent).toHaveLength(0);
    expect((db.tables.sales_catalog_orders[0] as { fulfillment_status: string }).fulfillment_status).toBe("pending");
  });

  it("accepts 1, 2 or 3 only right after the sale notice", async () => {
    const db = database();
    expect(await reply(db, { text: "1" })).toBe(true);
    expect((db.tables.sales_catalog_orders[0] as { metadata: { fulfillment_timeline: Array<{ stage: string }> } }).metadata.fulfillment_timeline[0].stage).toBe("preparing");
    // The acknowledgement is now the last message: a later "2" is an ordinary message, not a stage.
    db.tables.conversation_messages.push({ organization_id: "org", conversation_id: "owner-chat", direction: "outbound", text_content: "✓ Lídia avisado(a): em preparo.", occurred_at: "2026-12-07T23:00:00.000Z" });
    expect(await reply(db, { text: "2" })).toBe(false);
  });

  it("asks for the tracking code after 'Enviado' and passes it on", async () => {
    const db = database({ metadata: { payment_responsible_whatsapp_notified_phones: [owner], responsible_status_kind: "freight" } });
    geminiText = "Lídia, seu perfume foi enviado!";
    await reply(db, { payload: { message: { buttonOrListid: `chs:${orderId}:shipped` } } });
    expect(sent[1].text).toContain(trackingRequestText);
    db.tables.conversation_messages.push({ organization_id: "org", conversation_id: "owner-chat", direction: "outbound", text_content: sent[1].text, occurred_at: "2026-12-07T23:00:00.000Z" });
    sent.length = 0;
    geminiText = "Lídia, aqui está o rastreio do seu perfume: AB123456789BR";
    expect(await reply(db, { text: "AB123456789BR" })).toBe(true);
    expect(sent[0]).toMatchObject({ number: "5547988887777" });
    expect(sent[0].text).toContain("AB123456789BR");
    expect((db.tables.sales_catalog_orders[0] as { metadata: Record<string, unknown> }).metadata).toMatchObject({ tracking_code: "AB123456789BR" });
    expect(sent[1].text).toContain("repassado");
    geminiText = "Lídia, sua pizza acabou de sair para entrega! 🍕";
  });

  it("falls back to a plain notice when the agent's wording cannot be generated", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    const db = database();
    await reply(db, { payload: { message: { buttonOrListid: `chs:${orderId}:delivered` } } });
    expect(sent[0].text).toBe("Lídia, seu pedido consta como entregue. Qualquer coisa, é só me chamar por aqui.");
    expect(db.tables.conversation_messages.find(row => row.conversation_id === "lead-chat")).toMatchObject({ payload: { author_type: "system" } });
  });

  it("does nothing with ordinary messages", async () => {
    const db = database();
    expect(await reply(db, { text: "boa noite, tudo certo?" })).toBe(false);
    expect(sent).toHaveLength(0);
  });
});
