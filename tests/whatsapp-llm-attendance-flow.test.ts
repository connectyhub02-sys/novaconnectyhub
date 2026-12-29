import { describe, expect, it, vi } from "vitest";
import type * as AlwaysOnline from "@/lib/whatsapp/always-online";
import { resolveWhatsappBehavior } from "@/lib/whatsapp/activity-setup";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { address, scenario, type Outbound, type Row } from "./helpers/order-revision-scenario";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";

const { keepsNumberOnline } = serverModuleHarness<typeof AlwaysOnline>("src/lib/whatsapp/always-online.ts", { "./activity-setup": { resolveWhatsappBehavior } });

type ToolResult = Row & { ok: boolean; motivo?: string; faltam?: string[]; codigo_resumo?: string };
type Deferred = (() => Promise<Outbound>)[] & { paymentQueued?: boolean };
const functionCall = (name: string, args: Row = {}) => ({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ functionCall: { name, args } }] } }] });
const modelText = (text: string) => ({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: text ? [{ text }] : [] } }] });

/** A new conversation on the default configuration (order_tools_v2 on). */
function attendance(lead: Row = { person_name: "Maria Oliveira", email: "cliente@example.com" }) {
  const s = scenario();
  s.ctx.salesCatalogOrders = [];
  s.db.tables.sales_catalog_orders = []; s.db.tables.sales_catalog_order_items = []; s.db.tables.sales_catalog_payment_sessions = [];
  s.ctx.lead.metadata = lead; s.db.tables.leads[0].metadata = structuredClone(lead);
  s.ctx.messages = [];
  const deferred: Deferred = [];
  let latest = s.message("inbound", "oi");
  const say = (text: string) => {
    latest = s.message("inbound", text);
    s.ctx.messages.push(latest);
    s.db.tables.conversation_messages = [...s.ctx.messages];
    s.ctx.run.id = `run-${latest.id}`;
    deferred.length = 0; deferred.paymentQueued = false;
  };
  const scope = () => s.call<Row | null>("resolveOrderToolScope", s.ctx) ?? s.call<Row | null>("resolveCartToolScope", s.ctx);
  const tool = (name: string, args: Row = {}) => s.call<Promise<ToolResult>>("executeOrderTool", {
    client: s.db.client, context: s.ctx, scope: scope(), latestInbound: latest, token: "fake", phone: "5500000000000", deferred, name, args });
  const flush = async () => { const sent: Outbound[] = []; for (const action of deferred.splice(0)) sent.push(await action()); return sent; };
  const turn = (extra: Row = {}) => s.call<Promise<{ response: { text: string }; calls: Row[]; deferred: Deferred }>>("runOrderToolTurn", {
    client: s.db.client, context: s.ctx, scope: scope(), token: "fake", phone: "5500000000000", latestInbound: latest,
    credentials: { apiKey: "not-real", model: "gemini-test" }, agent: { id: "agent", name: "Agente", model_id: "gemini-test" }, systemInstruction: "Sistema", messages: s.ctx.messages, userText: latest.text_content, linkButtons: [], behavior: { proactiveFollowUp: false }, ...extra });
  return { ...s, say, scope, tool, flush, turn, deferred };
}

async function acceptedOrder(t: ReturnType<typeof attendance>, method: "pix" | "card") {
  t.say(address);
  t.say(`quero uma pizza de queijo no ${method === "pix" ? "Pix" : "cartão"}`);
  const summary = await t.tool("montar_pedido", { itens: [{ produto_id: "pizza", quantidade: 1 }], forma_pagamento: method });
  expect(summary.ok).toBe(true);
  t.ctx.messages.push(t.message("outbound", (await t.flush()).map(sent => sent.text).join("\n")));
  t.say("pode fechar");
  return t.tool("fechar_pedido", { codigo_resumo: summary.codigo_resumo });
}

describe("the model attends the whole conversation", () => {
  it("returns missing billing data to the model instead of sending a ready-made request", async () => {
    const t = attendance({ person_name: "Maria Oliveira" });
    t.createPayment.mockImplementationOnce(async input => ({ session: { id: "waiting", organization_id: "store", order_id: input.orderId, provider: "asaas", method: "pix",
      amount: input.amount, status: "pending", checkout_url: "", pix_qr_code: null }, checkoutUrl: "", pixQrCode: null, paymentDeferred: true, paymentDeferredReason: "customer_document_required" }) as never);
    const closed = await acceptedOrder(t, "pix");
    expect(closed).toMatchObject({ ok: true, pagamento_enviado: false, faltam: expect.arrayContaining([expect.stringMatching(/CPF/i)]) });
    expect(t.deferred).toHaveLength(0);
    expect(t.requests.some(request => /Para liberar o pagamento/.test(JSON.stringify(request.body)))).toBe(false);
    // The customer changes the subject: the same tools stay available, no fixed route takes over.
    t.say("vocês têm mesa para hoje à noite?");
    expect(t.scope()).toMatchObject({ kind: "order" });
    // A booking talked about a moment ago never blocks the payment that comes next.
    t.ctx.messages.push(t.message("outbound", "Sua reserva de mesa ficou para amanhã às 20h."));
    t.say("beleza, 529.982.247-25, manda o Pix");
    expect(await t.tool("enviar_pagamento")).toMatchObject({ ok: true, forma_pagamento: "pix" });
    expect((await t.flush()).length).toBeGreaterThan(0);
  });

  it("switches Pix to card and card to Pix, then answers a table request with the order still open", async () => {
    const t = attendance({ person_name: "Maria Oliveira", email: "cliente@example.com", cpf: "52998224725", customer_document: "52998224725" });
    t.say("meu CPF é 529.982.247-25");
    const closed = await acceptedOrder(t, "card");
    expect(closed).toMatchObject({ ok: true, forma_pagamento: "card" });
    await t.flush();
    t.say("prefiro pagar no Pix");
    expect(await t.tool("trocar_forma_pagamento", { forma_pagamento: "pix" })).toMatchObject({ ok: true, forma_pagamento: "pix" });
    await t.flush();
    t.say("pensando bem, volta para o cartão");
    expect(await t.tool("trocar_forma_pagamento", { forma_pagamento: "card" })).toMatchObject({ ok: true, forma_pagamento: "card" });
    await t.flush();
    // The card session still open is reused: going back never creates a second charge.
    expect(t.createPayment.mock.calls.map(([input]) => input.preferredMethod)).toEqual(["card", "pix"]);

    t.say("agora quero reservar uma mesa para 4 amanhã às 20h");
    const execute = vi.fn(async () => ({ ok: true, quando: "amanhã às 20h" }));
    t.modelReplies.push(functionCall("agendar_horario", { servico: "S1", pessoas: 4 }), modelText("Mesa para 4 reservada para amanhã às 20h."));
    const result = await t.turn({ extraTools: { declarations: [{ name: "agendar_horario", description: "", parameters: { type: "object", properties: {} } }], execute } });
    expect(execute).toHaveBeenCalledOnce();
    expect(result.response.text).toBe("Mesa para 4 reservada para amanhã às 20h.");
  });

  it("gives a wrong claim back to the model and delivers what it rewrites", async () => {
    const t = attendance();
    t.say("quero reservar uma mesa");
    t.modelReplies.push(modelText("Reservei sua mesa!"), modelText("Para quantas pessoas e que horas?"));
    const result = await t.turn({ reviewReply: (text: string) => t.call("agendaClaimNote", text, "quero reservar uma mesa", { booked: false }) });
    expect(result.response.text).toBe("Para quantas pessoas e que horas?");
    expect(JSON.stringify(t.modelRequests.at(-1))).toContain("Nota interna: sua resposta afirma um agendamento");
  });

  it("asks the model again when its reply is empty and never fills in a ready-made one", async () => {
    const t = attendance();
    t.say("oi");
    t.modelReplies.push(modelText(""), modelText("Oi, Maria! O que vai querer hoje?"));
    expect((await t.turn()).response.text).toBe("Oi, Maria! O que vai querer hoje?");
    t.modelReplies.push(modelText(""), modelText(""));
    await expect(t.turn()).rejects.toThrow();
  });
});

describe("each way of selling follows the company's own delivery", () => {
  const rule = (uf: string, price: string) => ({ uf, state: uf, active: true, price, freeShippingThreshold: null, minDays: 2, maxDays: 9, services: [], cepStart: null, cepEnd: null });
  const national = { configured: true, shippingEnabled: true, localPickup: false, localDeliveryEnabled: false, localDeliveryZones: [], defaultHandlingDays: 0, rules: [rule("SC", "10,00"), rule("AM", "45,00")] };
  const local = { configured: true, shippingEnabled: false, localPickup: false, localDeliveryEnabled: true, defaultHandlingDays: 0, rules: [],
    localDeliveryZones: [{ id: "centro", name: "Centro", active: true, shape: "cep", cepStart: "88330000", cepEnd: "88339999", price: "8,00", priority: 0,
      minDays: null, maxDays: null, orderMinimum: null, freeDeliveryThreshold: null, neighborhoods: [], cities: [], polygon: [] }] };
  const manaus = "Avenida Eduardo Ribeiro, numero 520, Centro, Manaus, AM, CEP 69010001";
  const order = async (shipping: Row, place: string) => {
    const t = attendance();
    t.ctx.salesCatalogShippingSettings = shipping as never;
    t.say(place);
    t.say("quero uma pizza de queijo no Pix");
    return t.tool("montar_pedido", { itens: [{ produto_id: "pizza", quantidade: 1 }], forma_pagamento: "pix" });
  };
  it("quotes a sale to another state when the store ships to all Brazil", async () => {
    expect(await order(national, address)).toMatchObject({ ok: true, total: "70,00" });
    expect(await order(national, manaus)).toMatchObject({ ok: true, total: "105,00" });
  });
  it("charges the local fee inside the delivery area and refuses outside of it, with the reason for the model", async () => {
    expect(await order(local, address)).toMatchObject({ ok: true, total: "68,00" });
    const outside = await order(local, manaus);
    expect(outside.ok).toBe(false);
    expect(outside.motivo).toBeTruthy();
  });
});

describe("calling the responsible keeps the agent attending", () => {
  it("tells the model the notice already went out, until a person writes", () => {
    const lines = (metadata: Row) => runtimeHarness()<string[]>("buildAwaitingHumanInstruction", { human_intervention: metadata }).join("\n");
    const requested_at = new Date(Date.now() - 5 * 60_000).toISOString();
    expect(lines({ active: false, status: "awaiting_human", requested_at, requested_text: "mesa às 20h" })).toContain("Continue atendendo normalmente");
    expect(lines({ active: false, status: "awaiting_human", requested_at, last_human_message_at: new Date().toISOString() })).toBe("");
    expect(lines({ active: false, status: "awaiting_human", requested_at: new Date(Date.now() - 48 * 3600_000).toISOString() })).toBe("");
    expect(lines({})).toBe("");
  });
});

describe("sempre online", () => {
  const instance = { metadata: { behavior_config: { agentEnabled: true, presenceMode: "always" } } };
  const agent = (status: string, behavior: Row = { agentEnabled: true, presenceMode: "always" }) => ({ id: "a", status, metadata: { whatsapp_behavior_config: behavior } });
  it("renews only active agents configured to be always online", () => {
    expect(keepsNumberOnline(instance, agent("active"))).toBe(true);
    expect(keepsNumberOnline(instance, agent("paused"))).toBe(false);
    expect(keepsNumberOnline(instance, agent("active", { agentEnabled: false }))).toBe(false);
    expect(keepsNumberOnline({ metadata: { behavior_config: { agentEnabled: true, presenceMode: "natural" } } }, agent("active", { agentEnabled: true, presenceMode: "natural" }))).toBe(false);
    expect(keepsNumberOnline(instance, undefined)).toBe(false);
  });
});
