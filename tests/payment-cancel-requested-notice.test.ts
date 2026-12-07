import { describe, expect, it, vi } from "vitest";
import * as diagnostics from "../src/lib/sales-catalog/payment-diagnostics";
import { commerceDatabase } from "./helpers/commerce-database";
import { serverModuleHarness } from "./helpers/server-module-harness";

const orderId = "10000000-0000-4000-8000-000000000011";
const sessionId = "10000000-0000-4000-8000-000000000012";

function setup(metadata: Record<string, unknown>) {
  const db = commerceDatabase({
    sales_catalog_orders: [{ id: orderId, organization_id: "store", lead_id: "lead", conversation_id: "chat", customer_name: "Cliente de teste",
      customer_phone: "5500000000000", total: "87,90", metadata }],
    sales_catalog_order_items: [{ id: "item", organization_id: "store", order_id: orderId, title: "Pizza", quantity: 1, metadata: {} }],
    whatsapp_instances: [{ id: "phone", organization_id: "store", instance_token_encrypted: "fake-token" }],
    leads: [{ id: "lead", organization_id: "store", phone_number: "5500000000000" }],
    conversations: [{ id: "chat", organization_id: "store" }],
  });
  const fetch = vi.fn(async () => new Response(JSON.stringify({ messageId: "sent-fixture" })));
  const postPayment = serverModuleHarness<typeof import("../src/lib/sales-catalog/post-payment")>("src/lib/sales-catalog/post-payment.ts", {
    "./payment-diagnostics": diagnostics,
    "@/lib/billing/contract-access": { getContractAccess: async () => ({ allowed: true }), assertContractAccess: vi.fn() },
    "@/lib/client-os/sales-catalog": { getOrganizationSalesCatalogSettings: async () => ({ automationSettings: { paymentStatusNotifications: true }, messageTemplates: {} }) },
    "@/lib/whatsapp/conversation-sender": { resolveConversationSender: async () => ({ conversation: { id: "chat", provider_chat_id: "test-chat" }, whatsappInstanceId: "phone" }) },
    "@/lib/security/credentials-crypto": { decryptCredentialValue: () => "fake-token" },
    "@/lib/whatsapp/uazapi-credentials": { loadUazapiCredentials: async () => ({ baseUrl: "https://whatsapp.example" }) },
  }, [], { fetch });
  const notify = () => postPayment.handleSalesCatalogPaymentStatusChange({ client: db.client as never, organizationId: "store", orderId, paymentSessionId: sessionId,
    providerPaymentId: "provider-test", paymentMethod: "pix", paymentMethodLabel: "Pix", status: "cancelled", source: "webhook" as never });
  return { db, notify };
}

describe("payment cancelled notice", () => {
  it("is not sent when the customer asked to cancel in the conversation (Macedo, 06/12)", async () => {
    const { db, notify } = setup({ customer_cancellation_requested_at: "2026-12-07T02:29:50.000Z" });
    const result = await notify();
    expect(result.whatsappNotified).toBe(false);
    expect(db.tables.conversation_messages ?? []).toHaveLength(0);
  });

  it("is still sent when the charge was cancelled without the customer's request", async () => {
    const { db, notify } = setup({});
    const result = await notify();
    expect(result.whatsappNotified).toBe(true);
    expect(String(db.tables.conversation_messages[0].text_content)).toContain("encerrada");
  });
});
