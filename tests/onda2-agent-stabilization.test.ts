import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { quoteLocalDelivery } from "../src/lib/sales-catalog/local-delivery";
import { calculateSalesCatalogShippingQuotes } from "../src/lib/sales-catalog/shipping-calculator";
import { requiresSalesCatalogShippingBeforePayment } from "../src/lib/sales-catalog/checkout-guards";
import { parseCheckoutAddress } from "../src/lib/sales-catalog/checkout-customer";
import { evaluateOrderOperation } from "../src/lib/sales-catalog/operation-hours";
import { classifyCheckoutJourney } from "../src/lib/whatsapp/order-lifecycle";
import { parseOrderRevisionIntent } from "../src/lib/whatsapp/order-revision-intent";
import { acceptedTime, agendaRequest } from "../src/lib/automations/agenda-agent";
import { activityPresets, type AgentActivityId } from "../src/lib/whatsapp/activity-presets";
import {
  activityDefaultDestination,
  activityDeliveryProfile,
  buildActivityProfileInstruction,
} from "../src/lib/whatsapp/activity-profile";
import { scenario } from "./helpers/order-revision-scenario";

describe("Onda 2 — Checkout Asaas, Logistics, Addresses, Agenda & 33 Professions", () => {
  describe("2.1 Local/national shipping, Brazilian addresses, operation hours & multi-order tracking", () => {
    it("falls back across mixed CEP + neighborhood zones under authority=auto and handles typos & abbreviations", () => {
      const mixed = quoteLocalDelivery({
        authority: "auto",
        zones: [
          { id: "z-cep", name: "Centro CEP", active: true, shape: "cep", cepStart: "01000000", cepEnd: "01099999", price: "8,00", priority: 0, minDays: null, maxDays: null, orderMinimum: null, freeDeliveryThreshold: null, neighborhoods: [], cities: [], polygon: [] },
          { id: "z-nb", name: "Pinheiros", active: true, shape: "neighborhoods", neighborhoods: ["Pinheiros"], cities: [], price: "12,00", priority: 0, minDays: null, maxDays: null, orderMinimum: null, freeDeliveryThreshold: null, polygon: [] },
        ] as never,
        address: "Rua Teodoro Sampaio, 500, Pinheiros, São Paulo",
        cep: "05406000",
        subtotal: 80,
      });
      expect(mixed).toMatchObject({ reason: "available", amount: 12, source: "address" });

      const typo = quoteLocalDelivery({
        authority: "auto",
        zones: [
          { id: "z1", name: "Pinheiros", active: true, shape: "neighborhoods", neighborhoods: ["Pinheiros"], cities: [], price: "10,00", priority: 0, minDays: null, maxDays: null, orderMinimum: null, freeDeliveryThreshold: null, polygon: [] },
        ] as never,
        address: "Rua Teodoro Sampaio, 100, Pinheros, São Paulo",
        cep: "",
        subtotal: 60,
      });
      expect(typo).toMatchObject({ reason: "available", amount: 10 });

      const abbr = quoteLocalDelivery({
        authority: "auto",
        zones: [
          { id: "z2", name: "Jardim Paulista", active: true, shape: "neighborhoods", neighborhoods: ["Jardim Paulista"], cities: [], price: "15,00", priority: 0, minDays: null, maxDays: null, orderMinimum: null, freeDeliveryThreshold: null, polygon: [] },
        ] as never,
        address: "Alameda Santos, 200, Jd. Paulista, São Paulo",
        cep: "",
        subtotal: 90,
      });
      expect(abbr).toMatchObject({ reason: "available", amount: 15 });
    });

    it("ignores inactive CEP rules, rejects parcels above max weight tier and keeps SEDEX paid on free PAC threshold", () => {
      const inactiveShadow = calculateSalesCatalogShippingQuotes({
        cep: "01310100",
        item: { id: "p1", title: "Camiseta", price: "R$ 100,00", fulfillment: { mode: "physical" }, shipping: { profile: "default", weightGrams: 1000, notes: null } } as never,
        settings: {
          shippingEnabled: true,
          defaultHandlingDays: 1,
          rules: [
            { active: false, uf: "SP", state: "Sao Paulo", cepStart: "01000000", cepEnd: "01999999", price: null, minDays: null, maxDays: null, freeShippingThreshold: null, services: [], notes: null },
            {
              active: true,
              uf: "SP",
              state: "Sao Paulo",
              cepStart: null,
              cepEnd: null,
              price: null,
              minDays: 5,
              maxDays: 8,
              freeShippingThreshold: "R$ 150,00",
              notes: null,
              services: [
                { id: "pac", provider: "correios", name: "PAC", active: true, tiers: [{ id: "t1", name: "Até 5kg", active: true, maxWeightGrams: 5000, price: "R$ 25,00", minDays: 5, maxDays: 8 }] },
                { id: "sedex", provider: "correios", name: "SEDEX", active: true, tiers: [{ id: "t2", name: "Até 5kg", active: true, maxWeightGrams: 5000, price: "R$ 55,00", minDays: 2, maxDays: 3 }] },
              ],
            },
          ],
        } as never,
      });
      expect(inactiveShadow.quotes).toHaveLength(2);

      const overweight = calculateSalesCatalogShippingQuotes({
        cep: "01310100",
        item: { id: "p2", title: "Kit 12kg", price: "R$ 200,00", fulfillment: { mode: "physical" }, shipping: { profile: "default", weightGrams: 12000, notes: null } } as never,
        settings: {
          shippingEnabled: true,
          defaultHandlingDays: 1,
          rules: [
            {
              active: true,
              uf: "SP",
              state: "Sao Paulo",
              cepStart: null,
              cepEnd: null,
              price: null,
              minDays: 5,
              maxDays: 8,
              freeShippingThreshold: "R$ 150,00",
              notes: null,
              services: [
                { id: "pac", provider: "correios", name: "PAC", active: true, tiers: [{ id: "t1", name: "Até 5kg", active: true, maxWeightGrams: 5000, price: "R$ 25,00", minDays: 5, maxDays: 8 }] },
                { id: "sedex", provider: "correios", name: "SEDEX", active: true, tiers: [{ id: "t2", name: "Até 5kg", active: true, maxWeightGrams: 5000, price: "R$ 55,00", minDays: 2, maxDays: 3 }] },
              ],
            },
          ],
        } as never,
      });
      expect(overweight.quotes).toHaveLength(0);

      const freeThresholdMixed = calculateSalesCatalogShippingQuotes({
        cep: "01310100",
        item: { id: "p3", title: "Jaqueta", price: "R$ 260,00", fulfillment: { mode: "physical" }, shipping: { profile: "default", weightGrams: 1000, notes: null } } as never,
        settings: {
          shippingEnabled: true,
          defaultHandlingDays: 1,
          rules: [
            {
              active: true,
              uf: "SP",
              state: "Sao Paulo",
              cepStart: null,
              cepEnd: null,
              price: null,
              minDays: 5,
              maxDays: 8,
              freeShippingThreshold: "R$ 250,00",
              notes: null,
              services: [
                { id: "pac", provider: "correios", name: "PAC", active: true, tiers: [{ id: "t1", name: "Até 5kg", active: true, maxWeightGrams: 5000, price: "R$ 25,00", minDays: 5, maxDays: 8 }] },
                { id: "sedex", provider: "correios", name: "SEDEX", active: true, tiers: [{ id: "t2", name: "Até 5kg", active: true, maxWeightGrams: 5000, price: "R$ 55,00", minDays: 2, maxDays: 3 }] },
              ],
            },
          ],
        } as never,
      });
      expect(freeThresholdMixed.quotes.find(q => q.serviceId === "pac")?.price).toBe("R$ 0,00");
      expect(freeThresholdMixed.quotes.find(q => q.serviceId === "sedex")?.price).toBe("R$ 55,00");
    });

    it("accepts Brazilian address formats (SQS, Servidão, Quadra/Lote, S/N) and rejects numbered street without house number", () => {
      for (const validAddr of [
        "SQS 308 Bloco B 204, Asa Sul, Brasília",
        "Servidão das Flores, 45, Lagoa, Florianópolis",
        "Quadra 10 Lote 5, Setor Bueno, Goiânia",
        "Rua das Flores, S/N, Pinheiros, São Paulo",
      ]) {
        expect([validAddr, requiresSalesCatalogShippingBeforePayment(
          { shipping_method: "Entrega local", shipping_total: 10, destination_address: validAddr },
          [{ fulfillment: { mode: "physical" } }],
        )]).toEqual([validAddr, false]);
      }

      const missingHouseNum = "Rua 1131, Centro, Balneário Camboriú";
      expect(parseCheckoutAddress(missingHouseNum).addressNumber).toBeUndefined();
      expect(requiresSalesCatalogShippingBeforePayment(
        { shipping_method: "Entrega local", shipping_total: 10, destination_address: missingHouseNum },
        [{ fulfillment: { mode: "physical" } }],
      )).toBe(true);
    });

    it("allows staggered kitchen/delivery opening when prep completes inside delivery window", () => {
      const result = evaluateOrderOperation(
        {
          enabled: true,
          timeZone: "America/Sao_Paulo",
          closedDates: [],
          pausedUntil: null,
          preparationMinutes: { min: 20, max: 30 },
          deliveryMinutes: { min: 20, max: 30 },
          schedules: {
            orders: { enabled: true, windows: [{ day: 1, start: "18:00", end: "23:00" }] },
            preparation: { enabled: true, windows: [{ day: 1, start: "18:00", end: "23:00" }] },
            delivery: { enabled: true, windows: [{ day: 1, start: "18:30", end: "23:30" }] },
            pickup: { enabled: true, windows: [{ day: 1, start: "18:00", end: "23:00" }] },
          },
        },
        "delivery",
        new Date("2026-12-07T21:05:00Z"),
      );
      expect(result.allowed).toBe(true);
    });

    it("selects the active/latest order for returning customers asking about tracking/history", () => {
      const journey = classifyCheckoutJourney({
        text: "onde está meu pedido?",
        conversationId: "conv-1",
        orders: [
          { id: "ord-2", conversationId: "conv-1", paymentStatus: "confirmed", status: "in_preparation", updatedAt: "2026-12-05T12:00:00Z" },
          { id: "ord-1", conversationId: "conv-1", paymentStatus: "confirmed", status: "delivered", updatedAt: "2026-11-20T12:00:00Z" },
        ],
      });
      expect(journey.kind).toBe("history");
      expect(journey.ambiguous).toBe(false);
      expect(journey.order?.id).toBe("ord-2");
    });
  });

  describe("2.2 Order revision parser, Asaas boleto & new order tools (alterar_entrega / cancelar_pedido)", () => {
    it("parses pickup switches, 'em vez de', boleto, garment 'meia' and compound product titles", () => {
      expect(parseOrderRevisionIntent("vou retirar na loja")).toEqual({ kind: "delivery", deliveryText: "vou retirar na loja" });
      expect(parseOrderRevisionIntent("pix em vez de cartão")).toEqual({ kind: "payment", paymentMethod: "pix" });
      expect(parseOrderRevisionIntent("troca para boleto")).toEqual({ kind: "payment", paymentMethod: "boleto" });
      expect(parseOrderRevisionIntent("adiciona Romeu e Julieta")).toEqual({ kind: "add", productText: "romeu e julieta", quantity: 1 });
      expect(parseOrderRevisionIntent("adiciona meia esportiva")).toEqual({ kind: "add", productText: "meia esportiva", quantity: 1 });
      expect(parseOrderRevisionIntent("tira Vitamina D3 + K2")).toEqual({ kind: "remove", productText: "vitamina d3 + k2", quantity: null });
    });

    it("supports alterar_entrega (pickup toggle) and cancelar_pedido on open unpaid orders", async () => {
      const s = scenario();
      s.ctx.instance.metadata = { order_tools: true };
      s.ctx.salesCatalogShippingSettings = {
        configured: true,
        shippingEnabled: true,
        localPickup: true,
        localDeliveryEnabled: false,
        defaultHandlingDays: 0,
        rules: [],
        localDeliveryZones: [],
      } as never;
      const latest = s.message("inbound", "vou retirar na loja");
      s.ctx.messages.push(latest);
      s.db.tables.conversation_messages = [...s.ctx.messages];
      const scope = s.call<{ kind: "order"; order: { id: string } }>("resolveOrderToolScope", s.ctx);
      expect(scope?.order.id).toBe("order");

      const deferred: Array<() => Promise<unknown>> = [];
      const deliveryProposal = await s.call<Promise<{ ok: boolean; total?: string; resumo?: string }>>("executeOrderTool", {
        client: s.db.client,
        context: s.ctx,
        scope,
        latestInbound: latest,
        token: "fake",
        phone: "5500000000000",
        deferred,
        name: "alterar_entrega",
        args: { retirada_na_loja: true },
      });
      expect(deliveryProposal.ok).toBe(true);
      expect(deliveryProposal.resumo).toContain("Retirada na loja");

      const cancelResult = await s.call<Promise<{ ok: boolean }>>("executeOrderTool", {
        client: s.db.client,
        context: s.ctx,
        scope,
        latestInbound: latest,
        token: "fake",
        phone: "5500000000000",
        deferred: [],
        name: "cancelar_pedido",
        args: { motivo: "Desisti do pedido" },
      });
      expect(cancelResult.ok).toBe(true);
      expect(s.db.tables.sales_catalog_orders[0].status).toBe("cancelled");
    });
  });

  describe("2.3 Agenda scheduling & 33-profession consistency", () => {
    it("does not block scheduling requests mentioning Pix/cartão and accepts natural confirmations", () => {
      expect(agendaRequest("Quero marcar uma consulta amanhã e saber se aceita Pix")).toBe(true);
      expect(agendaRequest("Quero agendar corte e barba, aceitam cartão?")).toBe(true);
      for (const word of ["Fechou!", "Beleza, tá ótimo!", "Perfeito, ok!", "Pode ser o primeiro!"]) {
        expect([word, acceptedTime(word)]).toEqual([word, true]);
      }
    });

    it("fixes academia_suplementos delivery profile and aligns all 12 individual professions to 1st person", () => {
      expect(activityDefaultDestination("academia_suplementos")).toBe("appointment");
      expect(activityDeliveryProfile("academia_suplementos")).toBe("nenhum");

      const thirdPersonContradiction = /\b(corretor responsável|advogado responsável|contador responsável|dentista responsável|personal responsável|com o advogado|com o dentista|com o arquiteto|com o professor|pela profissional|com a profissional|visita do eletricista|visita do encanador|agenda do técnico|análise do corretor|para o corretor avaliar)\b/i;
      const professionals = (Object.keys(activityPresets) as AgentActivityId[]).filter(id => activityPresets[id].kind === "professional");
      expect(professionals).toHaveLength(12);
      for (const id of professionals) {
        const instruction = buildActivityProfileInstruction(id).join("\n");
        expect([id, thirdPersonContradiction.test(instruction)]).toEqual([id, false]);
      }
    });
  });
});
