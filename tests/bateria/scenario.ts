/**
 * Simulador da fase pós-pedido. Executa as funções reais de `agent-runtime.ts`
 * na mesma ordem de `processWhatsappAgentRun`, com banco em memória, WhatsApp
 * falso e modelo stub. Nada aqui decide a resposta: só registra qual etapa
 * respondeu e o que enviou. BATERIA_V2=1 liga `order_tools_v2` na instância.
 */
import { vi } from "vitest";
import * as catalogShared from "@/lib/sales-catalog/shared";
import type { SalesCatalogOrderRevisionInput } from "@/lib/sales-catalog/order-revision";
import { runtimeHarness } from "../helpers/whatsapp-runtime-harness";
import { commerceDatabase } from "../helpers/commerce-database";
import { serverModuleHarness } from "../helpers/server-module-harness";
import type { Business } from "./businesses";
import { defaultWhatsappBehaviorConfig } from "@/lib/whatsapp/agent-behavior";

type Row = Record<string, unknown>;
export type OrderState = "pix_sent" | "card_sent" | "boleto_sent";
export type TurnOutcome = {
  handler: string;          // etapa que respondeu
  text: string;             // texto enviado ao lead (vazio quando a IA responderia)
  buttons: string[];        // botões nativos enviados
  llmCalls: number;         // chamadas ao modelo durante a etapa
  allowsCheckout: boolean;  // runtimeAllowsCheckout no início do turno
  paymentState: string;     // método e sessões depois do turno
  error?: string;
};

const mapOrder = serverModuleHarness<typeof import("@/lib/client-os/sales-catalog")>("src/lib/client-os/sales-catalog.ts", {
  "@/lib/sales-catalog/shared": catalogShared,
});

const money = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

type Active = { persistence: unknown; createPayment: unknown; checkoutSnapshot: unknown; onFetch: (url: string, init: { body: string }) => Promise<unknown> };
let active: Active | null = null;
let harness: ReturnType<typeof runtimeHarness> | null = null;
/** Um único carregamento do runtime por processo; cada cenário troca apenas o estado ativo. */
function sharedHarness() {
  harness ??= runtimeHarness({
    "@/lib/client-os/sales-catalog": mapOrder,
    "@/lib/sales-catalog/order-revision": { applySalesCatalogOrderRevision: (...args: unknown[]) => (active!.persistence as (...a: unknown[]) => unknown)(...args) },
    "@/lib/sales-catalog/payment-sessions": { createSalesCatalogPixPaymentSession: (...args: unknown[]) => (active!.createPayment as (...a: unknown[]) => unknown)(...args) },
    "@/lib/sales-catalog/transparent-checkout": { loadTransparentCheckout: async () => active!.checkoutSnapshot },
  }, { fetch: (url: string, init: { body: string }) => active!.onFetch(url, init) });
  return harness;
}

export function createScenario(business: Business, state: OrderState, options: { v2?: boolean } = {}) {
  const v2 = options.v2 ?? process.env.BATERIA_V2 === "1";
  let counter = 0;
  const base = Date.now() - 3_600_000;
  const message = (direction: string, text_content: string) => ({
    id: `message-${++counter}`, provider_message_id: `provider-${counter}`, direction, text_content,
    occurred_at: new Date(base + counter * 30_000).toISOString(), message_type: "text", payload: {},
    conversation_id: "conversation", whatsapp_instance_id: "instance",
  });
  const method = state === "pix_sent" ? "pix" : state === "card_sent" ? "card" : "boleto";
  const lines = business.orderLines.map((line, index) => {
    const item = business.catalog.find(candidate => candidate.id === line.itemId)!;
    const unit = line.unitCents ?? Math.round(Number(String(item.price).replace(",", ".")) * 100);
    return {
      id: `line-${index}`, order_id: "order", organization_id: "store", catalog_item_id: item.id, title: item.title,
      quantity: line.quantity, unit_price: money(unit), sale_price: null, total: money(unit * line.quantity),
      sku_id: null, sku_code: null, tag: item.tag, product_origin_type: null, commercial_flow_type: null,
      revenue_owner_type: null, commission_eligible: null, platform_product_id: null, attributes: [],
      fulfillment: item.fulfillment,
      // Same shape the order creation stores: one unit per food line, with its selection.
      metadata: line.foodSummary ? { food_summary: line.foodSummary, ...(line.foodSelection ? { food_unit_index: 0, food_composition: { units: [{ selection: line.foodSelection }] } } : {}) } : {},
      created_at: new Date(base - 60_000).toISOString(),
    };
  });
  const subtotal = lines.reduce((sum, line) => sum + Number(line.total.replace(",", ".")) * 100, 0);
  const shippingCents = business.shippingCents;
  const total = money(subtotal + shippingCents);
  const confirmedAt = new Date(base - 60_000).toISOString();
  const orderRow = {
    id: "order", organization_id: "store", lead_id: "lead", conversation_id: "conversation", status: "pending_payment",
    payment_status: "pending", fulfillment_status: "pending", customer_name: "Carla Souza", customer_email: "cliente@example.com",
    source: "whatsapp", customer_phone: null, customer_document: "52998224725", payment_method: method, agent_notes: null, internal_notes: null,
    commercial_flow_type: null, revenue_owner_type: null, contains_platform_products: false, commission_eligible: false, created_by: null,
    subtotal: money(subtotal), discount_total: "0,00", shipping_total: money(shippingCents), total,
    destination_address: business.address, destination_cep: business.cep, shipping_method: business.shippingMethod,
    latest_payment_session_id: "session-1", checkout_revision: 0, checkout_payment_lock: null,
    created_at: confirmedAt, updated_at: confirmedAt,
    metadata: { checkout_confirmed_at: confirmedAt, preferred_payment_method: method },
  };
  const session = {
    id: "session-1", organization_id: "store", order_id: "order", provider: "asaas", method, amount: total, status: "pending",
    expires_at: "2099-01-01T00:00:00Z", provider_payment_id: "existing-payment",
    pix_qr_code: method === "pix" ? "TEST-PIX-NOT-PAYABLE" : null,
    checkout_url: "https://loja.example/checkout/session-1", metadata: { preferred_payment_method: method },
  };
  const leadMetadata = {
    checkout_runtime_state: { organization_id: "store", conversation_id: "conversation", instance_id: "instance", order_id: "order",
      stage: "payment_sent", preferred_payment_method: method },
    person_name: "Carla Souza", email: "cliente@example.com",
  };
  const db = commerceDatabase({
    leads: [{ id: "lead", organization_id: "store", display_name: "Carla Souza", metadata: structuredClone(leadMetadata) }],
    sales_catalog_orders: [orderRow], sales_catalog_order_items: lines, sales_catalog_payment_sessions: [session],
  });
  const client = Object.assign(db.client, { rpc: async () => ({ data: null, error: null }) });
  const mapped = mapOrder.mapSalesCatalogOrder(orderRow, lines) as unknown as Row & { items: Row[] };
  mapped.items = mapped.items.map((item, index) => ({ ...item, foodSummary: business.orderLines[index]?.foodSummary ?? null,
    foodSelection: business.orderLines[index]?.foodSelection ?? null }));
  const summaryText = [
    "Antes de fechar, confirma se o pedido ficou assim:",
    ...lines.map((line, index) => `- ${line.quantity}x ${line.title}${business.orderLines[index]?.foodSummary ? `\n${business.orderLines[index].foodSummary}` : ""} — R$ ${line.total}`),
    shippingCents ? `- ${business.shippingMethod}: R$ ${money(shippingCents)}` : "",
    `Total: R$ ${total}.`, `Pagamento: ${method === "pix" ? "Pix" : method === "card" ? "Cartão de crédito" : "Boleto"}.`,
    "Posso fechar seu pedido e gerar o pagamento?",
  ].filter(Boolean).join("\n");
  const paymentText = method === "pix"
    ? `Pedido fechado. Gerei o Pix para você pagar direto por aqui.\nValor: R$ ${total}\nToque em Copiar Pix e cole o código no aplicativo do seu banco.`
    : "Perfeito, deixei um checkout seguro separado para concluir seu pedido.";
  const ctx = {
    messages: [message("inbound", business.openingRequest), message("outbound", summaryText), message("inbound", "sim pode fechar"),
      message("outbound", paymentText)],
    salesCatalog: business.catalog,
    salesCatalogOrders: [{ ...mapped, checkoutRevision: 0, checkoutPaymentLock: null as string | null, checkoutConfirmedAt: confirmedAt,
      preferredPaymentMethod: method, latestPaymentSessionId: "session-1" }],
    salesCatalogSettings: (() => {
      const defaults = catalogShared.createDefaultSalesCatalogCommerceSettings();
      return { id: "settings", companyId: "store", configured: true, businessType: business.salesCatalogSettings?.businessType ?? "retail",
        categories: [], attributes: [], storefront: {}, trackInventory: false, variationMedia: false, ...defaults,
        asaas: { ...defaults.asaas, enabledMethods: business.paymentMethods }, orderBumps: { enabled: false, items: [] },
        commerceAgent: { enabled: false }, createdAt: null, updatedAt: null };
    })() as never,
    salesCatalogShippingSettings: business.shippingSettings,
    organization: { id: "store", name: business.orgName, plan_code: "pro" },
    agent: { id: "agent", name: business.agentName, metadata: business.agentMetadata },
    instance: { id: "instance", metadata: v2 ? { order_tools_v2: true } : {} }, conversationId: "conversation", conversationMetadata: {}, run: { id: "run", metadata: {} },
    lead: { id: "lead", display_name: "Carla Souza", metadata: structuredClone(leadMetadata) as Row },
    behavior: { ...defaultWhatsappBehaviorConfig, readReceiptDelay: false }, linkButtons: [], knowledge: [], companyLocations: [],
    credentials: { baseUrl: "https://whatsapp.invalid" }, geminiCredentials: { apiKey: "stub", model: "gemini-3.6-flash" },
  };
  const requests: { url: string; body: Row }[] = [];
  let llmCalls = 0;
  const persistence = vi.fn(async (input: SalesCatalogOrderRevisionInput) => {
    const row = db.tables.sales_catalog_orders[0];
    db.tables.sales_catalog_order_items = input.rows.map((line, index) => ({ ...line, id: `revised-${index}` }));
    Object.assign(row, { total: String(input.expectedTotal).replace(".", ","), checkout_revision: input.expectedRevision + 1,
      latest_payment_session_id: null, metadata: { ...row.metadata as Row, preferred_payment_method: input.preferredPaymentMethod } });
    db.tables.sales_catalog_payment_sessions.forEach(item => { item.status = "cancelled"; });
    return row;
  });
  const createPayment = vi.fn(async (input: { amount: string; preferredMethod: string; orderId: string }) => {
    const created = { id: `session-${db.tables.sales_catalog_payment_sessions.length + 1}`, organization_id: "store", order_id: input.orderId,
      provider: "asaas", method: input.preferredMethod, amount: input.amount, status: "pending",
      checkout_url: "https://loja.example/checkout/revised", pix_qr_code: input.preferredMethod === "pix" ? "TEST-PIX-NOT-PAYABLE" : null };
    db.tables.sales_catalog_payment_sessions.push(created);
    return { session: created, checkoutUrl: created.checkout_url, pixQrCode: created.pix_qr_code };
  });
  const checkoutSnapshot = { session, order: { id: "order", payment_status: "pending", status: "pending_payment" },
    enabled: true, review: false, amount: Number(total.replace(",", ".")), attempt: null as unknown,
    settings: { asaas: { enabledMethods: business.paymentMethods } } };
  active = { persistence, createPayment, checkoutSnapshot, onFetch: async (url: string, init: { body: string }) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        llmCalls++;
        const payload = { candidates: [{ content: { parts: [{ text: "[[resposta da IA]]" }] }, finishReason: "STOP" }] };
        return { ok: true, status: 200, json: async () => payload, text: async () => JSON.stringify(payload) };
      }
      requests.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : {} });
      return { ok: true, status: 200, json: async () => ({ id: `sent-${requests.length}` }), text: async () => JSON.stringify({ id: `sent-${requests.length}` }) };
    } };
  const call = sharedHarness();

  const readPreferred = () => {
    const meta = ctx.lead.metadata as Record<string, Record<string, unknown> | undefined>;
    const choice = (meta.checkout_payment_preferences as Record<string, Record<string, unknown>> | undefined)?.conversation;
    return choice?.preferred_payment_method ?? meta.checkout_runtime_state?.preferred_payment_method ?? null;
  };
  async function turn(text: string): Promise<TurnOutcome> {
    const inbound = message("inbound", text);
    ctx.messages.push(inbound);
    ctx.run.id = `run-${counter}`;
    db.tables.conversation_messages = [...ctx.messages];
    const before = requests.length;
    const callsBefore = llmCalls;
    const input = { client, context: ctx, token: "fake", phone: "5500000000000", latestInbound: inbound, userText: text };
    const allowsCheckout = Boolean(call<boolean>("runtimeAllowsCheckout", ctx));
    const finish = (handler: string, error?: string): TurnOutcome => {
      const sent = requests.slice(before);
      const outText = sent.map(request => String(request.body.text ?? "")).filter(Boolean).join("\n");
      const buttons = sent.flatMap(request => Array.isArray(request.body.choices) ? request.body.choices.map(String) : []);
      if (outText) ctx.messages.push(message("outbound", outText));
      const sessions = db.tables.sales_catalog_payment_sessions.map(row => `${row.method}:${row.status}`).join(",");
      return { handler, text: outText, buttons, llmCalls: llmCalls - callsBefore, allowsCheckout, paymentState: `${String(readPreferred())}|${sessions}|order=${String(db.tables.sales_catalog_orders[0]?.status)}`, ...(error ? { error } : {}) };
    };
    try {
      const ending = await call<Promise<unknown>>("handleConversationEnding", input);
      if (ending) return finish(requests.length > before ? "encerramento" : "encerramento_silencio");
      const menu = await call<Promise<{ sent: unknown[] } | null>>("maybeSendSalesCatalogMenu", input);
      if (menu?.sent?.length) return finish("cardapio");
      const financial = await call<Promise<string | null>>("handleLeadFinancialEvidence", input);
      if (financial) return finish("conferencia_financeira");
      const scope = call<{ kind: string } | null>("resolveOrderToolScope", ctx) ?? call<{ kind: string } | null>("resolveCartToolScope", ctx);
      if (!scope) {
        const revised = await call<Promise<unknown>>("maybeHandleSalesCatalogOrderRevision", input);
        if (revised) return finish("alteracao_pedido_fixa");
      }
      if (call<boolean>("isOptOutRequest", text)) return finish("opt_out");
      if (!scope) {
        const existing = await call<Promise<unknown>>("maybeSendExistingSalesCatalogCheckoutLink", input);
        if (existing) return finish("link_pagamento_fixo");
      }
      return finish(scope?.kind === "order" ? "ia_com_ferramentas_pedido" : scope?.kind === "cart" ? "ia_com_ferramentas_carrinho" : "ia_livre");
    } catch (error) {
      return finish("erro", error instanceof Error ? error.message.slice(0, 200) : String(error));
    }
  }

  return { ctx, db, turn, requests, persistence, createPayment, call };
}
