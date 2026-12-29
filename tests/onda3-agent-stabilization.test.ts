import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { commerceDatabase } from "./helpers/commerce-database";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";
import * as contactWindow from "../src/lib/automations/contact-window";
import * as returnRules from "../src/lib/automations/return-rules";
import * as salesCatalogShared from "../src/lib/sales-catalog/shared";
import * as postSaleShared from "../src/lib/sales-catalog/post-sale-shared";

const runtime = runtimeHarness();
const runtimeExtras = serverModuleHarness<{
  loadLeadCommerceStoreContext: (client: unknown, input: { organizationId: string; leadId: string | null; conversationId: string | null }) => Promise<Record<string, unknown> | null>;
  buildCommerceStoreContextLines: (context: Record<string, unknown> | null, agent: unknown) => string[];
  buildSalesCatalogOrderLines: (orders: unknown[]) => string[];
}>("src/lib/whatsapp/agent-runtime.ts", {
  "node:async_hooks": { AsyncLocalStorage },
  "@/lib/sales-catalog/shared": salesCatalogShared,
  "@/lib/sales-catalog/post-sale-shared": postSaleShared,
}, ["loadLeadCommerceStoreContext", "buildCommerceStoreContextLines", "buildSalesCatalogOrderLines"]);

describe("Onda 3 — Ecossistema Proativo: Agente Onipresente, Ticket, 'A Mesma de Sempre', Benefícios e Follow-up", () => {
  describe("3.1 Agente Onipresente (R-35 a R-39)", () => {
    it("restores agentId in public storefront loader and preserves agent_id on internal nav and checkout return", async () => {
      const storefrontSource = readFileSync("src/components/checkout/public-storefront.tsx", "utf8");
      const checkoutPageSource = readFileSync("src/app/checkout/[sessionId]/page.tsx", "utf8");
      const loaderSource = readFileSync("src/lib/sales-catalog/public-storefront-loader.ts", "utf8");

      expect(loaderSource).toContain("agentId: string | null;");
      expect(loaderSource).toContain("restoredSessionMetadata.agent_id");
      expect(storefrontSource).toContain('navQueryParams.set("agent_id", tracking.agentId)');
      expect(checkoutPageSource).toContain('returnStoreParams.set("agent_id", publicTrackingContext.agent_id)');
    });

    it("resolves real product titles, commerce_journey pages and tracked link events when returning to WhatsApp (R-38)", async () => {
      const prodA = "11111111-1111-4111-8111-111111111111";
      const prodB = "22222222-2222-4222-8222-222222222222";
      const db = commerceDatabase({
        sales_catalog_items: [
          { id: prodA, organization_id: "org-1", title: "Pizza Calabresa Artesanal" },
          { id: prodB, organization_id: "org-1", title: "Coca-Cola 2L" },
        ],
        commerce_sessions: [
          {
            id: "sess-1",
            organization_id: "org-1",
            lead_id: "lead-1",
            conversation_id: "conv-1",
            last_surface: "product",
            current_path: `/produto/${prodA}`,
            last_seen_at: "2026-12-06T12:00:00Z",
            metadata: {
              latest_product_id: prodA,
              agent_name: "Max",
              commerce_journey: [
                { surface: "product", page_path: `/produto/${prodB}`, product_id: prodB, at: "2026-12-06T11:58:00Z" },
                { surface: "product", page_path: `/produto/${prodA}`, product_id: prodA, at: "2026-12-06T12:00:00Z" },
              ],
            },
          },
        ],
        intelligence_events: [
          {
            organization_id: "org-1",
            event_type: "tracked_link.clicked",
            title: "Cardápio",
            summary: "Clique",
            payload: { lead_id: "lead-1", label: "Ver Pizza Calabresa", product_id: prodA },
            created_at: "2026-12-06T11:57:00Z",
          },
        ],
      });

      const storeCtx = await runtimeExtras.loadLeadCommerceStoreContext(db.client, {
        organizationId: "org-1",
        leadId: "lead-1",
        conversationId: "conv-1",
      });
      expect(storeCtx).not.toBeNull();
      const lines = runtimeExtras.buildCommerceStoreContextLines(storeCtx, { name: "Max", persona_name: "Max" }).join("\n");
      expect(lines).toContain("Pizza Calabresa Artesanal");
      expect(lines).toContain("Coca-Cola 2L");
      expect(lines).toContain("Ver Pizza Calabresa");
      expect(lines).not.toContain(prodA);
      expect(lines).not.toContain(prodB);
    });

    it("fixes /r/[linkId] www vs apex normalization, preview-bot filtering and platform scope (R-39)", () => {
      const routeSource = readFileSync("src/app/r/[linkId]/route.ts", "utf8");
      expect(routeSource).toContain('replace(/^www\\./, "")');
      expect(routeSource).toContain("isLinkPreviewBotRequest");
      expect(routeSource).toContain('const eventScope = link.organization_id ? "organization" : "platform"');
    });

    it("guards storefront AI when human intervention is active on WhatsApp and saves previous_product_id (R-35 & R-37)", () => {
      const serverSource = readFileSync("src/lib/commerce-agent/server.ts", "utf8");
      const dockSource = readFileSync("src/components/commerce-agent/commerce-agent-dock.tsx", "utf8");
      expect(serverSource).toContain("const commerceAgentMaxOutputTokens = 1024;");
      expect(serverSource).toContain("previous_product_id: previousProductId");
      expect(serverSource).toContain("const note = input.context.humanInterventionActive");
      expect(serverSource).toContain("isConversationHumanInterventionActive");
      expect(dockSource).not.toContain("if (!session || loading || paymentFocused)");
    });
  });

  describe("3.2 Order Bump Food, Downsell Proativo, 'A Mesma de Sempre' e Benefícios (R-40 a R-43)", () => {
    it("enables automatic order bumps for foodComposition pizzas, respects storefront declines and triggers proactive downsell (R-40 & R-41)", () => {
      const pizza = {
        id: "pizza-1",
        title: "Pizza Grande",
        category: "Pizzas",
        price: null,
        status: "active",
        salesDestination: "connectyhub_checkout",
        billingCycle: "one_time",
        offer: { salePrice: null },
        inventory: { status: "in_stock", quantity: 10, allowBackorder: true },
        skus: [],
        attributes: [],
        foodComposition: {
          enabled: true,
          pricing: "highest",
          localOnly: true,
          sizes: [{ id: "g", name: "Grande", price: "64,00", portions: 2, maxFlavors: 2, active: true }],
          flavors: [{ id: "cal", name: "Calabresa", prices: { g: "64,00" }, active: true }],
          groups: [],
        },
      };
      const coca = {
        id: "coca-1",
        title: "Coca-Cola 2L",
        category: "Bebidas",
        price: "14,00",
        status: "active",
        salesDestination: "connectyhub_checkout",
        billingCycle: "one_time",
        offer: { salePrice: null },
        inventory: { status: "in_stock", quantity: 10, allowBackorder: true },
        skus: [],
        attributes: [],
      };
      const broto = {
        id: "pizza-broto",
        title: "Pizza Broto Calabresa",
        category: "Pizzas",
        price: "34,00",
        status: "active",
        salesDestination: "connectyhub_checkout",
        billingCycle: "one_time",
        offer: { salePrice: null },
        inventory: { status: "in_stock", quantity: 10, allowBackorder: true },
        skus: [],
        attributes: [],
      };
      const catalog = [pizza, coca, broto];
      const lead = { id: "lead-1", metadata: { checkout_cart_draft: { items: [{ id: "pizza-1" }] } } };
      const msgs = [{ direction: "inbound", text_content: "quero 1 pizza grande" }];

      const complements = runtime<Array<{ id: string }>>("selectCartComplements", null, catalog, msgs, lead);
      expect(complements.map((c) => c.id)).toContain("coca-1");

      // Respect declined offer from storefront
      const afterDecline = runtime<Array<{ id: string }>>("selectCartComplements", null, catalog, msgs, lead, [
        { catalog_item_id: "coca-1", status: "declined" },
      ]);
      expect(afterDecline.map((c) => c.id)).not.toContain("coca-1");

      // Proactive downsell when customer objects to price
      const objectionLines = runtime<string[]>(
        "buildCartComplementSuggestionLines",
        null,
        catalog,
        [...msgs, { direction: "inbound", text_content: "nossa, tá muito caro, ficou pesado pro bolso" }],
        lead,
      ).join("\n");
      expect(objectionLines).toContain("DOWNSELL SUGERIDO");
      expect(objectionLines).toContain("Pizza Broto Calabresa");
    });

    it("exposes foodSummary, SKU and 'A MESMA DE SEMPRE' context on confirmed past orders (R-42)", () => {
      const lines = runtimeExtras.buildSalesCatalogOrderLines([
        {
          id: "order-12345678",
          status: "delivered",
          paymentStatus: "confirmed",
          fulfillmentStatus: "delivered",
          total: "R$ 78,00",
          items: [
            {
              catalogItemId: "pizza-1",
              skuCode: "PIZ-G",
              title: "Pizza Grande",
              quantity: 1,
              attributes: [],
              foodSummary: "Grande · Calabresa / Frango com Catupiry · sem cebola",
            },
          ],
        },
      ]).join("\n");
      expect(lines).toContain("A MESMA DE SEMPRE");
      expect(lines).toContain("Grande · Calabresa / Frango com Catupiry · sem cebola");
      expect(lines).toContain("PIZ-G");
      expect(lines).toContain("pizza-1");
    });

    it("unifies multi-item paid orders into 1 return and adapts purchase return copy (R-42)", async () => {
      const now = new Date("2026-12-06T15:00:00Z");
      const ago = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
      const db = commerceDatabase({
        sales_catalog_orders: [{ id: "ord-1", organization_id: "org", lead_id: "lead", payment_status: "confirmed", status: "paid", created_at: ago(1), updated_at: ago(0), metadata: { agent_id: "ag" } }],
        sales_catalog_payment_sessions: [{ order_id: "ord-1", status: "approved", paid_at: ago(1) }],
        sales_catalog_order_items: [
          { organization_id: "org", order_id: "ord-1", catalog_item_id: "p1", title: "Pizza Calabresa" },
          { organization_id: "org", order_id: "ord-1", catalog_item_id: "p2", title: "Pizza Portuguesa" },
        ],
        intelligence_memory: [
          { id: "p1", organization_id: "org", metadata: { return_after_days: 7 } },
          { id: "p2", organization_id: "org", metadata: { return_after_days: 10 } },
        ],
        agent_registry: [{ id: "ag", organization_id: "org", metadata: { prompt_builder_config: { templateId: "pizzaria_delivery" } } }],
      });
      const rpc = vi.fn(async () => ({ data: {}, error: null }));
      const planner = serverModuleHarness<typeof import("../src/lib/automations/post-sale-planner")>("src/lib/automations/post-sale-planner.ts", {
        "./contact-window": contactWindow,
        "./return-rules": returnRules,
        "./dispatch": { loadAutomationPolicy: async () => ({ follow_up_enabled: true, returns_enabled: true, window_start: "09:00", window_end: "20:00", timezone: "America/Sao_Paulo" }), persistFollowUpDispatch: async () => ({ id: "d", status: "pending" }) },
        "./relationship-profile": { contactContext: async () => null, relatedProductScore: () => 0, sellableRecommendation: () => true },
        "@/lib/client-os/sales-catalog": { listOrganizationSalesCatalog: async () => [], getOrganizationSalesCatalogSettings: async () => null },
      });
      const res = await planner.planOrderReturns(Object.assign(db.client, { rpc }) as never, now);
      expect(res.returns).toBe(1);
      expect(rpc).toHaveBeenCalledTimes(1);

      const relCtx = serverModuleHarness<typeof import("../src/lib/automations/relationship-context")>("src/lib/automations/relationship-context.ts", {
        "@/lib/client-os/sales-catalog": { listOrganizationSalesCatalog: async () => [] },
        "@/lib/sales-catalog/public-urls": { buildLeadAwareSalesCatalogProductUrl: () => "" },
        "./relationship-profile": { sellableRecommendation: () => true },
        "./contact-window": contactWindow,
      });
      const visitDb = commerceDatabase({
        customer_lead_visits: [{ id: "v1", organization_id: "org", lead_id: "lead", kind: "purchase", description: "Pizza Calabresa", occurred_at: ago(7), return_at: ago(0.1), return_status: "pending", return_note: null, source: "product_rule" }],
      });
      const ctx = await relCtx.relationshipContext(visitDb.client as never, { organizationId: "org", leadId: "lead", conversationId: "c", whatsappInstanceId: "i", agentId: "a", agentRunId: "r", returnId: "v1" } as never, "America/Sao_Paulo");
      expect(ctx.context).toContain("repetir o mesmo de sempre");
      expect(ctx.context).not.toContain("combinar uma data");
    });

    it("releases reserved lead benefit when an unpaid order is cancelled (R-43)", async () => {
      const db = commerceDatabase({
        lead_benefits: [{ id: "b1", organization_id: "org", lead_id: "lead", used_order_id: "ord-1", used_at: "2026-12-06T10:00:00Z" }],
      });
      const benefits = serverModuleHarness<typeof import("../src/lib/automations/lead-benefits")>("src/lib/automations/lead-benefits.ts", {
        "@/lib/sales-catalog/order-revision": { applySalesCatalogOrderRevision: vi.fn() },
      });
      await benefits.releaseLeadBenefitForOrder(db.client as never, "org", "ord-1");
      expect(db.tables.lead_benefits[0]).toMatchObject({ used_order_id: null, used_at: null });
    });
  });

  describe("3.3 Follow-up Proativo & Abandono (R-44 & R-45)", () => {
    it("excludes leads who booked an appointment from 'did not buy' reactivation and plans booking post-sale (R-45)", async () => {
      const now = new Date("2026-12-06T15:00:00Z");
      const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3600_000).toISOString();
      const db = commerceDatabase({
        leads: [{ id: "lead-1", organization_id: "org", status: "active", last_message_at: at(35 * 24), metadata: {} }],
        conversation_messages: [
          { organization_id: "org", lead_id: "lead-1", direction: "inbound", text_content: "quero marcar corte" },
          { organization_id: "org", lead_id: "lead-1", direction: "inbound", text_content: "pode ser amanha" },
        ],
        customer_agenda_bookings: [
          { id: "bk-1", organization_id: "org", lead_id: "lead-1", status: "booked", starts_at: at(10 * 24), ends_at: at(36) },
        ],
      });
      const persisted: Array<Record<string, unknown>> = [];
      const eng = serverModuleHarness<typeof import("../src/lib/automations/engagement-planner")>("src/lib/automations/engagement-planner.ts", {
        "./contact-window": contactWindow,
        "./dispatch": {
          loadAutomationPolicy: async () => ({ follow_up_enabled: true, window_start: "09:00", window_end: "20:00", timezone: "America/Sao_Paulo" }),
          persistFollowUpDispatch: async (_c: unknown, data: Record<string, unknown>) => { persisted.push(data); return { id: "d", status: "pending" }; },
        },
        "./relationship-profile": {
          contactContext: async () => ({ organizationId: "org", leadId: "lead-1", conversationId: "c", whatsappInstanceId: "i", agentId: "a", agentRunId: "r" }),
          relatedProductScore: () => 0,
          sellableRecommendation: () => true,
        },
        "@/lib/client-os/sales-catalog": { listOrganizationSalesCatalog: async () => [] },
      });
      const reactRes = await eng.planReactivations(db.client as never, now);
      expect(reactRes.reactivations).toBe(0);

      const postSale = serverModuleHarness<typeof import("../src/lib/automations/post-sale-planner")>("src/lib/automations/post-sale-planner.ts", {
        "./contact-window": contactWindow,
        "./return-rules": returnRules,
        "./dispatch": {
          loadAutomationPolicy: async () => ({ follow_up_enabled: true, window_start: "09:00", window_end: "20:00", timezone: "America/Sao_Paulo" }),
          persistFollowUpDispatch: async (_c: unknown, data: Record<string, unknown>) => { persisted.push(data); return { id: "d", status: "pending" }; },
        },
        "./relationship-profile": {
          contactContext: async () => ({ organizationId: "org", leadId: "lead-1", conversationId: "c", whatsappInstanceId: "i", agentId: "a", agentRunId: "r" }),
          relatedProductScore: () => 0,
          sellableRecommendation: () => true,
        },
        "@/lib/client-os/sales-catalog": { listOrganizationSalesCatalog: async () => [], getOrganizationSalesCatalogSettings: async () => null },
      });
      const bookingRes = await postSale.planBookingPostSale(db.client as never, now);
      expect(bookingRes.postSaleBookings).toBe(1);
      expect(persisted[0]).toMatchObject({ postSaleKind: "checkin", postSaleOrderId: "booking:bk-1" });
    });

    it("supports abandoned checkout recovery for public store orders and unlocks scheduled returns on transient skip (R-44 & R-45)", () => {
      const followUpSource = readFileSync("src/lib/whatsapp/proactive-followup.ts", "utf8");
      const storeCheckoutSource = readFileSync("src/app/api/public/sales-catalog/stores/[storeSlug]/checkout/route.ts", "utf8");
      const productCheckoutSource = readFileSync("src/app/api/public/sales-catalog/products/[productId]/checkout/route.ts", "utf8");

      expect(followUpSource).toContain("schedulePublicOrderAbandonedFollowUp");
      expect(followUpSource).toContain('["public_store_page", "public_product_page", "dashboard"]');
      expect(followUpSource).toContain("transientReturnSkipReasons");
      expect(storeCheckoutSource).toContain("schedulePublicOrderAbandonedFollowUp");
      expect(productCheckoutSource).toContain("schedulePublicOrderAbandonedFollowUp");
    });
  });
});
